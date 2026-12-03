const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vkxdDesktop', Object.freeze({
  isDesktop: true,
  listGames: () => ipcRenderer.invoke('vkxd:games:list'),
  readHardware: () => ipcRenderer.invoke('vkxd:hardware:read'),
  addGame: () => ipcRenderer.invoke('vkxd:games:add'),
  removeGame: (gameId) => ipcRenderer.invoke('vkxd:games:remove', gameId),
  launchGame: (gameId, profile) => ipcRenderer.invoke('vkxd:games:launch', gameId, profile),
  readDxvkConfig: (gameId) => ipcRenderer.invoke('vkxd:dxvk:config:read', gameId),
  writeDxvkConfig: (gameId, content) => ipcRenderer.invoke('vkxd:dxvk:config:write', gameId, content),
  checkUpdate: () => ipcRenderer.invoke('vkxd:update:check'),
  fetchReleases: (repoUrl) => ipcRenderer.invoke('vkxd:catalog:releases', repoUrl),
  toggleMaximize: () => ipcRenderer.invoke('vkxd:window:toggle-maximize'),
  minimize: () => ipcRenderer.send('vkxd:window:minimize'),
  close: () => ipcRenderer.send('vkxd:window:close'),
  openExternal: (url) => ipcRenderer.invoke('vkxd:external:open', url),
}));
