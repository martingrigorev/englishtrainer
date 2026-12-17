import { app, BrowserWindow, dialog, Menu, session, shell } from 'electron';
import type { MenuItemConstructorOptions } from 'electron';
import { execFileSync } from 'child_process';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

declare const __BAKED_GEMINI_KEY_HEX__: string;

interface EmbeddedServerHandle {
  port: number;
  close: () => Promise<void>;
}

const KEY_MASK = [0x4b, 0x19, 0x73, 0x5a, 0x2f, 0x6c, 0x3d, 0x41];

let mainWindow: BrowserWindow | null = null;
let serverHandle: EmbeddedServerHandle | null = null;
let isQuitting = false;

function decodeBakedKey(hex: string): string {
  if (!hex || hex.length % 2 !== 0) return '';
  try {
    const out = Buffer.alloc(hex.length / 2);
    for (let i = 0; i < out.length; i++) {
      const byteVal = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
      if (Number.isNaN(byteVal)) return '';
      out[i] = byteVal ^ KEY_MASK[i % KEY_MASK.length];
    }
    return out.toString('utf8');
  } catch {
    return '';
  }
}

function getPortableExeDir(): string {
  return process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
}

function applyWindowsSystemProxyIfNeeded() {
  if (
    process.platform !== 'win32' ||
    process.env.GEMINI_PROXY_URL ||
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy
  ) {
    return;
  }

  try {
    const regKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings';
    const enableOut = execFileSync('reg', ['query', regKey, '/v', 'ProxyEnable'], {
      encoding: 'utf8',
      timeout: 1500,
    });
    if (!/ProxyEnable\s+REG_DWORD\s+0x1\b/i.test(enableOut)) {
      return;
    }

    const serverOut = execFileSync('reg', ['query', regKey, '/v', 'ProxyServer'], {
      encoding: 'utf8',
      timeout: 1500,
    });
    const match = serverOut.match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/i);
    const rawProxy = match?.[1]?.trim();
    if (!rawProxy) return;

    let selected = rawProxy;
    if (rawProxy.includes('=')) {
      const pairs = rawProxy.split(';').map((p) => p.trim());
      const httpsPair = pairs.find((p) => /^https=/i.test(p));
      const httpPair = pairs.find((p) => /^http=/i.test(p));
      selected = (httpsPair || httpPair || '').replace(/^https?=/i, '').trim();
    }
    if (!selected) return;

    const normalized = /^https?:\/\//i.test(selected) ? selected : `http://${selected}`;
    process.env.HTTPS_PROXY = normalized;
    process.env.HTTP_PROXY = normalized;
  } catch {
    // Ignore Windows registry proxy lookup errors
  }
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

  if (!process.env.GEMINI_API_KEY?.trim()) {
    const bakedHex =
      typeof __BAKED_GEMINI_KEY_HEX__ === 'string' ? __BAKED_GEMINI_KEY_HEX__ : '';
    const decoded = decodeBakedKey(bakedHex);
    if (decoded) {
      process.env.GEMINI_API_KEY = decoded;
    }
  }

  applyWindowsSystemProxyIfNeeded();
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
  const template: MenuItemConstructorOptions[] = [
    {
      label: 'Файл',
      submenu: [
        {
          label: 'Перезагрузить',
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

async function startLocalEngine(): Promise<EmbeddedServerHandle> {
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
    throw new Error('Не найден внутренний модуль dist-electron/server.mjs');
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
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0) {
    return;
  }

  await dialog.showMessageBox(win, {
    type: 'warning',
    title: 'Требуется GEMINI_API_KEY',
    message: 'В сборке не найден GEMINI_API_KEY',
    detail:
      'Добавьте секрет GEMINI_API_KEY в GitHub Actions (Settings -> Secrets -> Actions) и пересоберите приложение, либо задайте переменную окружения GEMINI_API_KEY в системе.',
    buttons: ['ОК'],
  });
}

async function createMainWindow() {
  loadDesktopEnvironment();
  setupPermissions();
  buildDesktopMenu();

  serverHandle = await startLocalEngine();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 360,
    minHeight: 620,
    title: 'English Trainer',
    backgroundColor: '#151619',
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
