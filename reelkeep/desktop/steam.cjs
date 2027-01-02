// Steam bridge for the Electron main process. Everything is optional: without
// steamworks.js, without Steam running or without an App ID the game runs the
// same and keeps its save in a local file only.
//
//  - achievements: the page calls window.reelkeepSteam.unlock('FIRST_NIGHT')
//  - stats: window.reelkeepSteam.setStat('KILLS', n)
//  - save: the page's localStorage keys are mirrored into one JSON file in
//    the user data folder AND into Steam Remote Storage (Steam Cloud); on start
//    the newer of the two wins.
const { app, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const SAVE_NAME = 'reelkeep-save.json';
let client = null;
let sw = null;

function appId() {
  const env = Number(process.env.STEAM_APP_ID || process.env.SteamAppId); // Steam sets SteamAppId for games it launches
  if (env) return env;
  for (const dir of [process.resourcesPath || '', __dirname, process.cwd()]) {
    try { const n = Number(fs.readFileSync(path.join(dir, 'steam_appid.txt'), 'utf8').trim()); if (n) return n; } catch { /* next */ }
  }
  return 0;
}

/** Call before app is ready (the overlay hook must be installed early). */
function preinit() {
  try {
    sw = require('steamworks.js');
    // The overlay draws in the main process, and there Windows laptops with two
    // graphics cards always use the weak one. Speed matters more than Shift+Tab.
    if (process.platform !== 'win32') sw.electronEnableSteamOverlay();
  } catch (e) {
    sw = null;
    console.log('[steam] steamworks.js not available, running without Steam:', e.message);
  }
}

function init() {
  const id = appId();
  if (sw && id) {
    try { client = sw.init(id); console.log('[steam] ready, app', id); } catch (e) { client = null; console.log('[steam] init failed (is Steam running?):', e.message); }
  }
  const localFile = path.join(app.getPath('userData'), SAVE_NAME);
  let save = { savedAt: 0, data: {} };
  const parse = (txt) => { try { const j = JSON.parse(txt); return j && typeof j.data === 'object' ? j : null; } catch { return null; } };
  const local = (() => { try { return parse(fs.readFileSync(localFile, 'utf8')); } catch { return null; } })();
  let cloud = null;
  try { if (client && client.cloud.isEnabledForApp() && client.cloud.fileExists(SAVE_NAME)) cloud = parse(client.cloud.readFile(SAVE_NAME)); } catch { cloud = null; }
  save = [local, cloud].filter(Boolean).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))[0] || save;

  let timer = null;
  const flush = () => {
    timer = null;
    save.savedAt = Date.now();
    const txt = JSON.stringify(save);
    try { fs.mkdirSync(path.dirname(localFile), { recursive: true }); fs.writeFileSync(localFile, txt); } catch (e) { console.log('[save] local write failed', e.message); }
    try { if (client && client.cloud.isEnabledForApp()) client.cloud.writeFile(SAVE_NAME, txt); } catch (e) { console.log('[save] cloud write failed', e.message); }
  };

  ipcMain.on('save:read', (e) => { e.returnValue = save.data; });
  ipcMain.on('save:write', (_e, key, value) => {
    if (typeof key !== 'string') return;
    if (value === null) delete save.data[key]; else save.data[key] = String(value);
    if (!timer) timer = setTimeout(flush, 800);
  });
  ipcMain.on('steam:unlock', (_e, id) => { try { client?.achievement.activate(String(id)); } catch { /* offline */ } });
  ipcMain.on('steam:stat', (_e, id, v) => { try { client?.stats.setInt(String(id), Math.floor(Number(v) || 0)); client?.stats.store(); } catch { /* offline */ } });
  ipcMain.on('steam:info', (e) => { e.returnValue = { steam: !!client, deck: (() => { try { return !!client?.utils.isSteamRunningOnSteamDeck(); } catch { return false; } })() }; });
  app.on('before-quit', () => { if (timer) { clearTimeout(timer); flush(); } });
}

module.exports = { preinit, init };
