const { app, BrowserWindow } = require('electron');
const path = require('path');

// Require the backend server to start it
require('./backend/server.js');

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 750,
    title: 'DropZone',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  // Load the Express server frontend which runs on port 4000
  win.loadURL('http://localhost:4000');
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
