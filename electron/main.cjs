const { app, BrowserWindow, dialog, ipcMain, shell, session } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const si = require('systeminformation');
const { createRequire } = require('node:module');
const packageJson = createRequire(__filename)('../package.json');

const isDev = process.argv.includes('--dev');
const isSmoke = process.argv.includes('--smoke');
if (isSmoke) app.commandLine.appendSwitch('force-prefers-reduced-motion', 'reduce');
const storePath = () => path.join(app.getPath('userData'), 'library.json');
let mainWindow;
const isSafeGameId = (value) => typeof value === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(value);

async function readGames() {
  try {
    const data = JSON.parse(await fs.readFile(storePath(), 'utf8'));
    return Array.isArray(data.games) ? data.games : [];
  } catch {
    return [];
  }
}

async function readDxvkConfig(gameId) {
  if (typeof gameId !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(gameId)) return '';
  try { return await fs.readFile(path.join(app.getPath('userData'), 'profiles', gameId, 'dxvk.conf'), 'utf8'); } catch { return null; }
}

async function writeDxvkConfig(gameId, content) {
  if (!isSafeGameId(gameId)) throw new Error('Identificador de jogo inválido.');
  if (typeof content !== 'string' || content.length > 32768) throw new Error('A configuração DXVK excede o limite de 32 KB.');
  const file = path.join(app.getPath('userData'), 'profiles', gameId, 'dxvk.conf');
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content, 'utf8');
  return true;
}

async function checkLauncherUpdate() {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'VKxd-Launcher' };
  const urls = ['https://api.github.com/repos/katakishi0/launchek/releases?per_page=100'];
  try {
    const payloads = await Promise.all(urls.map(async (url) => {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(9000) });
      if (!response.ok) throw new Error(`GitHub respondeu HTTP ${response.status}.`);
      return response.json();
    }));
    const versionParts = (value) => {
      if (typeof value !== 'string' || !/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){0,3}$/.test(value)) return null;
      const parts = value.split('.').map(Number);
      return parts.every(Number.isSafeInteger) ? parts : null;
    };
    const compare = (aa, bb) => {
      for (let i = 0; i < Math.max(aa.length, bb.length); i++) {
        const difference = (aa[i] || 0) - (bb[i] || 0);
        if (difference) return difference;
      }
      return 0;
    };
    const current = String(packageJson.version);
    const currentParts = versionParts(current);
    const candidates = new Map();
    for (const item of payloads[0]) {
      const tag = String(item.tag_name || '').trim();
      if (item.draft || item.prerelease) continue;
      const match = tag.match(/^electron-v(\d+(?:\.\d+){0,3})$/i);
      if (!match) continue;
      const version = versionParts(match[1]);
      if (!version) continue;
      const url = item.html_url;
      if (typeof url !== 'string' || !/^https:\/\/github\.com\/katakishi0\/launchek\//i.test(url)) continue;
      candidates.set(tag, { tag, url, version });
    }
    const newer = currentParts ? [...candidates.values()].filter((release) => compare(release.version, currentParts) > 0).sort((a, b) => compare(b.version, a.version)) : [];
    const latest = newer[0];
    return { ok: true, current, update: latest ? { tag: latest.tag, url: latest.url } : null, checkedAt: Date.now() };
  } catch (error) {
    return { ok: false, current: String(packageJson.version), message: error?.name === 'TimeoutError' ? 'A consulta ao GitHub expirou.' : 'Não foi possível consultar atualizações no GitHub agora.' };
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
    const platformName = ({ win32: 'Windows', linux: 'Linux', darwin: 'macOS' })[process.platform] || process.platform;
    return {
      available: true,
      source: `systeminformation / ${platformName}`,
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
    minWidth: 680,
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
  windowInstance.setSize(680, 640);
  const deadline = Date.now() + 20000;
  const expectedVersion = `v${app.getVersion()}`;
  let lastState = 'renderer has not returned a DOM state';
  while (Date.now() < deadline) {
    if (windowInstance.isDestroyed()) break;
    try {
      const state = await windowInstance.webContents.executeJavaScript(`(async () => {
        const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
        const root = document.querySelector('#app');
        const hero = document.querySelector('.hero');
        const heading = hero?.querySelector('h1');
        const initialHeading = heading?.innerText || heading?.textContent || '';
        const initialEmptyText = document.querySelector('.empty-state')?.textContent || '';
        const heroBackground = hero ? getComputedStyle(hero).backgroundImage : 'none';
        const emptyPages = await (async () => {
          const result = {};
          for (const page of ['games','library','favorites','history','downloads','system','settings','about']) {
            document.querySelector('[data-nav="' + page + '"]')?.click();
            await wait(25);
            result[page] = document.querySelector('.main-scroll')?.innerText || '';
          }
          return result;
        })();
        const aboutVersion = document.querySelector('.version-pill')?.textContent.trim() || '';
        const themes = await (async () => {
          const result = {};
          document.querySelector('[data-nav="settings"]')?.click();
          for (const theme of ['violet','emerald','blue']) {
            const select = document.querySelector('[data-field="theme"]');
            if (!select) { result[theme] = false; continue; }
            select.value = theme;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            await wait(0);
            const expectedAccent = { blue: '#0866c1', violet: '#7042c7', emerald: '#0a785f' }[theme];
            result[theme] = document.documentElement.dataset.theme === theme &&
              JSON.parse(localStorage.getItem('vkxd-launcher-state') || '{}').theme === theme &&
              getComputedStyle(document.documentElement).getPropertyValue('--accent-start').trim().toLowerCase() === expectedAccent;
          }
          return result;
        })();
        const modalChecks = await (async () => {
          const checks = {};
          document.querySelector('[data-nav="downloads"]')?.click();
          document.querySelector('[data-action="add-fork"]')?.click();
          await wait(0);
          const dialog = document.querySelector('[role="dialog"]');
          const kind = document.querySelector('#forkKind');
          const url = document.querySelector('#forkUrl');
          if (!kind || !url || !dialog) return { opened: false };
          const labelledBy = dialog.getAttribute('aria-labelledby');
          const describedBy = dialog.getAttribute('aria-describedby');
          checks.accessibleNameAndDescription = dialog.getAttribute('aria-modal') === 'true' &&
            Boolean(labelledBy && document.getElementById(labelledBy)?.textContent.trim()) &&
            Boolean(describedBy && document.getElementById(describedBy)?.textContent.trim());
          checks.initialFocus = document.activeElement === kind;
          const focusable = [...dialog.querySelectorAll('button,input,select,[href],[tabindex]:not([tabindex="-1"])')].filter(item => !item.disabled);
          focusable.at(-1)?.focus();
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
          checks.tabWraps = document.activeElement === focusable[0];
          focusable[0]?.focus();
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
          checks.shiftTabWraps = document.activeElement === focusable.at(-1);
          kind.value = 'vkd3d';
          kind.dispatchEvent(new Event('change', { bubbles: true }));
          url.value = 'https://github.com/example/dxvk-test';
          url.dispatchEvent(new Event('input', { bubbles: true }));
          checks.remainsOpenWhileEditing = Boolean(document.querySelector('.modal')) &&
            kind.value === 'vkd3d' && url.value === 'https://github.com/example/dxvk-test';
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          checks.escapeCloses = !document.querySelector('.modal');
          checks.restoresFocus = document.activeElement === document.querySelector('[data-action="add-fork"]');
          document.querySelector('[data-action="add-fork"]')?.click();
          document.querySelector('[data-action="close-modal"]')?.click();
          checks.closeButtonCloses = !document.querySelector('.modal');
          document.querySelector('[data-action="add-fork"]')?.click();
          document.querySelector('.modal-actions [data-action="close-modal"]')?.click();
          checks.cancelCloses = !document.querySelector('.modal');
          document.querySelector('[data-action="add-fork"]')?.click();
          document.querySelector('[data-modal-backdrop]')?.click();
          checks.backdropCloses = !document.querySelector('.modal');
          return checks;
        })();
        document.querySelector('[data-nav="home"]')?.click();
        await wait(25);
        const nav = document.querySelector('.nav-list');
        const webkitScrollbarHidden = getComputedStyle(document.documentElement, '::-webkit-scrollbar').display === 'none';
        const scrollbarsHidden = getComputedStyle(document.documentElement).scrollbarWidth === 'none' &&
          getComputedStyle(document.body).scrollbarWidth === 'none' && webkitScrollbarHidden;
        const maxScroll = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        window.scrollTo(0, Math.max(0, Math.min(120, maxScroll)));
        await wait(10);
        const scrollWorks = maxScroll > 0 && window.scrollY > 0;
        window.scrollTo(0, 0);
        const responsive = {
          width: innerWidth,
          noHorizontalOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
          navFits: Boolean(nav && nav.scrollWidth <= nav.clientWidth + 1),
          visibleNavItems: [...document.querySelectorAll('.nav-item')].filter(item => getComputedStyle(item).display !== 'none' && item.getBoundingClientRect().width > 0).length,
          scrollbarsHidden,
          webkitScrollbarHidden,
          verticalContentScrollable: maxScroll > 0,
          scrollWorks,
        };
        const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches &&
          getComputedStyle(document.querySelector('.hero-symbol')).animationName === 'none';
        return {
          title: document.title,
          rootChildren: root?.children.length || 0,
          aboutVersion,
          heading: initialHeading,
          navigationItems: document.querySelectorAll('.nav-item').length,
          emptyText: initialEmptyText,
          emptyPages,
          themes,
          modalChecks,
          responsive,
          reducedMotion,
          desktopBridge: window.vkxdDesktop?.isDesktop === true,
          safeBridgeMethods: ['listGames','addGame','removeGame','launchGame','readDxvkConfig','writeDxvkConfig','checkUpdate','fetchReleases','readHardware'].every(name => typeof window.vkxdDesktop?.[name] === 'function'),
          stylesheetCount: document.styleSheets.length,
          heroBackground,
        };
      })()`);
      lastState = JSON.stringify(state);
      if (
        state.title === 'VKxd Launcher' &&
        state.rootChildren > 0 &&
        state.aboutVersion === expectedVersion &&
        state.heading.includes('Seus jogos') &&
        state.emptyText.includes('Sua biblioteca está vazia') &&
        state.navigationItems === 9 &&
        Object.entries(state.emptyPages).every(([page, text]) =>
          page === 'about' ? text.includes('VKxd Launcher') :
          page === 'settings' ? text.includes('Adicione um jogo') && text.includes('Temas do aplicativo') :
          page === 'downloads' ? text.includes('Catálogo DXVK / VKD3D-Proton') :
          page === 'system' ? text.includes('Meu sistema') && (text.includes('Hardware detectado') || text.includes('Informações do sistema indisponíveis')) :
          text.includes('Nada por aqui ainda')) &&
        Object.values(state.themes).every(Boolean) &&
        state.modalChecks.accessibleNameAndDescription && state.modalChecks.initialFocus &&
        state.modalChecks.tabWraps && state.modalChecks.shiftTabWraps && state.modalChecks.remainsOpenWhileEditing &&
        state.modalChecks.escapeCloses && state.modalChecks.restoresFocus && state.modalChecks.closeButtonCloses &&
        state.modalChecks.cancelCloses && state.modalChecks.backdropCloses &&
        state.responsive.width <= 720 && state.responsive.noHorizontalOverflow && state.responsive.navFits &&
        state.responsive.visibleNavItems === 9 && state.responsive.scrollbarsHidden &&
        state.responsive.verticalContentScrollable && state.responsive.scrollWorks && state.reducedMotion &&
        state.desktopBridge && state.safeBridgeMethods &&
        state.stylesheetCount > 0 && state.heroBackground !== 'none'
      ) {
        const responsiveBreakpoints = [];
        for (const [width, height] of [[680, 640], [720, 640], [721, 640], [1020, 640], [1021, 680], [1280, 720], [1281, 900]]) {
          windowInstance.setSize(width, height);
          await new Promise((resolve) => setTimeout(resolve, 75));
          const viewport = await windowInstance.webContents.executeJavaScript(`(() => {
            const nav = document.querySelector('.nav-list');
            const items = [...document.querySelectorAll('.nav-item')];
            return {
              width: innerWidth,
              requestedWidth: ${width},
              noHorizontalOverflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
              navFits: Boolean(nav && nav.scrollWidth <= nav.clientWidth + 1),
              visibleNavItems: items.filter(item => getComputedStyle(item).display !== 'none' && item.getBoundingClientRect().width > 0).length,
              labelsAndAria: items.every(item => item.getAttribute('aria-label') && item.querySelector('span')?.textContent.trim()),
            };
          })()`);
          responsiveBreakpoints.push(viewport);
        }
        state.responsiveBreakpoints = responsiveBreakpoints;
        if (responsiveBreakpoints.every(viewport => viewport.width === viewport.requestedWidth && viewport.noHorizontalOverflow && viewport.navFits && viewport.visibleNavItems === 9 && viewport.labelsAndAria)) {
          lastState = JSON.stringify(state);
          console.log(`SMOKE_OK ${lastState}`);
          app.exit(0);
          return;
        }
        lastState = JSON.stringify({ state, responsiveBreakpoints });
        windowInstance.setSize(680, 640);
      }
    } catch (error) {
      lastState = error?.message || String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const message = `Packaged Electron EXE failed UI smoke before timeout: ${lastState}`;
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
ipcMain.handle('vkxd:dxvk:config:read', (_event, gameId) => readDxvkConfig(gameId));
ipcMain.handle('vkxd:dxvk:config:write', (_event, gameId, content) => writeDxvkConfig(gameId, content));
ipcMain.handle('vkxd:update:check', () => checkLauncherUpdate());
ipcMain.handle('vkxd:games:launch', async (_event, gameId, profile = {}) => {
  const games = await readGames();
  const game = games.find((entry) => entry.id === gameId);
  if (!game || typeof game.path !== 'string') return { ok: false, message: 'Jogo não encontrado na biblioteca.' };
  try {
    await fs.access(game.path);
  } catch {
    return { ok: false, message: 'O executável não está mais nesse caminho. Remova-o e adicione-o novamente.' };
  }
  try {
    const env = { ...process.env };
    delete env.DXVK_CONFIG_FILE;
    if (profile?.dxvkEnabled === true && isSafeGameId(game.id)) {
      const configFile = path.join(app.getPath('userData'), 'profiles', game.id, 'dxvk.conf');
      env.DXVK_CONFIG_FILE = configFile;
    }
    const child = spawn(game.path, [], { cwd: path.dirname(game.path), detached: true, stdio: 'ignore', env });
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
