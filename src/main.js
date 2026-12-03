import './style.css';

const ICONS = {
  home: '<path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-7h6v7"/>',
  game: '<path d="M6 12h4m-2-2v4m7-1h.01M18 11h.01M7 6h10a4 4 0 0 1 3.8 2.8l1.1 3.7a3 3 0 0 1-4.8 3.1l-2.1-1.6H9l-2.1 1.6a3 3 0 0 1-4.8-3.1l1.1-3.7A4 4 0 0 1 7 6Z"/>',
  library: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5ZM4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8m-8 4h6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M5 17v4h14v-4"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  settings: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m19 15 2 1-2 4-2-1a8 8 0 0 1-2 1l-.3 2h-5L9 20a8 8 0 0 1-2-1l-2 1-2-4 2-1v-2l-2-1 2-4 2 1a8 8 0 0 1 2-1l.3-2h5L15 8a8 8 0 0 1 2 1l2-1 2 4-2 1v2Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/>',
  monitor: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  plus: '<path d="M12 5v14m-7-7h14"/>',
  play: '<path d="m8 5 12 7-12 7V5Z"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  external: '<path d="M14 4h6v6m0-6-9 9M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
  power: '<path d="M12 2v10"/><path d="M5.6 5.6a9 9 0 1 0 12.8 0"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 1v3m6-3v3M9 20v3m6-3v3M1 9h3m-3 6h3m16-6h3m-3 6h3"/>',
  spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/>',
  close: '<path d="m18 6-12 12M6 6l12 12"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"/>',
  trash: '<path d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6"/>',
};
const icon = (name, size = 18) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.spark}</svg>`;
const h = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const STORAGE_KEY = 'vkxd-launcher-state';
const BUILTIN_SOURCES = [
  { id: 'official-dxvk', kind: 'dxvk', name: 'DXVK oficial', url: 'https://github.com/doitsujin/dxvk/releases', releases: ['3.1.1', '3.1', '3.0.2', '2.7.1', '2.6.2'].map((tag) => ({ tag, url: `https://github.com/doitsujin/dxvk/releases/tag/v${tag}` })) },
  { id: 'official-vkd3d', kind: 'vkd3d', name: 'VKD3D-Proton oficial', url: 'https://github.com/HansKristian-Work/vkd3d-proton/releases', releases: ['3.1', '3.0.1', '2.14.1', '2.14'].map((tag) => ({ tag, url: `https://github.com/HansKristian-Work/vkd3d-proton/releases/tag/v${tag}` })) },
];
const EXAMPLE_FORKS = [
  { id: 'fork-gplasync', kind: 'dxvk', name: 'DXVK GPLAsync · Ph42oN', url: 'https://gitlab.com/Ph42oN/dxvk-gplasync', releases: [] },
  { id: 'fork-async', kind: 'dxvk', name: 'DXVK async · Sporif', url: 'https://github.com/Sporif/dxvk-async/releases', releases: [] },
];
const NAV = [
  ['home', 'Início', 'home'], ['games', 'Meus jogos', 'game'], ['favorites', 'Favoritos', 'star'],
  ['history', 'Histórico', 'clock'], ['downloads', 'Catálogo', 'download'], ['settings', 'Perfis gráficos', 'settings'], ['about', 'Sobre', 'info'],
];
const defaults = { page: 'home', search: '', selectedGame: '', games: [], profiles: {}, history: [], favorites: [], sort: 'recent', modal: '', pendingFile: '', toast: '', sources: EXAMPLE_FORKS };
function readStoredState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return saved && typeof saved === 'object' ? { ...defaults, ...saved, games: Array.isArray(saved.games) ? saved.games : [], sources: Array.isArray(saved.sources) ? saved.sources : EXAMPLE_FORKS } : { ...defaults };
  } catch {
    return { ...defaults };
  }
}
let state = readStoredState();
const desktop = window.vkxdDesktop || null;
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* localStorage may be disabled */ }
}
function getGame(id) { return state.games.find((game) => game.id === id) || null; }
function getProfile(id) {
  return state.profiles[id] || { driver: 'system', api: 'auto', layer: 'native', dxvkSource: 'official-dxvk', vkd3dSource: 'official-vkd3d', dxvkVersion: '3.1.1', vkd3dVersion: '3.1', dxvkHud: 'off', asyncShaders: false, shaderCache: true };
}
function sourcesFor(kind) { return [...BUILTIN_SOURCES, ...state.sources].filter((source) => source.kind === kind); }
function selectedSource(profile, kind) {
  const id = kind === 'dxvk' ? profile.dxvkSource : profile.vkd3dSource;
  return sourcesFor(kind).find((source) => source.id === id) || sourcesFor(kind)[0];
}
function saveProfile(gameId, field, value) {
  const next = { ...getProfile(gameId), [field]: value };
  if (field === 'dxvkSource') next.dxvkVersion = sourcesFor('dxvk').find((item) => item.id === value)?.releases?.[0]?.tag || '';
  if (field === 'vkd3dSource') next.vkd3dVersion = sourcesFor('vkd3d').find((item) => item.id === value)?.releases?.[0]?.tag || '';
  state.profiles[gameId] = next;
  saveState();
}
function setToast(message) {
  state.toast = message;
  renderApp();
  clearTimeout(setToast.timer);
  setToast.timer = setTimeout(() => { state.toast = ''; renderApp(); }, 3800);
}
function brand() {
  return `<div class="brand"><div class="brand-mark"><svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="vkxdGlow" x1="4" y1="4" x2="44" y2="44"><stop stop-color="#7efbff"/><stop offset=".52" stop-color="#20aaff"/><stop offset="1" stop-color="#745bff"/></linearGradient></defs><circle cx="24" cy="24" r="19" fill="none" stroke="url(#vkxdGlow)" stroke-width="4"/><path d="m12 14 9 21 5-12 10-9" fill="none" stroke="url(#vkxdGlow)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="24" r="3" fill="#efffff"/></svg></div><div><b>VKxd</b><span>LAUNCHER</span><small>Perfis por jogo</small></div></div>`;
}
function sidebar() {
  return `<aside class="sidebar"><div class="sidebar-top">${brand()}</div><nav class="nav-list" aria-label="Navegação principal">${NAV.map(([id, label, glyph]) => `<button class="nav-item ${state.page === id ? 'active' : ''}" data-nav="${id}">${icon(glyph, 19)}<span>${label}</span>${id === 'games' && state.games.length ? `<span class="nav-count">${state.games.length}</span>` : ''}</button>`).join('')}</nav><div class="sidebar-bottom"><div class="sidebar-note"><span class="pulse-dot"></span><span>${desktop ? 'Aplicativo Windows' : 'Prévia web'}<small>${desktop ? 'Detecção local ativa' : 'Recursos do navegador'}</small></span></div><button class="nav-item exit" data-action="exit">${icon('power', 19)}<span>${desktop ? 'Fechar aplicativo' : 'Sair da prévia'}</span></button></div></aside>`;
}
function topbar() {
  const windowControls = desktop ? `<div class="window-controls"><button class="window-control" aria-label="Minimizar" data-action="minimize">−</button><button class="window-control square" aria-label="Maximizar ou restaurar" data-action="maximize">□</button><button class="window-control close-window" aria-label="Fechar" data-action="exit">×</button></div>` : '';
  return `<header class="topbar"><label class="search-box">${icon('search', 19)}<input id="globalSearch" type="search" placeholder="Buscar jogos e categorias..." value="${h(state.search)}" aria-label="Buscar"/><kbd>Ctrl K</kbd></label><div class="topbar-right"><span class="online-status"><i></i><span>${desktop ? 'DESKTOP' : 'PREVIEW'}</span></span><div class="time-block"><b>${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date())}</b><small>${desktop ? 'VKXD WINDOWS' : 'PRÉVIA WEB'}</small></div><div class="top-separator"></div>${windowControls}</div></header>`;
}
function addGameCard(game, compact = false) {
  const favorite = state.favorites.includes(game.id);
  const searchable = h(`${game.title} ${game.path || ''}`.toLowerCase());
  const played = game.lastPlayedAt ? new Date(game.lastPlayedAt).toLocaleDateString('pt-BR') : 'Adicionado recentemente';
  return `<article class="game-card ${compact ? 'compact' : ''}" data-game-card data-search="${searchable}"><div class="game-card-shade"></div><button class="favorite-button ${favorite ? 'is-favorite' : ''}" data-action="favorite" data-game="${h(game.id)}" aria-label="${favorite ? 'Remover favorito' : 'Favoritar'}">${icon('star', 16)}</button><div class="game-card-content"><span class="card-tag">${game.lastPlayedAt ? 'JOGADO' : 'ADICIONADO POR VOCÊ'}</span><h3>${h(game.title)}</h3><div class="game-meta">${icon('clock', 13)} ${h(played)}</div><div class="card-actions"><button class="tiny-primary" data-action="profile" data-game="${h(game.id)}">${icon('settings', 13)} Perfil</button><button class="tiny-icon" data-action="launch" data-game="${h(game.id)}" aria-label="Abrir jogo">${icon('play', 14)}</button><button class="tiny-icon danger-action" data-action="remove-game" data-game="${h(game.id)}" aria-label="Remover da biblioteca">${icon('trash', 14)}</button></div></div></article>`;
}
function emptyState(title, text, actionLabel = 'Adicionar jogo', action = 'add-game', attribute = 'data-action') {
  return `<div class="empty-state">${icon('library', 28)}<b>${h(title)}</b><p>${h(text)}</p><button class="button-primary small" ${attribute}="${h(action)}">${icon(action === 'add-game' ? 'plus' : 'arrow', 16)} ${h(actionLabel)}</button></div>`;
}
function sortedGames(games = state.games) {
  return [...games].sort((a, b) => {
    if (state.sort === 'alpha') return a.title.localeCompare(b.title, 'pt-BR');
    return (b.lastPlayedAt || b.addedAt || 0) - (a.lastPlayedAt || a.addedAt || 0);
  });
}
function homePage() {
  const query = state.search.trim().toLocaleLowerCase('pt-BR');
  const recent = sortedGames().filter((game) => !query || `${game.title} ${game.path || ''}`.toLocaleLowerCase('pt-BR').includes(query)).slice(0, 6);
  const hw = state.hardware;
  const recentEmpty = query ? emptyState('Nenhum jogo corresponde à busca', 'Tente outro nome ou caminho, ou limpe o filtro.', 'Limpar busca', 'clear-search') : emptyState('Sua biblioteca está vazia', desktop ? 'Adicione um executável .exe para ele aparecer aqui.' : 'Escolha um jogo: ele aparecerá aqui e na biblioteca local deste navegador.');
  return `<div class="page home-page"><div class="dashboard-layout"><div class="main-column"><section class="hero"><div class="hero-art-chip">VKXD · CENTRAL DE JOGOS</div><div class="hero-copy"><div class="eyebrow"><span class="eyebrow-line"></span> BIBLIOTECA DO SEU PC</div><h1>SEUS JOGOS.<br/><em>SEU PERFIL.</em></h1><p>Adicione seus executáveis e mantenha as preferências gráficas separadas por jogo. O launcher não substitui nem modifica o driver do sistema.</p><div class="hero-buttons"><button class="button-primary" data-action="add-game">${icon('plus', 16)} Adicionar um jogo</button><button class="button-glass" data-nav="settings">${icon('settings', 16)} Perfis gráficos</button></div></div><div class="hero-bottom"><span>VKXD LAUNCHER</span><span class="hero-genre">${desktop ? 'APLICATIVO WINDOWS' : 'PRÉVIA INTERATIVA'}</span></div></section><section class="panel games-panel"><div class="panel-heading"><h2>${icon('clock', 18)} Jogos recentes <span class="demo-count">${query ? `${recent.length} correspondem à busca` : `${recent.length} adicionados por você`}</span></h2><button class="text-link" data-nav="games">Ver biblioteca ${icon('arrow', 13)}</button></div><div class="games-row">${recent.length ? recent.map((game) => addGameCard(game, true)).join('') : recentEmpty}</div></section><section class="panel highlights-panel"><div class="panel-heading"><h2>${icon('shield', 18)} Recomendações do sistema</h2><span class="provided-pill">${hw?.available ? 'ANÁLISE LOCAL' : 'LIMITADA'}</span></div>${recommendations()}</section></div><div class="right-column">${systemPanel()}${catalogShortcut()}${quickActions()}</div></div></div>`;
}
function formatRam(bytes) { return Number.isFinite(bytes) && bytes > 0 ? `${(bytes / (1024 ** 3)).toFixed(1)} GB` : 'Não informado'; }
function systemPanel() {
  const hw = state.hardware;
  if (!desktop && !hw?.available) {
    const cores = navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} threads lógicas` : 'não exposto';
    const ram = navigator.deviceMemory ? `≈${navigator.deviceMemory} GB (estimativa do navegador)` : 'não exposta';
    return `<section class="panel system-panel"><div class="panel-heading"><h2>${icon('monitor', 18)} Meu sistema</h2><span class="provided-pill">WEB</span></div><div class="system-details system-details-wide"><div><span>CPU</span><b>Modelo não liberado pelo navegador</b></div><div><span>CPU lógica</span><b>${h(cores)}</b></div><div><span>RAM</span><b>${h(ram)}</b></div><div><span>GPU / VRAM</span><b>Modelo e VRAM indisponíveis</b></div></div><div class="system-foot">Para identificar modelo exato, codinome e placa de vídeo, use o aplicativo Windows. Esta prévia não inventa esses dados.</div></section>`;
  }
  if (!hw?.available) return `<section class="panel system-panel"><div class="panel-heading"><h2>${icon('monitor', 18)} Meu sistema</h2><span class="provided-pill">NÃO DETECTADO</span></div><div class="system-foot">${h(hw?.error || 'Lendo informações locais…')}</div></section>`;
  const gpuRows = hw.gpus?.length ? hw.gpus.map((gpu) => `<div><span>${gpu.integrated ? 'Gráficos integrados' : 'Placa de vídeo'}</span><b>${h(gpu.vendor ? `${gpu.vendor} ${gpu.model}` : gpu.model)}</b></div>`).join('') : '<div><span>GPU</span><b>Modelo não informado pelo driver</b></div>';
  const vramText = hw.gpus?.length ? hw.gpus.map((gpu) => `${gpu.vramMB ? `${(gpu.vramMB / 1024).toFixed(1)} GB` : gpu.sharedMemory ? 'Compartilhada; tamanho não informado' : 'Não informada'}`).join(' · ') : 'Não informada';
  const codename = hw.cpu?.codename ? ` · ${h(hw.cpu.codename)}` : '';
  return `<section class="panel system-panel"><div class="panel-heading"><h2>${icon('monitor', 18)} Meu sistema</h2><span class="provided-pill">DETECTADO</span></div><div class="system-details system-details-wide"><div><span>Sistema</span><b>${h(hw.os || 'Windows')}</b></div><div><span>Processador</span><b>${h(hw.cpu?.model || 'Modelo não informado')}${codename}</b></div>${gpuRows}<div><span>RAM total</span><b>${formatRam(hw.ram?.totalBytes)}</b></div><div><span>RAM disponível</span><b>${formatRam(hw.ram?.availableBytes)}</b></div><div><span>VRAM</span><b>${h(vramText)}</b></div></div><div class="system-foot">Leitura local via biblioteca de inventário do aplicativo. VRAM compartilhada não é estimada como memória dedicada. ${hw.note ? h(hw.note) : ''}</div></section>`;
}
function recommendations() {
  const hw = state.hardware;
  if (!desktop || !hw?.available) return `<div class="recommendation-content"><b>Detecção completa disponível no aplicativo Windows</b><p>A versão web recebe apenas capacidades limitadas do navegador. Não é possível recomendar uma configuração exata sem CPU/GPU/VRAM identificadas.</p></div>`;
  const ramGB = (hw.ram?.totalBytes || 0) / (1024 ** 3);
  const hasDiscreteGpu = Boolean(hw.hasDiscreteGpu);
  let advice = 'Mantenha o renderizador original do jogo como padrão. DXVK e VKD3D-Proton só fazem sentido para APIs Direct3D correspondentes e dependem de um driver Vulkan funcional.';
  let label = 'Perfil conservador sugerido';
  if (ramGB > 0 && ramGB <= 8) advice = 'Memória total limitada detectada. Comece com configurações gráficas baixas no próprio jogo e evite camadas adicionais até medir estabilidade.';
  else if (!hasDiscreteGpu) advice = 'Nenhuma GPU dedicada foi detectada. A configuração lista apenas os gráficos integrados encontrados. Não há validação automática de versão Vulkan nem de compatibilidade do jogo.';
  else advice = 'Uma GPU dedicada foi detectada. Confirme o driver Vulkan do fabricante e a API do jogo antes de escolher uma camada; a detecção não é um teste de compatibilidade.';
  if (hw.cpu?.codename) label = 'Codinome inferido pelo modelo';
  return `<div class="recommendation-content"><b>${h(label)}</b><p>${h(advice)}</p><small>Regra heurística informativa; nenhuma alteração é aplicada automaticamente.</small></div>`;
}
function catalogShortcut() {
  const count = state.sources.length;
  return `<section class="panel catalog-shortcut"><div class="panel-heading"><h2>${icon('download', 18)} Camadas e forks</h2><span class="demo-count">${count} fontes comunitárias</span></div><p>Consulte versões oficiais e adicione repositórios GitHub/GitLab para selecionar releases por jogo.</p><button class="text-link" data-nav="downloads">Abrir catálogo ${icon('arrow', 13)}</button></section>`;
}
function quickActions() {
  return `<section class="panel quick-panel"><div class="panel-heading"><h2>${icon('spark', 18)} Ações rápidas</h2></div><div class="quick-grid"><button class="quick-action" data-action="add-game">${icon('folder', 21)}<span>Adicionar jogo</span></button><button class="quick-action" data-nav="downloads">${icon('download', 21)}<span>Catálogo de forks</span></button><button class="quick-action" data-nav="settings">${icon('settings', 21)}<span>Perfis gráficos</span></button><button class="quick-action" data-action="refresh-hardware">${icon('refresh', 21)}<span>Detectar hardware</span></button></div></section>`;
}
function pageGames() {
  let games = sortedGames();
  if (state.page === 'favorites') games = games.filter((game) => state.favorites.includes(game.id));
  if (state.page === 'history') games = games.filter((game) => state.history.includes(game.id));
  if (state.search.trim()) games = games.filter((game) => `${game.title} ${game.path || ''}`.toLowerCase().includes(state.search.trim().toLowerCase()));
  const labels = { games: ['Meus jogos', 'Somente executáveis que você adicionou.'], favorites: ['Favoritos', 'Seus jogos marcados como favoritos.'], history: ['Histórico', 'Jogos que você abriu pelo aplicativo.'] };
  const [title, subtitle] = labels[state.page] || labels.games;
  const empty = state.search.trim()
    ? emptyState('Nenhum resultado para esta busca', 'Tente outro nome ou caminho, ou limpe o filtro.', 'Limpar busca', 'clear-search')
    : state.page === 'favorites'
      ? emptyState('Ainda não há favoritos', 'Marque seus jogos com a estrela para encontrá-los aqui.', 'Abrir biblioteca', 'games', 'data-nav')
      : state.page === 'history'
        ? emptyState('Nenhum jogo iniciado', 'Os jogos abertos pelo aplicativo aparecerão nesta lista.', 'Abrir biblioteca', 'games', 'data-nav')
        : emptyState('Sua biblioteca está vazia', 'Adicione um executável do seu computador para preencher esta lista.');
  return `<div class="page standard-page"><div class="page-title-row"><div><div class="eyebrow">BIBLIOTECA LOCAL</div><h1>${title}</h1><p>${subtitle}</p></div><button class="button-primary" data-action="add-game">${icon('plus', 16)} Adicionar jogo</button></div><div class="library-toolbar"><span>${games.length} ${games.length === 1 ? 'jogo' : 'jogos'} na lista</span><button class="filter-chip" data-action="sort-games">${icon('settings', 14)} Ordenar: ${state.sort === 'alpha' ? 'A–Z' : 'recentes'}</button></div><div class="library-grid">${games.length ? games.map((game) => addGameCard(game)).join('') : empty}</div></div>`;
}
function sourceLabel(source) { return source?.name || 'Fonte não encontrada'; }
function profilePage() {
  if (!state.games.length) return `<div class="page standard-page">${emptyState('Adicione um jogo para criar um perfil', 'Cada executável pode ter preferências gráficas separadas.')}</div>`;
  if (!getGame(state.selectedGame)) state.selectedGame = state.games[0].id;
  const game = getGame(state.selectedGame);
  const profile = getProfile(game.id);
  const useDxvk = profile.layer === 'dxvk';
  const useVkd3d = profile.layer === 'vkd3d';
  const kind = useDxvk ? 'dxvk' : 'vkd3d';
  const source = selectedSource(profile, kind);
  const sourceField = useDxvk ? 'dxvkSource' : 'vkd3dSource';
  const versionField = useDxvk ? 'dxvkVersion' : 'vkd3dVersion';
  const versions = source?.releases || [];
  const incompatible = (profile.api === 'd3d12' && useDxvk) || (profile.api === 'd3d11' && useVkd3d);
  const sourceOptions = sourcesFor(kind).map((item) => `<option value="${h(item.id)}" ${item.id === source?.id ? 'selected' : ''}>${h(sourceLabel(item))}${item.id.startsWith('official-') ? '' : ' · fork comunitário'}</option>`).join('');
  const versionOptions = versions.length ? versions.map((release) => `<option value="${h(release.tag)}" ${profile[versionField] === release.tag ? 'selected' : ''}>${h(release.tag)}${release.prerelease ? ' · pré-lançamento' : ''}</option>`).join('') : `<option value="" selected>Nenhuma release consultada</option>`;
  const apiWarning = incompatible ? '<div class="compat-warning danger"><b>API e camada incompatíveis</b><p>Confira a API real do jogo: DXVK é para D3D8–11 e VKD3D-Proton é para D3D12.</p></div>' : '';
  const layerNotice = useVkd3d ? '<div class="compat-warning caution"><b>Compatibilidade não confirmada</b><p>VKD3D-Proton requer Vulkan 1.3 e tem foco principal em Proton/Wine. A configuração escolhida não comprova que o jogo Windows funcionará.</p></div>' : useDxvk ? '<div class="compat-warning caution"><b>Driver Vulkan obrigatório</b><p>Escolher uma release não instala driver nem DLL. A interface salva apenas as preferências por jogo.</p></div>' : '<div class="compat-warning neutral"><b>Modo original do jogo</b><p>Sem camada DirectX → Vulkan selecionada.</p></div>';
  return `<div class="page standard-page settings-page"><div class="page-title-row"><div><div class="eyebrow">CONFIGURAÇÃO POR JOGO</div><h1>Perfis gráficos</h1><p>Preferências locais independentes para cada jogo.</p></div><span class="save-state">${icon('check', 14)} Salvo neste dispositivo</span></div><div class="settings-layout"><section class="panel profile-panel"><div class="profile-head"><div class="profile-game-thumb">${icon('game', 22)}</div><div><span class="eyebrow">JOGO SELECIONADO</span><h2>${h(game.title)}</h2><small>${h(game.path ? 'Executável adicionado por você' : 'Entrada criada na prévia web')}</small></div></div><div class="form-grid"><label class="field-label full">Jogo<select data-field="selectedGame">${state.games.map((item) => `<option value="${h(item.id)}" ${item.id === game.id ? 'selected' : ''}>${h(item.title)}</option>`).join('')}</select></label><label class="field-label">API do jogo<select data-field="api" data-game="${h(game.id)}"><option value="auto" ${profile.api === 'auto' ? 'selected' : ''}>Não informada / automática</option><option value="d3d11" ${profile.api === 'd3d11' ? 'selected' : ''}>Direct3D 8–11</option><option value="d3d12" ${profile.api === 'd3d12' ? 'selected' : ''}>Direct3D 12</option><option value="vulkan" ${profile.api === 'vulkan' ? 'selected' : ''}>Vulkan nativo</option></select><small>Detecção automática da API do jogo ainda não é realizada.</small></label><label class="field-label">Camada DirectX → Vulkan<select data-field="layer" data-game="${h(game.id)}"><option value="native" ${profile.layer === 'native' ? 'selected' : ''}>Nenhuma · renderizador original</option><option value="dxvk" ${profile.layer === 'dxvk' ? 'selected' : ''}>DXVK · Direct3D 8–11</option><option value="vkd3d" ${profile.layer === 'vkd3d' ? 'selected' : ''}>VKD3D-Proton · Direct3D 12</option></select></label>${(useDxvk || useVkd3d) ? `<label class="field-label full">Repositório/fork<select data-field="${sourceField}" data-game="${h(game.id)}">${sourceOptions}</select><small>Os forks são independentes e não oficiais. Confira código, licença e riscos antes de usar.</small></label><div class="field-label full release-picker"><label class="field-label">Versão / release<select data-field="${versionField}" data-game="${h(game.id)}">${versionOptions}</select></label><button class="button-outline" data-action="refresh-source" data-source="${h(source?.id || '')}">${icon('refresh', 14)} Consultar releases</button></div>` : ''}<label class="field-label">Driver Vulkan<select data-field="driver" data-game="${h(game.id)}"><option value="system" ${profile.driver === 'system' ? 'selected' : ''}>Driver fornecido pelo sistema</option><option value="dozen" ${profile.driver === 'dozen' ? 'selected' : ''}>Mesa Dozen (opção experimental)</option></select><small>Esta preferência não troca nem instala um driver.</small></label>${useDxvk ? `<label class="field-label">HUD DXVK<select data-field="dxvkHud" data-game="${h(game.id)}"><option value="off" ${profile.dxvkHud === 'off' ? 'selected' : ''}>Desativado</option><option value="fps" ${profile.dxvkHud === 'fps' ? 'selected' : ''}>FPS</option><option value="full" ${profile.dxvkHud === 'full' ? 'selected' : ''}>Completo</option></select><small>Preferência guardada no perfil; não aplicada ao processo do jogo.</small></label><div class="toggle-row form-toggle"><div><b>Shaders assíncronos</b><small>Opção de preferência para forks que a implementam; não é parâmetro oficial do DXVK.</small></div><label class="switch"><input type="checkbox" data-field="asyncShaders" data-game="${h(game.id)}" ${profile.asyncShaders ? 'checked' : ''}><span></span></label></div><div class="toggle-row form-toggle"><div><b>Cache de shaders</b><small>Preferência visual, ainda não aplicada na inicialização.</small></div><label class="switch"><input type="checkbox" data-field="shaderCache" data-game="${h(game.id)}" ${profile.shaderCache ? 'checked' : ''}><span></span></label></div>` : ''}</div><div class="compatibility-stack">${apiWarning}${layerNotice}<button class="button-primary save-profile" data-action="save-profile">${icon('check', 15)} Salvar perfil</button></div></section><aside class="settings-aside"><section class="panel quick-reference"><div class="panel-heading"><h2>${icon('spark', 18)} Recomendação para este PC</h2></div>${recommendations()}</section><section class="panel quick-reference"><div class="panel-heading"><h2>${icon('info', 18)} O que as opções fazem</h2></div><div class="reference-line"><span class="reference-dot blue"></span><p><b>DXVK</b>Converte chamadas Direct3D 8–11 para Vulkan, se instalado e aceito pelo jogo.</p></div><div class="reference-line"><span class="reference-dot violet"></span><p><b>VKD3D-Proton</b>Converte D3D12 para Vulkan; foco principal Proton/Wine e requisito Vulkan 1.3.</p></div><div class="reference-line"><span class="reference-dot green"></span><p><b>Forks</b>Builds da comunidade podem mudar comportamento e não têm garantia de suporte.</p></div></section></aside></div></div>`;
}
function releaseCard(source, isBuiltin = false) {
  const releases = source.releases?.length || 0;
  const kindLabel = source.kind === 'dxvk' ? 'DXVK' : 'VKD3D-Proton';
  return `<article class="panel download-card source-card"><div class="download-icon ${source.kind === 'dxvk' ? 'blue' : 'violet'}">${icon(source.kind === 'dxvk' ? 'game' : 'cpu', 21)}</div><div class="download-card-copy"><span>${h(kindLabel)} ${isBuiltin ? 'oficial' : '· fork comunitário'}</span><h2>${h(source.name)}</h2><p>${h(source.url)} · ${releases} releases carregadas</p></div><div class="source-actions"><button class="button-outline" data-action="refresh-source" data-source="${h(source.id)}">${icon('refresh', 14)} Atualizar releases</button><a class="button-outline external-source" href="${h(source.url)}" target="_blank" rel="noopener">Abrir repositório ${icon('external', 13)}</a>${!isBuiltin ? `<button class="icon-button remove-source" data-action="remove-source" data-source="${h(source.id)}" aria-label="Remover fonte">${icon('trash', 15)}</button>` : ''}</div></article>`;
}
function downloadsPage() {
  const custom = state.sources;
  return `<div class="page standard-page"><div class="page-title-row"><div><div class="eyebrow">VERSÕES E REPOSITÓRIOS</div><h1>Catálogo gráfico</h1><p>Consulte releases oficiais ou cadastre forks públicos do GitHub/GitLab.</p></div><button class="button-primary" data-action="add-fork">${icon('plus', 16)} Adicionar fork</button></div><section class="catalog-section"><div class="panel-heading"><h2>Fontes oficiais</h2><span class="provided-pill">ORIGINAIS</span></div>${BUILTIN_SOURCES.map((source) => releaseCard(source, true)).join('')}</section><section class="catalog-section"><div class="panel-heading"><h2>Forks e fontes cadastradas</h2><span class="provided-pill">${custom.length} fontes</span></div><div class="catalog-tip">Exemplos inseridos conforme os links enviados. Use “Atualizar releases” para buscar tags públicas; nenhuma DLL é baixada ou instalada.</div>${custom.length ? custom.map((source) => releaseCard(source)).join('') : emptyState('Nenhum fork cadastrado', 'Adicione uma URL pública de GitHub ou GitLab.')}</section><section class="panel catalog-note">${icon('shield', 17)}<span>A seleção de release apenas salva a preferência do perfil. Para evitar alterações silenciosas, esta versão não copia DLLs nem modifica a pasta do jogo.</span></section></div>`;
}
function aboutPage() {
  return `<div class="page standard-page"><div class="page-title-row"><div><div class="eyebrow">SOBRE</div><h1>VKxd Launcher</h1><p>Biblioteca local e configuração gráfica por jogo.</p></div><span class="version-pill">0.2.0</span></div><div class="about-grid"><section class="panel about-main"><div class="about-logo">${brand()}</div><h2>Aplicativo Windows e Preview</h2><p>O instalador Windows usa leitura local para obter processador, sistema, memória e controladores gráficos. Os executáveis são adicionados por um seletor nativo e podem ser abertos pelo próprio launcher.</p><h2>Limites das configurações</h2><p>As versões e os forks são consultados pelas páginas públicas de releases. Perfis, HUD e cache ficam guardados por jogo, mas esta versão não baixa DLLs, não as injeta nem modifica a pasta do jogo. O seletor não significa que o DXVK ou VKD3D-Proton esteja ativo.</p><div class="about-callout">${icon('shield', 17)}<span>Recomendações baseiam-se apenas em regras simples do hardware detectado. Não medem suporte Vulkan, FPS nem compatibilidade de um jogo; a verificação do driver continua necessária.</span></div></section><section class="panel about-sources"><div class="panel-heading"><h2>${icon('library', 17)} Fontes</h2></div><a href="https://github.com/doitsujin/dxvk/releases" target="_blank" rel="noopener">DXVK oficial ${icon('external', 13)}</a><a href="https://github.com/HansKristian-Work/vkd3d-proton/releases" target="_blank" rel="noopener">VKD3D-Proton oficial ${icon('external', 13)}</a><a href="https://gitlab.com/Ph42oN/dxvk-gplasync" target="_blank" rel="noopener">Exemplo DXVK GPLAsync ${icon('external', 13)}</a><a href="https://github.com/Sporif/dxvk-async/releases" target="_blank" rel="noopener">Exemplo DXVK async ${icon('external', 13)}</a><a href="https://www.electronjs.org/docs/latest/tutorial/security" target="_blank" rel="noopener">Segurança Electron ${icon('external', 13)}</a></section></div></div>`;
}
function pageBody() {
  if (state.page === 'home') return homePage();
  if (['games', 'favorites', 'history'].includes(state.page)) return pageGames();
  if (state.page === 'downloads') return downloadsPage();
  if (state.page === 'settings') return profilePage();
  if (state.page === 'about') return aboutPage();
  return homePage();
}
function modal() {
  if (!state.modal) return '';
  if (state.modal === 'fork') return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><button class="modal-close icon-button" data-action="close-modal" aria-label="Fechar">${icon('close', 17)}</button><span class="eyebrow">CATÁLOGO COMUNITÁRIO</span><h2 id="modalTitle">Adicionar fork</h2><p>Cadastre um repositório público HTTPS para consultar e selecionar releases. Não será baixado nem instalado código.</p><label class="field-label">Tipo<select id="forkKind"><option value="dxvk">DXVK / fork D3D8–11</option><option value="vkd3d">VKD3D-Proton / fork D3D12</option></select></label><label class="field-label">Nome exibido<input id="forkName" maxlength="70" placeholder="Ex.: Minha build" /></label><label class="field-label">URL do repositório<input id="forkUrl" type="url" value="https://github.com/Sporif/dxvk-async" placeholder="https://github.com/usuario/projeto" /></label><div class="modal-actions"><button class="button-glass" data-action="close-modal">Cancelar</button><button class="button-primary" data-action="confirm-fork">${icon('plus', 15)} Cadastrar e consultar</button></div></section></div>`;
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><button class="modal-close icon-button" data-action="close-modal" aria-label="Fechar">${icon('close', 17)}</button><span class="eyebrow">BIBLIOTECA LOCAL</span><h2 id="modalTitle">Adicionar um jogo</h2><p>${desktop ? 'Selecione um executável .exe. O caminho ficará salvo localmente para você abri-lo depois.' : 'A prévia web só pode salvar o nome selecionado; o navegador não revela o caminho real do executável.'}</p><label class="file-drop">${icon('folder', 23)}<span>${h(state.pendingFile || 'Clique para selecionar um .exe')}</span><small>${desktop ? 'O seletor nativo grava o caminho local do executável.' : 'O navegador disponibiliza apenas o nome do arquivo.'}<input id="exePicker" type="file" accept=".exe,application/vnd.microsoft.portable-executable" /></small></label><label class="field-label">Nome mostrado<input id="newGameName" type="text" maxlength="64" value="${h(state.pendingFile.replace(/\.exe$/i, '') || '')}" placeholder="Ex.: Meu jogo" /></label><div class="modal-actions"><button class="button-glass" data-action="close-modal">Cancelar</button><button class="button-primary" data-action="confirm-add-game">${icon('plus', 15)} Adicionar à biblioteca</button></div></section></div>`;
}
function renderApp() {
  const title = NAV.find(([id]) => id === state.page)?.[1] || 'Início';
  document.querySelector('#app').innerHTML = `${sidebar()}<main class="app-main"><div class="main-scroll">${topbar()}<div class="page-heading-mobile">${h(title)}</div>${pageBody()}<footer class="app-footer"><span>VKXD LAUNCHER <i>·</i> ${desktop ? 'APLICATIVO WINDOWS' : 'PRÉVIA INTERATIVA'}</span><span>Perfis locais · sem instalação silenciosa de DLLs</span></footer></div></main>${modal()}${state.toast ? `<div class="toast" role="status">${icon('info', 16)}<span>${h(state.toast)}</span></div>` : ''}`;
}
function repoApiUrl(input) {
  const url = new URL(String(input || '').trim());
  if (url.protocol !== 'https:') throw new Error('A URL precisa usar HTTPS.');
  const host = url.hostname.toLowerCase();
  if (!['github.com', 'www.github.com', 'gitlab.com', 'www.gitlab.com'].includes(host)) throw new Error('Só aceito repositórios públicos do GitHub ou GitLab.');
  let parts = url.pathname.split('/').filter(Boolean);
  if (parts.at(-1)?.endsWith('.git')) parts[parts.length - 1] = parts.at(-1).slice(0, -4);
  const separator = parts.indexOf('-');
  if (separator >= 0) parts = parts.slice(0, separator);
  if (host.includes('github')) parts = parts.slice(0, 2);
  if (parts.length < 2) throw new Error('A URL precisa apontar para um repositório.');
  const project = parts.join('/');
  return host.includes('github') ? `https://api.github.com/repos/${parts[0]}/${parts[1]}/releases?per_page=20` : `https://gitlab.com/api/v4/projects/${encodeURIComponent(project)}/releases?per_page=20`;
}
async function refreshSource(sourceId) {
  const source = state.sources.find((item) => item.id === sourceId) || BUILTIN_SOURCES.find((item) => item.id === sourceId);
  if (!source) return setToast('Fonte não encontrada.');
  try {
    let releases;
    if (desktop) releases = await desktop.fetchReleases(source.url);
    else {
      const response = await fetch(repoApiUrl(source.url), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error(`O serviço respondeu HTTP ${response.status}.`);
      const payload = await response.json();
      releases = payload.map((item) => ({ tag: item.tag_name || item.name, url: item.html_url || item.web_url, prerelease: Boolean(item.prerelease || item.upcoming_release) })).filter((item) => item.tag && item.url).slice(0, 20);
    }
    const custom = state.sources.find((item) => item.id === sourceId);
    if (custom) custom.releases = releases;
    else source.releases = releases;
    saveState(); renderApp();
    setToast(releases.length ? `${releases.length} releases carregadas de ${source.name}.` : `Nenhuma release publicada encontrada para ${source.name}.`);
  } catch (error) {
    setToast(error?.message || 'Não foi possível consultar releases agora.');
  }
}
async function createFork() {
  const urlText = document.querySelector('#forkUrl')?.value.trim() || '';
  const nameText = document.querySelector('#forkName')?.value.trim() || '';
  const kind = document.querySelector('#forkKind')?.value === 'vkd3d' ? 'vkd3d' : 'dxvk';
  try {
    repoApiUrl(urlText);
  } catch (error) {
    setToast(error.message); return;
  }
  const parsed = new URL(urlText);
  const repoPart = parsed.pathname.split('/').filter(Boolean).slice(0, 2).join('/');
  const name = nameText || repoPart || 'Fork da comunidade';
  const source = { id: `custom-${crypto.randomUUID?.() || Date.now()}`, kind, name, url: urlText, releases: [] };
  state.sources.unshift(source);
  state.modal = '';
  saveState(); state.page = 'downloads'; renderApp();
  await refreshSource(source.id);
}
async function initialize() {
  // Paint the dashboard shell before desktop IPC; hardware enumeration may take time.
  renderApp();
  if (desktop) {
    try {
      const [games, hardware] = await Promise.all([desktop.listGames(), desktop.readHardware()]);
      state.games = Array.isArray(games) ? games : [];
      state.hardware = hardware;
      if (!getGame(state.selectedGame)) state.selectedGame = state.games[0]?.id || '';
      saveState();
    } catch {
      state.hardware = { available: false, error: 'O aplicativo não conseguiu consultar as informações locais.' };
    }
  } else {
    state.hardware = {
      available: false,
      source: 'browser',
      ramEstimateGB: navigator.deviceMemory || null,
      logicalProcessors: navigator.hardwareConcurrency || null,
    };
  }
  renderApp();
}

initialize();
const app = document.querySelector('#app');
app.addEventListener('click', async (event) => {
  const external = event.target.closest('a[href^="https://"]');
  if (external && desktop) { event.preventDefault(); desktop.openExternal(external.href); return; }
  const nav = event.target.closest('[data-nav]');
  if (nav) { state.page = nav.dataset.nav; renderApp(); return; }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, game: gameId, source: sourceId } = button.dataset;
  if (action === 'add-game') {
    if (desktop) {
      const added = await desktop.addGame();
      if (!added) return;
      state.games = await desktop.listGames();
      state.selectedGame = added.id;
      state.page = 'settings'; saveState(); renderApp();
      setToast(`${added.title} foi adicionado à biblioteca.`);
    } else { state.modal = 'game'; state.pendingFile = ''; renderApp(); }
  } else if (action === 'confirm-add-game') {
    const title = document.querySelector('#newGameName')?.value.trim() || state.pendingFile.replace(/\.exe$/i, '').trim();
    if (!title) { setToast('Selecione um arquivo .exe ou informe um nome.'); return; }
    const id = `web-${Date.now()}`;
    state.games.unshift({ id, title, path: '', addedAt: Date.now(), lastPlayedAt: null });
    state.selectedGame = id; state.modal = ''; state.page = 'settings';
    saveState(); renderApp(); setToast('Jogo adicionado. No Preview web, abrir executáveis não é permitido pelo navegador.');
  } else if (action === 'close-modal') {
    if (event.target.closest('.modal') && !event.target.closest('[data-action="close-modal"]')) return;
    state.modal = ''; renderApp();
  } else if (action === 'confirm-fork') {
    await createFork();
  } else if (action === 'profile') {
    state.selectedGame = gameId; state.page = 'settings'; renderApp();
  } else if (action === 'launch') {
    if (!desktop) { setToast('O navegador não pode executar programas do seu PC. Abra o jogo pelo VKxd Launcher no Windows.'); return; }
    const result = await desktop.launchGame(gameId);
    if (!result.ok) { setToast(result.message); return; }
    state.games = result.games || await desktop.listGames();
    state.history = [gameId, ...state.history.filter((id) => id !== gameId)];
    saveState(); renderApp(); setToast('Executável aberto. As camadas gráficas do perfil não foram instaladas automaticamente.');
  } else if (action === 'favorite') {
    state.favorites = state.favorites.includes(gameId) ? state.favorites.filter((id) => id !== gameId) : [...state.favorites, gameId];
    saveState(); renderApp();
  } else if (action === 'remove-game') {
    if (!confirm('Remover este jogo apenas da biblioteca do VKxd Launcher? O arquivo do jogo não será apagado.')) return;
    if (desktop) state.games = await desktop.removeGame(gameId);
    else state.games = state.games.filter((item) => item.id !== gameId);
    state.history = state.history.filter((id) => id !== gameId);
    state.favorites = state.favorites.filter((id) => id !== gameId);
    delete state.profiles[gameId];
    if (state.selectedGame === gameId) state.selectedGame = state.games[0]?.id || '';
    saveState(); renderApp(); setToast('Jogo removido da biblioteca; o arquivo original foi mantido.');
  } else if (action === 'save-profile') {
    saveState(); setToast('Preferências salvas para este jogo. Elas não foram aplicadas ao processo.');
  } else if (action === 'add-fork') {
    state.modal = 'fork'; renderApp();
  } else if (action === 'refresh-source') {
    await refreshSource(sourceId);
  } else if (action === 'remove-source') {
    if (!confirm('Remover esta fonte comunitária do catálogo? O repositório não será alterado.')) return;
    state.sources = state.sources.filter((item) => item.id !== sourceId);
    for (const profile of Object.values(state.profiles)) {
      if (profile.dxvkSource === sourceId) profile.dxvkSource = 'official-dxvk';
      if (profile.vkd3dSource === sourceId) profile.vkd3dSource = 'official-vkd3d';
    }
    saveState(); renderApp();
  } else if (action === 'sort-games') {
    state.sort = state.sort === 'recent' ? 'alpha' : 'recent'; saveState(); renderApp();
  } else if (action === 'clear-search') {
    state.search = ''; saveState(); renderApp(); document.querySelector('#globalSearch')?.focus();
  } else if (action === 'refresh-hardware') {
    if (desktop) { state.hardware = await desktop.readHardware(); renderApp(); setToast(state.hardware.available ? 'Informações do sistema atualizadas.' : 'Não foi possível obter os dados de hardware.'); }
    else setToast('O navegador não disponibiliza modelo exato de CPU, GPU ou VRAM; use o aplicativo Windows.');
  } else if (action === 'minimize') {
    if (desktop) desktop.minimize(); else setToast('A prévia web é uma aba do navegador; minimize a janela do navegador.');
  } else if (action === 'maximize') {
    if (desktop) await desktop.toggleMaximize();
    else if (document.fullscreenElement) await document.exitFullscreen?.();
    else await document.documentElement.requestFullscreen?.();
  } else if (action === 'exit') {
    if (desktop) desktop.close(); else setToast('Feche esta aba para sair da prévia.');
  }
});
app.addEventListener('change', (event) => {
  if (event.target.id === 'exePicker') {
    state.pendingFile = event.target.files?.[0]?.name || '';
    const nameInput = document.querySelector('#newGameName');
    if (nameInput && !nameInput.value) nameInput.value = state.pendingFile.replace(/\.exe$/i, '');
    const label = document.querySelector('.file-drop span');
    if (label) label.textContent = state.pendingFile || 'Clique para selecionar um .exe';
    return;
  }
  const control = event.target.closest('[data-field]');
  if (!control) return;
  const { field, game: gameId } = control.dataset;
  if (field === 'selectedGame') state.selectedGame = control.value;
  else if (gameId) saveProfile(gameId, field, control.type === 'checkbox' ? control.checked : control.value);
  renderApp();
});
app.addEventListener('input', (event) => {
  if (event.target.id !== 'globalSearch') return;
  const cursor = event.target.selectionStart;
  state.search = event.target.value;
  saveState(); renderApp();
  const search = document.querySelector('#globalSearch');
  search?.focus();
  if (search && cursor !== null) search.setSelectionRange(cursor, cursor);
});
window.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); document.querySelector('#globalSearch')?.focus(); }
  if (event.key === 'Escape' && state.modal) { state.modal = ''; renderApp(); }
});
