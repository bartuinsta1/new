// Reelkeep desktop shell (Electron). Loads the web build from ./app, which
// `npm run build:app` copies from ../dist. Steam: see README.md in this folder.
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const steam = require('./steam.cjs');

steam.preinit();
// laptops with two graphics cards: without this Windows gives the game the weak one
app.commandLine.appendSwitch('force_high_performance_gpu');

const SMOKE = process.env.REELKEEP_SMOKE; // path: save a screenshot after load, then quit (CI check)

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 810,
    minWidth: 960,
    minHeight: 540,
    backgroundColor: '#0e0b14',
    title: 'Reelkeep',
    show: !SMOKE,
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  // F11 toggles fullscreen like most PC games
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
  if (SMOKE) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        const img = await win.webContents.capturePage();
        fs.writeFileSync(SMOKE, img.toPNG());
        app.quit();
      }, Number(process.env.REELKEEP_SMOKE_WAIT) || 1500);
    });
  }
}

app.whenReady().then(() => { steam.init(); createWindow(); });
app.on('window-all-closed', () => app.quit());
