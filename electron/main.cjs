const { app, BrowserWindow, dialog, ipcMain, shell, session } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const si = require('systeminformation');

const isDev = process.argv.includes('--dev');
const isSmoke = process.argv.includes('--smoke');
const storePath = () => path.join(app.getPath('userData'), 'library.json');
let mainWindow;

async function readGames() {
  try {
    const data = JSON.parse(await fs.readFile(storePath(), 'utf8'));
    return Array.isArray(data.games) ? data.games : [];
  } catch {
    return [];
  }
}

async function writeGames(games) {
  const file = storePath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await fs.writeFile(temp, JSON.stringify({ games }, null, 2), 'utf8');
  await fs.rename(temp, file);
}

function logDesktop(message) {
  const file = path.join(app.getPath('userData'), 'launcher.log');
  void fs.mkdir(path.dirname(file), { recursive: true })
    .then(() => fs.appendFile(file, `${new Date().toISOString()} ${message}\n`, 'utf8'))
    .catch(() => {});
}

function isIntegratedGpu(model = '') {
  return /\b(UHD|HD Graphics|Iris(?: Xe)?|Intel Graphics|Radeon\s*(?:\(TM\)\s*)?Graphics|Radeon\s*[678]\d{2}M)\b/i.test(model);
}

async function readHardware() {
  try {
    const [cpu, memory, graphics, os] = await Promise.all([
      si.cpu(),
      si.mem(),
      si.graphics(),
      si.osInfo(),
    ]);
    const controllers = (graphics.controllers || [])
      .filter((gpu) => gpu.model && !/Microsoft Basic Display/i.test(gpu.model))
      .map((gpu) => ({
        model: String(gpu.model).trim(),
        vendor: String(gpu.vendor || '').trim(),
        integrated: isIntegratedGpu(gpu.model),
        vramMB: Number(gpu.vram) > 0 ? Math.round(Number(gpu.vram)) : null,
        vramDynamic: Boolean(gpu.vramDynamic),
      }));
    const discrete = controllers.filter((gpu) => !gpu.integrated);
    const visibleControllers = discrete.length ? discrete : controllers;
    const brand = String(cpu.brand || '').trim();
    const codename = /\bN5100\b/i.test(brand) ? 'Jasper Lake (inferido pelo modelo)' : null;
    return {
      available: true,
      source: 'systeminformation / Windows',
      os: [os.distro, os.release].filter(Boolean).join(' ') || 'Windows',
      cpu: {
        manufacturer: String(cpu.manufacturer || '').trim() || 'Fabricante não identificado',
        model: brand || 'Modelo não informado pelo sistema',
        codename,
        cores: Number(cpu.physicalCores || cpu.cores) || null,
      },
      ram: {
        totalBytes: Number(memory.total) || null,
        availableBytes: Number(memory.available ?? memory.free) || null,
      },
      gpus: visibleControllers.map((gpu) => ({ ...gpu, sharedMemory: gpu.integrated || gpu.vramDynamic })),
      hasDiscreteGpu: discrete.length > 0,
      note: discrete.length ? 'GPU integrada omitida porque uma placa dedicada foi detectada.' : '',
    };
  } catch (error) {
    return { available: false, error: 'A leitura de hardware não foi disponibilizada pelo sistema.' };
  }
}

function repositoryEndpoint(input) {
  let url;
  try {
    url = new URL(String(input || '').trim());
  } catch {
    throw new Error('Informe uma URL válida de GitHub ou GitLab.');
  }
  if (url.protocol !== 'https:' || !['github.com', 'www.github.com', 'gitlab.com', 'www.gitlab.com'].includes(url.hostname.toLowerCase())) {
    throw new Error('Por segurança, só são aceitos repositórios públicos HTTPS do GitHub ou GitLab.');
  }
  let segments = url.pathname.split('/').filter(Boolean);
  if (segments.at(-1)?.endsWith('.git')) segments[segments.length - 1] = segments.at(-1).slice(0, -4);
  const releasesMarker = segments.indexOf('-');
  if (releasesMarker >= 0) segments = segments.slice(0, releasesMarker);
  if (url.hostname.toLowerCase().includes('github')) segments = segments.slice(0, 2);
  if (segments.length < 2) throw new Error('A URL precisa apontar para owner/projeto ou grupo/projeto.');
  const project = segments.join('/');
  if (url.hostname.toLowerCase().includes('github')) return `https://api.github.com/repos/${segments[0]}/${segments[1]}/releases?per_page=20`;
  return `https://gitlab.com/api/v4/projects/${encodeURIComponent(project)}/releases?per_page=20`;
}

async function fetchPublicReleases(repoUrl) {
  const endpoint = repositoryEndpoint(repoUrl);
  const response = await fetch(endpoint, {
    headers: { Accept: 'application/json', 'User-Agent': 'VKxd-Launcher' },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`O serviço de releases respondeu HTTP ${response.status}.`);
  const payload = await response.json();
  const releases = (Array.isArray(payload) ? payload : []).map((item) => ({
    tag: String(item.tag_name || item.name || '').trim(),
    url: String(item.html_url || item.web_url || '').trim(),
    prerelease: Boolean(item.prerelease || item.upcoming_release),
  })).filter((item) => item.tag && /^https:\/\/(github\.com|gitlab\.com)\//i.test(item.url));
  return releases.slice(0, 20);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1420,
    height: 900,
    minWidth: 980,
    minHeight: 640,
    frame: false,
    backgroundColor: '#080d18',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isLocalFile = url.startsWith('file://');
    const isDevUrl = isDev && /^http:\/\/(127\.0\.0\.1|localhost):3000\//.test(url);
    if (!isLocalFile && !isDevUrl) event.preventDefault();
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame) return;
    const message = `Main frame load failed (${errorCode}): ${errorDescription} at ${validatedURL}`;
    logDesktop(message);
    if (isSmoke) {
      console.error(`SMOKE_FAILED ${message}`);
      app.exit(1);
    }
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    const message = `Renderer process exited: ${details.reason} (code ${details.exitCode})`;
    logDesktop(message);
    if (isSmoke) {
      console.error(`SMOKE_FAILED ${message}`);
      app.exit(1);
    }
  });

  const loadPromise = isDev
    ? mainWindow.loadURL('http://127.0.0.1:3000')
    : mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  loadPromise.catch((error) => {
    const message = `Could not load the launcher UI: ${error?.stack || error}`;
    logDesktop(message);
    if (isSmoke) {
      console.error(`SMOKE_FAILED ${message}`);
      app.exit(1);
    }
  });
  if (isSmoke) void smokeRenderer(mainWindow);
}

async function smokeRenderer(windowInstance) {
  const deadline = Date.now() + 20000;
  let lastState = 'renderer has not returned a DOM state';
  while (Date.now() < deadline) {
    if (windowInstance.isDestroyed()) break;
    try {
      const state = await windowInstance.webContents.executeJavaScript(`(() => {
        const root = document.querySelector('#app');
        const hero = document.querySelector('.hero');
        const heading = hero?.querySelector('h1');
        return {
          title: document.title,
          rootChildren: root?.children.length || 0,
          heading: heading?.innerText || heading?.textContent || '',
          navigationItems: document.querySelectorAll('.nav-item').length,
          desktopBridge: window.vkxdDesktop?.isDesktop === true,
          stylesheetCount: document.styleSheets.length,
          heroBackground: hero ? getComputedStyle(hero).backgroundImage : 'none',
        };
      })()`);
      lastState = JSON.stringify(state);
      if (
        state.title === 'VKxd Launcher' &&
        state.rootChildren > 0 &&
        state.heading.includes('SEUS JOGOS') &&
        state.navigationItems >= 7 &&
        state.desktopBridge &&
        state.stylesheetCount > 0 &&
        state.heroBackground !== 'none'
      ) {
        console.log(`SMOKE_OK ${lastState}`);
        app.exit(0);
        return;
      }
    } catch (error) {
      lastState = error?.message || String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const message = `Launcher dashboard did not render before timeout: ${lastState}`;
  logDesktop(message);
  console.error(`SMOKE_FAILED ${message}`);
  app.exit(1);
}

ipcMain.handle('vkxd:games:list', () => readGames());
ipcMain.handle('vkxd:hardware:read', () => readHardware());
ipcMain.handle('vkxd:games:add', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Adicionar jogo ao VKxd Launcher',
    properties: ['openFile'],
    filters: [{ name: 'Executáveis Windows', extensions: ['exe'] }],
  });
  if (result.canceled || !result.filePaths[0]) return null;
  const executablePath = path.resolve(result.filePaths[0]);
  const title = path.basename(executablePath, path.extname(executablePath));
  const games = await readGames();
  const existing = games.find((game) => game.path.toLowerCase() === executablePath.toLowerCase());
  if (existing) return existing;
  const game = { id: randomUUID(), title, path: executablePath, addedAt: Date.now(), lastPlayedAt: null };
  games.unshift(game);
  await writeGames(games);
  return game;
});
ipcMain.handle('vkxd:games:remove', async (_event, gameId) => {
  const games = await readGames();
  const updated = games.filter((game) => game.id !== gameId);
  await writeGames(updated);
  return updated;
});
ipcMain.handle('vkxd:games:launch', async (_event, gameId) => {
  const games = await readGames();
  const game = games.find((entry) => entry.id === gameId);
  if (!game || typeof game.path !== 'string') return { ok: false, message: 'Jogo não encontrado na biblioteca.' };
  try {
    await fs.access(game.path);
  } catch {
    return { ok: false, message: 'O executável não está mais nesse caminho. Remova-o e adicione-o novamente.' };
  }
  try {
    const child = spawn(game.path, [], { cwd: path.dirname(game.path), detached: true, stdio: 'ignore' });
    child.once('error', () => {});
    child.unref();
    game.lastPlayedAt = Date.now();
    await writeGames(games);
    return { ok: true, games };
  } catch {
    return { ok: false, message: 'O Windows não conseguiu abrir este executável.' };
  }
});
ipcMain.handle('vkxd:catalog:releases', (_event, repoUrl) => fetchPublicReleases(repoUrl));
ipcMain.handle('vkxd:window:toggle-maximize', () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
  return mainWindow.isMaximized();
});
ipcMain.on('vkxd:window:minimize', () => mainWindow?.minimize());
ipcMain.on('vkxd:window:close', () => mainWindow?.close());
ipcMain.handle('vkxd:external:open', async (_event, value) => {
  try {
    const url = new URL(String(value));
    if (url.protocol !== 'https:' || !['github.com', 'gitlab.com', 'docs.mesa3d.org'].includes(url.hostname.toLowerCase())) return false;
    await shell.openExternal(url.href);
    return true;
  } catch {
    return false;
  }
});

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
