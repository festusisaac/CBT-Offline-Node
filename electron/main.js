const { app, BrowserWindow, dialog, shell } = require('electron');
const { fork } = require('child_process');
const http = require('http');
const path = require('path');
const fs = require('fs');

const SERVER_URL = 'http://localhost:4000';
const ADMIN_URL = `${SERVER_URL}/admin/login`;
const APP_ICON_PATH = app.isPackaged
  ? path.join(process.resourcesPath, 'app.asar', 'electron', 'assets', 'icon.ico')
  : path.join(__dirname, 'assets', 'icon.ico');

let backendProcess = null;
let isQuitting = false;

const waitForServer = (url, timeoutMs = 30000) =>
  new Promise((resolve, reject) => {
    const startedAt = Date.now();

    const tryPing = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });

      req.on('error', () => {
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error(`Server did not start within ${timeoutMs}ms`));
          return;
        }
        setTimeout(tryPing, 500);
      });

      req.setTimeout(3000, () => {
        req.destroy();
      });
    };

    tryPing();
  });

const startBackend = async () => {
  const resourcesRoot = app.isPackaged ? process.resourcesPath : path.join(__dirname, '..');
  const backendEntry = path.join(resourcesRoot, 'backend', 'dist', 'index.js');
  const frontendIndex = path.join(resourcesRoot, 'frontend', 'dist', 'index.html');
  const backendCwd = path.join(resourcesRoot, 'backend');
  const cbtDataDir = path.join(app.getPath('userData'), 'cbt-data');

  if (!fs.existsSync(backendEntry)) {
    throw new Error(
      'Backend build not found. Run "npm run build" from project root before launching desktop app.'
    );
  }
  if (!fs.existsSync(frontendIndex)) {
    throw new Error(
      'Frontend build not found. Run "npm run build --prefix frontend" from project root before launching desktop app.'
    );
  }

  backendProcess = fork(backendEntry, {
    cwd: backendCwd,
    env: {
      ...process.env,
      CBT_DATA_DIR: cbtDataDir,
    },
    silent: true,
  });

  backendProcess.on('exit', (code) => {
    if (!isQuitting && code !== 0) {
      dialog.showErrorBox(
        'CBT Backend Stopped',
        `The backend process stopped unexpectedly (code ${code ?? 'unknown'}).`
      );
    }
  });

  await waitForServer(SERVER_URL, 30000);
};

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'PHJC CBT System',
    minWidth: 1000,
    minHeight: 700,
    icon: APP_ICON_PATH,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadURL(ADMIN_URL);

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
};

app.whenReady().then(async () => {
  try {
    await startBackend();
    createWindow();
  } catch (error) {
    dialog.showErrorBox('Unable To Start CBT Desktop', String(error?.message || error));
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  if (backendProcess && !backendProcess.killed) {
    backendProcess.kill();
  }
});

app.on('window-all-closed', () => {
  app.quit();
});
