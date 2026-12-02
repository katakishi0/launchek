import './style.css';

const iconPaths = {
  home: '<path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9"/><path d="M9 20v-7h6v7"/>',
  game: '<path d="M6 12h4m-2-2v4m7-1h.01M18 11h.01"/><path d="M7 6h10a4 4 0 0 1 3.8 2.8l1.1 3.7a3 3 0 0 1-4.8 3.1l-2.1-1.6H9l-2.1 1.6a3 3 0 0 1-4.8-3.1l1.1-3.7A4 4 0 0 1 7 6Z"/>',
  library: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8m-8 4h6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5"/><path d="M5 17v4h14v-4"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  settings: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m19.4 15 .1.1 1.4 1.1-1.5 2.6-1.7-.7-.2.1a8 8 0 0 1-1.4.8l-.2.1-.3 1.8h-3l-.3-1.8-.2-.1a8 8 0 0 1-1.4-.8l-.2-.1-1.7.7-1.5-2.6 1.4-1.1.1-.2a8 8 0 0 1 0-1.6l-.1-.2-1.4-1.1 1.5-2.6 1.7.7.2-.1a8 8 0 0 1 1.4-.8l.2-.1.3-1.8h3l.3 1.8.2.1a8 8 0 0 1 1.4.8l.2.1 1.7-.7 1.5 2.6-1.4 1.1-.1.2a8 8 0 0 1 0 1.6Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/>',
  wifi: '<path d="M5 9a11 11 0 0 1 14 0M8 12a6.5 6.5 0 0 1 8 0m-5 4a2 2 0 0 1 2 0m-1 3h.01"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4"/>',
  bolt: '<path d="m13 2-3 8h6l-7 12 2-9H5l8-11Z"/>',
  monitor: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  plus: '<path d="M12 5v14m-7-7h14"/>',
  play: '<path d="m8 5 12 7-12 7V5Z"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  external: '<path d="M14 4h6v6m0-6-9 9"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
  power: '<path d="M12 2v10"/><path d="M5.6 5.6a9 9 0 1 0 12.8 0"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 1v3m6-3v3M9 20v3m6-3v3M1 9h3m-3 6h3m16-6h3m-3 6h3M9 9h6v6H9z"/>',
  spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16Z"/>',
  close: '<path d="m18 6-12 12M6 6l12 12"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2"/>',
  sliders: '<path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M2 14h4m4-6h4m4 8h4"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"/><path d="M3 9h18"/>',
  trash: '<path d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6"/>',
};

const icon = (name, size = 19) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.spark}</svg>`;
const h = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

const demoGames = [
  { id: 'aether', title: 'Aether Drift', genre: 'Aventura · Demo', image: '/assets/neon-city-night.jpg', time: '12 h', tag: 'Perfil de teste' },
  { id: 'neon', title: 'Neon Divide', genre: 'Ação · Demo', image: '/assets/neon-street.jpg', time: '8 h', tag: 'Perfil de teste' },
  { id: 'moss', title: 'Mossbound', genre: 'Exploração · Demo', image: '/assets/neon-city-wide.jpg', time: '5 h', tag: 'Perfil de teste' },
  { id: 'sol', title: 'Ruins of Sol', genre: 'RPG · Demo', image: '/assets/neon-city-night.jpg', time: '3 h', tag: 'Perfil de teste' },
  { id: 'skyline', title: 'Skyline Zero', genre: 'Corrida · Demo', image: '/assets/neon-street.jpg', time: '2 h', tag: 'Perfil de teste' },
  { id: 'echo', title: 'Starline Echo', genre: 'Indie · Demo', image: '/assets/neon-city-wide.jpg', time: '1 h', tag: 'Perfil de teste' },
];
const navItems = [
  ['home', 'Início', 'home'], ['games', 'Meus Jogos', 'game'], ['library', 'Biblioteca', 'library'],
  ['downloads', 'Downloads', 'download'], ['favorites', 'Favoritos', 'star'], ['history', 'Histórico', 'clock'],
  ['settings', 'Configurações', 'settings'], ['about', 'Sobre', 'info'],
];
const dxvkVersions = ['3.1.1', '3.1', '3.0.2', '2.7.1', '2.6.2'];
const vkd3dVersions = ['3.1', '3.0.1', '2.14.1', '2.14'];
const dxvkReleases = 'https://github.com/doitsujin/dxvk/releases';
const vkd3dReleases = 'https://github.com/HansKristian-Work/vkd3d-proton/releases';

const defaultState = {
  page: 'home',
  search: '',
  selectedGame: 'aether',
  games: demoGames,
  profiles: {},
  history: [],
  favorites: ['aether', 'moss'],
  sort: 'recent',
  modal: false,
  pendingFile: '',
  toast: '',
};
let state;
try {
  const saved = JSON.parse(localStorage.getItem('nebula-launcher-state') || 'null');
  state = saved && typeof saved === 'object' ? { ...defaultState, ...saved, games: saved.games?.length ? saved.games : demoGames } : { ...defaultState };
} catch {
  state = { ...defaultState };
}

const getGame = (id) => state.games.find((game) => game.id === id) || state.games[0];
const getProfile = (id) => state.profiles[id] || { driver: 'intel', layer: 'native', api: 'auto', dxvkVersion: '3.1.1', vkd3dVersion: '3.1', showHud: false, shaderCache: true };
function saveState() {
  localStorage.setItem('nebula-launcher-state', JSON.stringify(state));
}
function setToast(message) {
  state.toast = message;
  renderApp();
  window.clearTimeout(setToast.timer);
  setToast.timer = window.setTimeout(() => {
    state.toast = '';
    renderApp();
  }, 3600);
}
function logo() {
  return `<div class="brand"><div class="brand-mark"><svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="brandGlow" x1="4" y1="4" x2="44" y2="44"><stop stop-color="#7efbff"/><stop offset=".52" stop-color="#20aaff"/><stop offset="1" stop-color="#745bff"/></linearGradient></defs><circle cx="24" cy="24" r="19" fill="none" stroke="url(#brandGlow)" stroke-width="4"/><path d="M31 14 20 19l-4 14 12-7 3-12Z" fill="url(#brandGlow)"/><circle cx="24" cy="24" r="3" fill="#efffff"/></svg></div><div><b>Nebula</b><span>LAUNCHER</span><small>Jogue sem limites</small></div></div>`;
}
function sidebar() {
  return `<aside class="sidebar"><div class="sidebar-top">${logo()}</div><nav class="nav-list" aria-label="Navegação principal">${navItems.map(([id, label, glyph]) => `<button class="nav-item ${state.page === id ? 'active' : ''}" data-nav="${id}">${icon(glyph, 20)}<span>${label}</span>${id === 'downloads' ? '<span class="nav-count">1</span>' : ''}</button>`).join('')}</nav><div class="sidebar-bottom"><div class="sidebar-note"><span class="pulse-dot"></span><span>Perfil local <small>Preferências neste navegador</small></span></div><button class="nav-item exit" data-action="exit-demo">${icon('power', 20)}<span>Sair da prévia</span></button></div></aside>`;
}
function topbar() {
  return `<header class="topbar"><label class="search-box">${icon('search', 20)}<input id="globalSearch" type="search" placeholder="Buscar jogos, apps ou categorias..." value="${h(state.search)}" aria-label="Buscar"/><kbd>⌘ K</kbd></label><div class="topbar-right"><span class="online-status">${icon('wifi', 19)}<span>ONLINE</span></span><button class="icon-button notification" aria-label="Notificações" data-action="notifications">${icon('bell', 19)}<i></i></button><div class="time-block"><b>${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date())}</b><small>PRÉVIA LOCAL</small></div><div class="top-separator"></div><button class="window-control" aria-label="Minimizar prévia" data-action="window-minimize">−</button><button class="window-control square" aria-label="Alternar tela cheia" data-action="window-toggle-fullscreen">□</button><button class="window-control close-window" aria-label="Fechar prévia" data-action="exit-demo">×</button></div></header>`;
}
function gameCard(game, compact = false) {
  const favorite = state.favorites.includes(game.id);
  const searchText = h([game.title, game.genre || ''].join(' ').toLowerCase());
  return `<article class="game-card ${compact ? 'compact' : ''}" data-game-card data-title="${h(game.title.toLowerCase())}" data-search="${searchText}" style="--card-image:url('${h(game.image)}')"><div class="game-card-shade"></div><button class="favorite-button ${favorite ? 'is-favorite' : ''}" data-action="favorite" data-game="${h(game.id)}" aria-label="${favorite ? 'Remover favorito' : 'Favoritar'}">${icon('star', 17)}</button><div class="game-card-content"><span class="card-tag">${h(game.tag || 'Jogo adicionado')}</span><h3>${h(game.title)}</h3><div class="game-meta">${icon('clock', 14)} ${h(game.time || 'Novo')} <span>${h(game.genre || 'Executável local')}</span></div><div class="card-actions"><button class="tiny-primary" data-action="profile" data-game="${h(game.id)}">${icon('sliders', 14)} Perfil gráfico</button><button class="tiny-icon" data-action="launch" data-game="${h(game.id)}" aria-label="Jogar">${icon('play', 15)}</button></div></div></article>`;
}
function hero() {
  return `<section class="hero" style="--hero-image:url('/assets/neon-city-night.jpg')"><div class="hero-vignette"></div><div class="hero-art-chip">${icon('spark', 14)} NEBULA ORIGINAL · CONCEITO</div><div class="hero-copy"><div class="eyebrow"><span class="eyebrow-line"></span> DESTAQUE DA COMUNIDADE</div><h1>AETHER<br/><em>DRIFT</em></h1><p>Descubra paisagens desconhecidas, atravesse cidades de luz e crie seu próximo perfil gráfico em poucos cliques.</p><div class="hero-buttons"><button class="button-primary" data-action="launch" data-game="aether">${icon('play', 17)} Abrir demonstração</button><button class="button-glass" data-action="profile" data-game="aether">${icon('info', 17)} Ver perfil</button></div></div><div class="hero-bottom"><span>01 <i></i> 04</span><div class="hero-dots"><b class="selected"></b><b></b><b></b><b></b></div><span class="hero-genre">AVENTURA · DEMO</span></div></section>`;
}
function newsPanel() {
  return `<section class="panel news-panel"><div class="panel-heading"><h2>${icon('megaphone' in iconPaths ? 'megaphone' : 'bell', 18)} Novidades técnicas</h2><button class="text-link" data-nav="downloads">Ver lista ${icon('arrow', 14)}</button></div><a class="news-item" href="${dxvkReleases}" target="_blank" rel="noopener"><div class="news-thumb news-blue">${icon('game', 24)}</div><div><b>DXVK 3.1.1</b><p>Direct3D 8–11 sobre Vulkan</p><small>RELEASE OFICIAL ${icon('external', 12)}</small></div></a><a class="news-item" href="${vkd3dReleases}" target="_blank" rel="noopener"><div class="news-thumb news-violet">${icon('cpu', 23)}</div><div><b>VKD3D-Proton 3.1</b><p>D3D12 · requer Vulkan 1.3</p><small>USO PRINCIPAL: PROTON/WINE ${icon('external', 12)}</small></div></a><div class="news-item news-notice"><div class="news-thumb news-green">${icon('shield', 23)}</div><div><b>Compatibilidade primeiro</b><p>Sem trocar seu driver Intel no protótipo.</p><small>PERFIS DEMONSTRATIVOS</small></div></div></section>`;
}
function quickActions() {
  return `<section class="panel quick-panel"><div class="panel-heading"><h2>${icon('bolt', 19)} Ações rápidas</h2></div><div class="quick-grid"><button class="quick-action" data-action="add-game">${icon('folder', 22)}<span>Adicionar jogo</span></button><button class="quick-action" data-nav="downloads">${icon('download', 22)}<span>Versões e links</span></button><button class="quick-action" data-nav="settings">${icon('settings', 22)}<span>Perfis gráficos</span></button><button class="quick-action" data-action="clear-local">${icon('refresh', 22)}<span>Restaurar demo</span></button></div></section>`;
}
function systemPanel() {
  return `<section class="panel system-panel"><div class="panel-heading"><h2>${icon('monitor', 18)} Meu sistema</h2><span class="provided-pill">INFORMADO</span></div><div class="system-card"><div class="system-orbit"><div><b>UHD</b><small>iGPU</small></div></div><div class="system-details"><div><span>Sistema</span><b>Windows · perfil manual</b></div><div><span>CPU</span><b>Intel Celeron N5100</b></div><div><span>Gráficos</span><b>Intel UHD integrada</b></div><div><span>Dozen</span><b class="maybe">GPU via D3D12 · não testado</b></div></div></div><div class="system-foot">Este painel mostra dados fornecidos; não fez detecção do PC.</div></section>`;
}
function recentGames() {
  const games = filteredGames().slice(0, 6);
  return `<section class="panel games-panel"><div class="panel-heading"><h2>${icon('game', 20)} Jogos recentes <span class="demo-count">${games.length} exemplos</span></h2><button class="text-link" data-nav="games">Ver biblioteca ${icon('arrow', 14)}</button></div><div class="games-row">${games.length ? games.map((game) => gameCard(game, true)).join('') : emptyState('Nenhum resultado', 'Tente outro termo na busca.')}</div></section>`;
}
function highlights() {
  return `<section class="panel highlights-panel"><div class="panel-heading"><h2>${icon('star', 19)} Em destaque</h2><button class="text-link" data-nav="library">Ver mais ${icon('arrow', 14)}</button></div><div class="highlight-grid"><article class="highlight-card" style="--feature-image:url('/assets/neon-city-wide.jpg')"><div><span>GUIA RÁPIDO</span><h3>Um perfil para cada jogo</h3><p>Teste sem mexer no driver global.</p><button data-action="profile" data-game="aether">Configurar ${icon('arrow', 14)}</button></div></article><article class="highlight-card second" style="--feature-image:url('/assets/neon-street.jpg')"><div><span>CAMADAS DE TRADUÇÃO</span><h3>DirectX → Vulkan</h3><p>DXVK para D3D8–11 · VKD3D para D3D12.</p><button data-nav="settings">Entender compatibilidade ${icon('arrow', 14)}</button></div></article></div></section>`;
}
function homePage() {
  return `<div class="page home-page"><div class="dashboard-layout"><div class="main-column">${hero()}${recentGames()}${highlights()}</div><div class="right-column">${newsPanel()}${quickActions()}${systemPanel()}</div></div></div>`;
}
function filteredGames() {
  const q = state.search.trim().toLowerCase();
  let games = [...state.games];
  if (state.page === 'favorites') games = games.filter((game) => state.favorites.includes(game.id));
  if (state.page === 'history') games = games.filter((game) => state.history.includes(game.id));
  if (q) games = games.filter((game) => `${game.title} ${game.genre}`.toLowerCase().includes(q));
  if (state.sort === 'alpha') games.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  return games;
}
function emptyState(title, subtitle) {
  return `<div class="empty-state">${icon('library', 27)}<b>${h(title)}</b><p>${h(subtitle)}</p><button class="button-primary small" data-action="add-game">${icon('plus', 16)} Adicionar jogo</button></div>`;
}
function gamesPage() {
  const pageLabels = { games: ['Meus Jogos', 'Gerencie os jogos adicionados e mantenha cada perfil separado.'], library: ['Biblioteca', 'Exemplos visuais e jogos que você adicionar neste navegador.'], favorites: ['Favoritos', 'Seus jogos favoritos ficam marcados neste navegador.'], history: ['Histórico', 'Jogos abertos na demonstração apareceriam aqui.'] };
  const [title, subtitle] = pageLabels[state.page] || pageLabels.games;
  const games = filteredGames();
  return `<div class="page standard-page"><div class="page-title-row"><div><div class="eyebrow">SUA COLEÇÃO</div><h1>${title}</h1><p>${subtitle}</p></div><button class="button-primary" data-action="add-game">${icon('plus', 17)} Adicionar jogo</button></div><div class="library-toolbar"><span>${games.length} ${games.length === 1 ? 'item' : 'itens'} <i>·</i> exemplos não indicam instalação real</span><button class="filter-chip" data-action="sort-games">${icon('sliders', 15)} Ordenar: ${state.sort === 'alpha' ? 'A–Z' : 'recentes'}</button></div><div class="library-grid">${games.length ? games.map((game) => gameCard(game)).join('') : emptyState('Nada por aqui ainda', 'Adicione um executável para testar a configuração visual.')}</div></div>`;
}
function warningCard(kind, title, text) {
  return `<div class="compat-warning ${kind}"><div class="warning-icon">${icon(kind === 'good' ? 'check' : kind === 'danger' ? 'info' : 'shield', 18)}</div><div><b>${title}</b><p>${text}</p></div></div>`;
}
function graphicsPanel() {
  const game = getGame(state.selectedGame);
  const profile = getProfile(game.id);
  const dznSelected = profile.driver === 'dozen';
  const dxvkSelected = profile.layer === 'dxvk';
  const vkdSelected = profile.layer === 'vkd3d';
  const releaseVersion = dxvkSelected ? profile.dxvkVersion : profile.vkd3dVersion;
  let guidance = warningCard('neutral', 'Este é um perfil visual', 'Salvar aqui registra preferências no navegador. Não baixa nem copia DLLs e não altera o Windows.');
  if (dznSelected) guidance = warningCard('caution', 'Mesa Dozen · possibilidade de GPU, não garantia', 'O backend Dozen implementa Vulkan sobre Direct3D 12. A build 26.3.1 analisada reporta Vulkan 1.1.363; o uso da Intel UHD no N5100 ainda não foi validado.');
  if (dxvkSelected) guidance = warningCard('caution', 'DXVK exige um driver Vulkan funcional', 'DXVK traduz Direct3D 8–11 para Vulkan. A escolha da versão não instala o ICD Vulkan, não injeta as DLLs no jogo e não garante que o jogo aceite a camada.');
  if (vkdSelected) guidance = dznSelected
    ? warningCard('danger', 'VKD3D-Proton não está validado para esta combinação', 'O projeto exige Vulkan 1.3 e tem como foco principal Proton/Wine. O Dozen 26.3.1 analisado declara Vulkan 1.1.363, abaixo do requisito; não trate esta combinação como funcional no N5100.')
    : warningCard('caution', 'VKD3D-Proton requer recursos Vulkan avançados', 'O projeto exige Vulkan 1.3 e tem como foco principal Proton/Wine. O driver Vulkan Intel e os recursos requeridos não foram medidos neste N5100; uso nativo no Windows é principalmente para testes.');
  if (profile.api === 'd3d12' && dxvkSelected) guidance += warningCard('danger', 'API e camada incompatíveis', 'DXVK atende Direct3D 8–11, não Direct3D 12. Para um jogo D3D12, esta seleção não é a camada correspondente.');
  if (profile.api === 'd3d11' && vkdSelected) guidance += warningCard('danger', 'API e camada incompatíveis', 'VKD3D-Proton atende Direct3D 12. Para um jogo D3D8–11, esta seleção não é a camada correspondente.');
  if (profile.api === 'vulkan' && profile.layer !== 'native') guidance += warningCard('caution', 'O jogo já usa Vulkan', 'DXVK e VKD3D-Proton traduzem APIs Direct3D; selecionar uma delas para um jogo Vulkan nativo pode não fazer sentido.');
  const versionControl = dxvkSelected ? `<label class="field-label">Versão DXVK<select data-field="dxvkVersion" data-game="${h(game.id)}">${dxvkVersions.map((version) => `<option ${profile.dxvkVersion === version ? 'selected' : ''} value="${version}">${version}${version === dxvkVersions[0] ? ' · mais recente' : ''}</option>`).join('')}</select></label><a class="official-link" href="${dxvkReleases}" target="_blank" rel="noopener">Ver releases oficiais ${icon('external', 14)}</a>` : vkdSelected ? `<label class="field-label">Versão VKD3D-Proton<select data-field="vkd3dVersion" data-game="${h(game.id)}">${vkd3dVersions.map((version) => `<option ${profile.vkd3dVersion === version ? 'selected' : ''} value="${version}">${version}${version === vkd3dVersions[0] ? ' · latest' : ''}</option>`).join('')}</select></label><a class="official-link" href="${vkd3dReleases}" target="_blank" rel="noopener">Ver releases oficiais ${icon('external', 14)}</a>` : `<div class="version-placeholder">${icon('shield', 17)} Camada original do jogo</div>`;
  return `<div class="page standard-page settings-page"><div class="page-title-row"><div><div class="eyebrow">CONFIGURAÇÃO POR JOGO</div><h1>Central gráfica</h1><p>Separe o driver Vulkan da camada que traduz DirectX.</p></div><span class="save-state">${icon('check', 15)} Salvo localmente</span></div><div class="settings-layout"><section class="panel profile-panel"><div class="profile-head"><div class="profile-game-thumb" style="--card-image:url('${h(game.image)}')"></div><div><span class="eyebrow">PERFIL ATUAL</span><h2>${h(game.title)}</h2><small>${h(game.genre || 'Executável adicionado')} · só configuração de demonstração</small></div><button class="icon-button" data-action="choose-game" title="Selecionar outro jogo">${icon('refresh', 18)}</button></div><div class="form-grid"><label class="field-label full">Jogo<select data-field="selectedGame"><option value="${h(game.id)}">${h(game.title)}</option>${state.games.filter((item) => item.id !== game.id).map((item) => `<option value="${h(item.id)}">${h(item.title)}</option>`).join('')}</select></label><label class="field-label">Driver Vulkan<select data-field="driver" data-game="${h(game.id)}"><option value="intel" ${profile.driver === 'intel' ? 'selected' : ''}>Driver Intel nativo (sistema)</option><option value="dozen" ${profile.driver === 'dozen' ? 'selected' : ''}>Mesa Dozen 26.3.1 · Vulkan 1.1.363</option></select><small>O perfil não troca nem instala o driver real.</small></label><label class="field-label">API do jogo<select data-field="api" data-game="${h(game.id)}"><option value="auto" ${profile.api === 'auto' ? 'selected' : ''}>Detectar / não informado</option><option value="d3d11" ${profile.api === 'd3d11' ? 'selected' : ''}>Direct3D 8–11</option><option value="d3d12" ${profile.api === 'd3d12' ? 'selected' : ''}>Direct3D 12</option><option value="vulkan" ${profile.api === 'vulkan' ? 'selected' : ''}>Vulkan nativo</option></select><small>Escolha somente se souber a API do jogo.</small></label><label class="field-label full">Camada DirectX → Vulkan<select data-field="layer" data-game="${h(game.id)}"><option value="native" ${profile.layer === 'native' ? 'selected' : ''}>Nenhuma · usar renderizador original</option><option value="dxvk" ${profile.layer === 'dxvk' ? 'selected' : ''}>DXVK · Direct3D 8–11 → Vulkan</option><option value="vkd3d" ${profile.layer === 'vkd3d' ? 'selected' : ''}>VKD3D-Proton · Direct3D 12 → Vulkan</option></select></label><div class="version-block full">${versionControl}</div></div><div class="toggle-row"><div><b>HUD de diagnóstico</b><small>Opção visual; não ativada no jogo.</small></div><label class="switch"><input type="checkbox" data-field="showHud" data-game="${h(game.id)}" ${profile.showHud ? 'checked' : ''}><span></span></label></div><div class="toggle-row"><div><b>Cache de shaders</b><small>Preferência ilustrativa no protótipo.</small></div><label class="switch"><input type="checkbox" data-field="shaderCache" data-game="${h(game.id)}" ${profile.shaderCache ? 'checked' : ''}><span></span></label></div><button class="button-primary save-profile" data-action="save-profile">${icon('check', 16)} Salvar preferência</button></section><aside class="settings-aside"><section class="panel compatibility-panel"><div class="panel-heading"><h2>${icon('shield', 18)} Compatibilidade</h2><span class="provided-pill">N5100</span></div><div class="compat-summary"><div class="compat-circle">?</div><div><b>Não verificada</b><p>Perfil informado manualmente; sem leitura do PC.</p></div></div>${guidance}<div class="backend-chain"><b>Fluxo selecionado</b><div class="chain-row"><span>${dznSelected ? 'Mesa Dozen' : 'Intel Vulkan'}</span><i>→</i><span>${dxvkSelected ? `DXVK ${h(releaseVersion)}` : vkdSelected ? `VKD3D ${h(releaseVersion)}` : 'Jogo'}</span></div><small>${dznSelected ? 'Vulkan é traduzido sobre D3D12; isso não equivale ao driver Intel nativo.' : 'Camadas de tradução dependem do driver Vulkan disponível no Windows.'}</small></div></section><section class="panel quick-reference"><div class="panel-heading"><h2>${icon('info', 18)} Guia rápido</h2></div><div class="reference-line"><span class="reference-dot blue"></span><p><b>DXVK</b>Serve para jogos Direct3D 8, 9, 10 e 11.</p></div><div class="reference-line"><span class="reference-dot violet"></span><p><b>VKD3D-Proton</b>Serve para Direct3D 12; foco Proton/Wine.</p></div><div class="reference-line"><span class="reference-dot green"></span><p><b>Mesa Dozen</b>Implementa Vulkan usando Direct3D 12 do sistema.</p></div><a class="text-link inline-link" href="${dxvkReleases}" target="_blank" rel="noopener">DXVK ${icon('external', 13)}</a><a class="text-link inline-link" href="${vkd3dReleases}" target="_blank" rel="noopener">VKD3D-Proton ${icon('external', 13)}</a></section></aside></div></div>`;
}
function downloadsPage() {
  const items = [
    { label: 'DXVK', version: '3.1.1', detail: 'Direct3D 8–11 → Vulkan · mais recente listado', url: dxvkReleases, icon: 'game', color: 'blue' },
    { label: 'DXVK', version: '3.1', detail: 'Versão anterior para comparação', url: dxvkReleases, icon: 'game', color: 'blue' },
    { label: 'DXVK', version: '3.0.2', detail: 'Versão anterior para comparação', url: dxvkReleases, icon: 'game', color: 'blue' },
    { label: 'DXVK', version: '2.7.1', detail: 'Versão anterior para comparação', url: dxvkReleases, icon: 'game', color: 'blue' },
    { label: 'DXVK', version: '2.6.2', detail: 'Versão anterior para comparação', url: dxvkReleases, icon: 'game', color: 'blue' },
    { label: 'VKD3D-Proton', version: '3.1', detail: 'Direct3D 12 → Vulkan · requer Vulkan 1.3', url: vkd3dReleases, icon: 'cpu', color: 'violet' },
    { label: 'VKD3D-Proton', version: '3.0.1', detail: 'Versão anterior para comparação', url: vkd3dReleases, icon: 'cpu', color: 'violet' },
    { label: 'VKD3D-Proton', version: '2.14.1', detail: 'Versão anterior para comparação', url: vkd3dReleases, icon: 'cpu', color: 'violet' },
    { label: 'VKD3D-Proton', version: '2.14', detail: 'Versão anterior para comparação', url: vkd3dReleases, icon: 'cpu', color: 'violet' },
    { label: 'Mesa Windows', version: '26.3.1', detail: 'Dozen: Vulkan 1.1.363 · D3D12; N5100 não testado', url: 'https://docs.mesa3d.org/', icon: 'spark', color: 'green' },
  ];
  return `<div class="page standard-page"><div class="page-title-row"><div><div class="eyebrow">CATÁLOGO DE VERSÕES</div><h1>Downloads</h1><p>Links oficiais e notas de compatibilidade. A prévia não baixa nem instala arquivos.</p></div><span class="download-safe">${icon('shield', 16)} Links oficiais</span></div><div class="download-grid">${items.map((item) => `<article class="panel download-card"><div class="download-icon ${item.color}">${icon(item.icon, 22)}</div><div class="download-card-copy"><span>${item.label}</span><h2>${item.version}</h2><p>${item.detail}</p></div><a class="button-outline" href="${item.url}" target="_blank" rel="noopener">Abrir releases ${icon('external', 14)}</a></article>`).join('')}</div><div class="download-disclaimer">${icon('info', 17)} <span>Use apenas arquivos oficiais e confira compatibilidade/licença antes de aplicar. No Windows, substituir DLLs pode impedir o jogo de abrir; anti-cheat também pode bloquear ou punir modificações.</span></div></div>`;
}
function settingsPage() { return graphicsPanel(); }
function aboutPage() {
  return `<div class="page standard-page"><div class="page-title-row"><div><div class="eyebrow">SOBRE O PROJETO</div><h1>Nebula Launcher</h1><p>Uma central visual para organizar perfis gráficos — sem truques, sem promessas falsas.</p></div><span class="version-pill">CONCEITO 0.1</span></div><div class="about-grid"><section class="panel about-main"><div class="about-logo">${logo()}</div><h2>O que esta prévia faz</h2><p>Permite navegar por uma biblioteca demonstrativa, escolher um perfil por jogo e comparar versões/links de Mesa, DXVK e VKD3D-Proton. As preferências ficam neste navegador.</p><h2>O que esta prévia ainda não faz</h2><p>Não é um launcher nativo para Windows: não detecta executáveis, não instala DLLs e não inicia jogos. Para virar um aplicativo de verdade, seria preciso implementar um componente local confiável e testar com o jogo concreto.</p><div class="about-callout">${icon('shield', 18)} <span>O perfil do Celeron N5100 foi informado pelo usuário. GPU, Vulkan e desempenho não foram medidos nesta sessão.</span></div></section><section class="panel about-sources"><div class="panel-heading"><h2>${icon('library', 18)} Fontes técnicas</h2></div><a href="${dxvkReleases}" target="_blank" rel="noopener">DXVK releases ${icon('external', 14)}</a><a href="https://github.com/doitsujin/DXVK" target="_blank" rel="noopener">DXVK: escopo D3D8–11 ${icon('external', 14)}</a><a href="${vkd3dReleases}" target="_blank" rel="noopener">VKD3D-Proton releases ${icon('external', 14)}</a><a href="https://github.com/HansKristian-Work/vkd3d-proton/blob/master/README.md" target="_blank" rel="noopener">VKD3D-Proton: requisitos ${icon('external', 14)}</a></section></div></div>`;
}
function pageBody() {
  if (state.page === 'home') return homePage();
  if (['games', 'library', 'favorites', 'history'].includes(state.page)) return gamesPage();
  if (state.page === 'downloads') return downloadsPage();
  if (state.page === 'settings') return settingsPage();
  if (state.page === 'about') return aboutPage();
  return homePage();
}
function modal() {
  if (!state.modal) return '';
  return `<div class="modal-backdrop" data-action="close-modal"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><button class="modal-close icon-button" data-action="close-modal" aria-label="Fechar">${icon('close', 18)}</button><span class="eyebrow">BIBLIOTECA LOCAL</span><h2 id="modalTitle">Adicionar um jogo</h2><p>Selecione um executável para preencher o nome de exemplo. A prévia não lê o caminho nem inicia o arquivo.</p><label class="file-drop">${icon('folder', 24)}<span>${state.pendingFile ? h(state.pendingFile) : 'Clique para escolher um .exe'}</span><small>O navegador só disponibiliza o nome do arquivo a esta demonstração.</small><input id="exePicker" type="file" accept=".exe,application/vnd.microsoft.portable-executable" /></label><label class="field-label">Nome mostrado<input id="newGameName" type="text" maxlength="48" value="${h(state.pendingFile.replace(/\.exe$/i, '') || '')}" placeholder="Ex.: Meu jogo" /></label><div class="modal-actions"><button class="button-glass" data-action="close-modal">Cancelar</button><button class="button-primary" data-action="confirm-add-game">${icon('plus', 16)} Adicionar à demonstração</button></div></section></div>`;
}
function renderApp() {
  const pageTitle = navItems.find(([id]) => id === state.page)?.[1] || 'Início';
  document.querySelector('#app').innerHTML = `${sidebar()}<main class="app-main"><div class="main-scroll">${topbar()}<div class="page-heading-mobile"><span>${pageTitle}</span></div>${pageBody()}<footer class="app-footer"><span>NEBULA LAUNCHER <i>·</i> PRÉVIA INTERATIVA</span><span>Dados demonstrativos · Nenhuma alteração no Windows</span></footer></div></main>${modal()}${state.toast ? `<div class="toast" role="status">${icon('info', 17)}<span>${h(state.toast)}</span></div>` : ''}`;

  const chainRow = document.querySelector('.backend-chain .chain-row');
  if (chainRow) {
    const profile = getProfile(getGame(state.selectedGame).id);
    const translation = profile.layer === 'dxvk' ? `Jogo D3D8–11 → DXVK ${profile.dxvkVersion}` : profile.layer === 'vkd3d' ? `Jogo D3D12 → VKD3D ${profile.vkd3dVersion}` : 'Jogo (API original)';
    const provider = profile.driver === 'dozen' ? 'Mesa Dozen → D3D12' : 'Vulkan Intel';
    chainRow.innerHTML = `<span>${h(translation)}</span><i>→</i><span>${h(provider)}</span>`;
  }
}
function updateProfile(gameId, field, value) {
  state.profiles[gameId] = { ...getProfile(gameId), [field]: value };
  saveState();
}

renderApp();
const app = document.querySelector('#app');
app.addEventListener('click', (event) => {
  const nav = event.target.closest('[data-nav]');
  if (nav) {
    state.page = nav.dataset.nav;
    renderApp();
    return;
  }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, game: gameId } = button.dataset;
  if (action === 'profile') {
    state.selectedGame = gameId || state.selectedGame;
    state.page = 'settings';
    renderApp();
  } else if (action === 'launch') {
    if (gameId && !state.history.includes(gameId)) state.history.unshift(gameId);
    saveState();
    setToast('Prévia apenas: nenhum jogo foi iniciado.');
  } else if (action === 'favorite') {
    state.favorites = state.favorites.includes(gameId) ? state.favorites.filter((id) => id !== gameId) : [...state.favorites, gameId];
    saveState(); renderApp();
  } else if (action === 'add-game') {
    state.modal = true; state.pendingFile = ''; renderApp();
  } else if (action === 'close-modal') {
    if (event.target.closest('.modal') && !event.target.closest('[data-action="close-modal"]')) return;
    state.modal = false; renderApp();
  } else if (action === 'confirm-add-game') {
    const name = document.querySelector('#newGameName')?.value.trim() || state.pendingFile.replace(/\.exe$/i, '').trim();
    if (!name) { setToast('Escolha um arquivo .exe ou informe um nome.'); return; }
    const id = `local-${Date.now()}`;
    state.games.unshift({ id, title: name, genre: 'Executável selecionado · demo', image: '/assets/neon-street.jpg', time: 'Novo', tag: 'Adicionado nesta prévia' });
    state.selectedGame = id;
    state.profiles[id] = { driver: 'intel', layer: 'native', api: 'auto', dxvkVersion: '3.1.1', vkd3dVersion: '3.1', showHud: false, shaderCache: true };
    state.modal = false; state.page = 'settings'; saveState(); renderApp();
    setToast('Jogo adicionado só à lista demonstrativa deste navegador.');
  } else if (action === 'save-profile') {
    setToast('Preferência salva no navegador; não aplicada ao Windows.');
  } else if (action === 'choose-game') {
    setToast('Selecione outro jogo no campo “Jogo” do perfil.');
  } else if (action === 'clear-local') {
    localStorage.removeItem('nebula-launcher-state');
    state = { ...defaultState, games: demoGames, profiles: {}, favorites: ['aether', 'moss'], history: [] };
    renderApp(); setToast('Demonstração restaurada.');
  } else if (action === 'notifications') {
    setToast('Tudo em dia: esta prévia não está baixando arquivos.');
  } else if (action === 'sort-games') {
    state.sort = state.sort === 'recent' ? 'alpha' : 'recent';
    saveState(); renderApp();
  } else if (action === 'window-minimize') {
    setToast('A prévia roda dentro do navegador; use os controles do navegador para minimizá-la.');
  } else if (action === 'window-toggle-fullscreen') {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => setToast('O navegador não permitiu tela cheia nesta prévia.'));
    else setToast('Tela cheia não está disponível neste navegador.');
  } else if (action === 'exit-demo') {
    setToast('Você pode fechar esta aba para sair da prévia.');
  }
});
app.addEventListener('change', (event) => {
  const control = event.target.closest('[data-field]');
  if (control) {
    const { field, game: gameId } = control.dataset;
    if (field === 'selectedGame') state.selectedGame = control.value;
    else if (gameId) updateProfile(gameId, field, control.type === 'checkbox' ? control.checked : control.value);
    renderApp();
    return;
  }
  if (event.target.id === 'exePicker') {
    state.pendingFile = event.target.files?.[0]?.name || '';
    renderApp();
  }
});
app.addEventListener('input', (event) => {
  if (event.target.id === 'globalSearch') {
    state.search = event.target.value;
    saveState();
    document.querySelectorAll('[data-game-card]').forEach((card) => {
      card.hidden = !!state.search && !card.dataset.search.includes(state.search.toLowerCase());
    });
    document.querySelectorAll('.games-row,.library-grid').forEach((container) => {
      const visible = [...container.querySelectorAll('[data-game-card]')].some((card) => !card.hidden);
      container.classList.toggle('has-no-search-results', !visible && !!state.search);
    });
  }
});
window.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault(); document.querySelector('#globalSearch')?.focus();
  }
  if (event.key === 'Escape' && state.modal) { state.modal = false; renderApp(); }
});
