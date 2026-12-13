import { app, BrowserWindow, dialog, Menu, session, shell } from 'electron';
import type { MenuItemConstructorOptions } from 'electron';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

interface EmbeddedServerHandle {
  port: number;
  close: () => Promise<void>;
}

let mainWindow: BrowserWindow | null = null;
let serverHandle: EmbeddedServerHandle | null = null;
let isQuitting = false;

function getPortableExeDir(): string {
  // Portable builds via electron-builder set PORTABLE_EXECUTABLE_DIR
  return process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
}

function loadDesktopEnvironment() {
  const userDataDir = app.getPath('userData');
  const candidates: string[] = [];

  if (app.isPackaged) {
    candidates.push(path.join(getPortableExeDir(), '.env'));
    candidates.push(path.join(path.dirname(process.execPath), '.env'));
  }
  candidates.push(path.join(userDataDir, '.env'));
  candidates.push(path.join(process.cwd(), '.env'));

  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
    }
  }

  // Create a template .env.example in userData on first run if no .env is present
  if (app.isPackaged) {
    const userEnvExample = path.join(userDataDir, '.env.example');
    try {
      if (!fs.existsSync(userEnvExample)) {
        fs.writeFileSync(userEnvExample, 'GEMINI_API_KEY=\n', 'utf8');
      }
    } catch {
      // Ignore write failures
    }
  }
}

async function applyWindowsSystemProxyIfNeeded() {
  const hasExplicitProxy = Boolean(
    process.env.GEMINI_PROXY_URL ||
      process.env.HTTPS_PROXY ||
      process.env.https_proxy ||
      process.env.HTTP_PROXY ||
      process.env.http_proxy
  );
  if (hasExplicitProxy) return;

  try {
    const proxySpec = await session.defaultSession.resolveProxy(
      'https://generativelanguage.googleapis.com'
    );
    // Format from Chromium/Electron: e.g. "PROXY 127.0.0.1:7890; DIRECT" or "HTTPS proxy:443"
    const directives = proxySpec
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const dir of directives) {
      const proxyMatch = /^PROXY\s+([^\s;]+)$/i.exec(dir);
      if (proxyMatch) {
        process.env.GEMINI_PROXY_URL = `http://${proxyMatch[1]}`;
        return;
      }
      const httpsMatch = /^HTTPS\s+([^\s;]+)$/i.exec(dir);
      if (httpsMatch) {
        process.env.GEMINI_PROXY_URL = `https://${httpsMatch[1]}`;
        return;
      }
    }
  } catch {
    // Ignore proxy resolution errors and connect directly (e.g. TUN VPN)
  }
}

function resolveAppIconPath(): string | undefined {
  const appPath = app.getAppPath();
  const candidates = [
    path.join(appPath, 'build', 'icon.ico'),
    path.join(appPath, 'build', 'icon.png'),
    path.join(appPath, 'dist', 'pwa-512x512.png'),
    path.join(process.cwd(), 'build', 'icon.ico'),
    path.join(process.cwd(), 'public', 'pwa-512x512.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function buildDesktopMenu() {
  const configDir = app.isPackaged ? getPortableExeDir() : process.cwd();
  const userDataDir = app.getPath('userData');

  const template: MenuItemConstructorOptions[] = [
    {
      label: 'Файл',
      submenu: [
        {
          label: 'Открыть папку с .env (рядом с программой)',
          click: () => void shell.openPath(configDir),
        },
        {
          label: 'Открыть папку настроек пользователя',
          click: () => void shell.openPath(userDataDir),
        },
        { type: 'separator' },
        {
          label: 'Перезагрузить окно',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow?.reload(),
        },
        {
          label: 'Выход',
          accelerator: 'Alt+F4',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'Правка',
      submenu: [
        { role: 'copy', label: 'Копировать' },
        { role: 'paste', label: 'Вставить' },
        { role: 'selectAll', label: 'Выделить всё' },
      ],
    },
    {
      label: 'Вид',
      submenu: [
        { role: 'resetZoom', label: 'Сбросить масштаб' },
        { role: 'zoomIn', label: 'Увеличить' },
        { role: 'zoomOut', label: 'Уменьшить' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Полный экран' },
        { role: 'toggleDevTools', label: 'Инструменты разработчика' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function startEmbeddedBackend(): Promise<EmbeddedServerHandle> {
  process.env.EMBEDDED_SERVER = '1';
  process.env.NODE_ENV = 'production';

  const appPath = app.getAppPath();
  const serverModuleCandidates = [
    path.join(appPath, 'dist-electron', 'server.mjs'),
    path.join(__dirname, 'server.mjs'),
    path.join(process.cwd(), 'dist-electron', 'server.mjs'),
  ];
  const serverPath = serverModuleCandidates.find((p) => fs.existsSync(p));
  if (!serverPath) {
    throw new Error('Не найден собранный файл сервера dist-electron/server.mjs');
  }

  const distDir = path.join(appPath, 'dist');
  const serverModule = (await import(pathToFileURL(serverPath).href)) as {
    startServer: (opts: {
      port: number;
      host: string;
      distDir: string;
      prod: boolean;
      handleSignals: boolean;
    }) => Promise<EmbeddedServerHandle>;
  };

  return serverModule.startServer({
    port: 0,
    host: '127.0.0.1',
    distDir,
    prod: true,
    handleSignals: false,
  });
}

function setupPermissions() {
  const allowedPermissions = new Set([
    'media',
    'audioCapture',
    'microphone',
    'clipboard-read',
  ]);

  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return allowedPermissions.has(permission);
  });

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowedPermissions.has(permission));
  });
}

async function notifyIfApiKeyMissing(win: BrowserWindow) {
  const hasKey =
    (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0) ||
    (process.env.GOOGLE_API_KEY && process.env.GOOGLE_API_KEY.trim().length > 0);
  if (hasKey) {
    return;
  }

  const exeDir = app.isPackaged ? getPortableExeDir() : process.cwd();
  const userDataDir = app.getPath('userData');
  const { response } = await dialog.showMessageBox(win, {
    type: 'info',
    title: 'Требуется GEMINI_API_KEY',
    message: 'Не найден ключ GEMINI_API_KEY',
    detail:
      `Создайте файл .env со строкой:\nGEMINI_API_KEY=ваш_ключ\n\n` +
      `Поместите файл .env рядом с .exe (${exeDir}) или в папку пользователя (${userDataDir}), затем перезапустите приложение.`,
    buttons: ['Открыть папку для .env', 'Закрыть'],
    defaultId: 0,
    cancelId: 1,
  });

  if (response === 0) {
    void shell.openPath(app.isPackaged ? userDataDir : exeDir);
  }
}

async function createMainWindow() {
  loadDesktopEnvironment();
  setupPermissions();
  await applyWindowsSystemProxyIfNeeded();
  buildDesktopMenu();

  serverHandle = await startEmbeddedBackend();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 360,
    minHeight: 620,
    title: 'English Trainer',
    backgroundColor: '#0a0a0c',
    icon: resolveAppIconPath(),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${serverHandle.port}`);
  void notifyIfApiKeyMissing(mainWindow);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createMainWindow().catch((err) => {
      console.error('Desktop startup error:', err);
      dialog.showErrorBox(
        'Ошибка запуска English Trainer',
        err instanceof Error ? err.message : String(err)
      );
      app.quit();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', (event) => {
    if (isQuitting || !serverHandle) return;
    event.preventDefault();
    isQuitting = true;
    void serverHandle.close().finally(() => {
      serverHandle = null;
      app.quit();
    });
  });
}
