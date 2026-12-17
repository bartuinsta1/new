// Runs in the page before the game (sandboxed): exposes a tiny, fixed API.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('reelkeepSteam', {
  unlock: (id) => ipcRenderer.send('steam:unlock', String(id)),
  setStat: (id, v) => ipcRenderer.send('steam:stat', String(id), Number(v)),
  info: () => ipcRenderer.sendSync('steam:info'),
});
contextBridge.exposeInMainWorld('reelkeepSave', {
  /** every saved key → JSON string, from the save file / Steam Cloud */
  read: () => ipcRenderer.sendSync('save:read'),
  write: (key, value) => ipcRenderer.send('save:write', String(key), value === null ? null : String(value)),
});
