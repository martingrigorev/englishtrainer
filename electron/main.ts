import {
  app,
  BrowserWindow,
  dialog,
  Menu,
  nativeImage,
  session,
  shell,
  systemPreferences,
} from 'electron';
import type { MenuItemConstructorOptions, NativeImage } from 'electron';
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

if (process.platform === 'win32') {
  app.setAppUserModelId('com.englishtrainer.desktop');
  // Prevent Windows AudioService child process & sandbox lockdown from hiding WASAPI microphones
  app.commandLine.appendSwitch('disable-features', 'AudioServiceOutOfProcess,AudioServiceSandbox');
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
}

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

function resolveAppIcon(): NativeImage | undefined {
  const appPath = app.getAppPath();
  const candidates = [
    path.join(process.resourcesPath, 'build', 'icon.png'),
    path.join(process.resourcesPath, 'build', 'icon.ico'),
    path.join(process.cwd(), 'electron', 'icons', 'icon.png'),
    path.join(process.cwd(), 'electron', 'icons', 'icon.ico'),
    path.join(process.cwd(), 'build', 'icon.png'),
    path.join(process.cwd(), 'build', 'icon.ico'),
    path.join(process.cwd(), 'public', 'pwa-512x512.png'),
    path.join(appPath, 'dist', 'pwa-512x512.png'),
  ];
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    try {
      const img = nativeImage.createFromPath(candidate);
      if (!img.isEmpty()) {
        return img;
      }
    } catch {
      // try next candidate
    }
  }
  return undefined;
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

function getMicPermissionFile(): string {
  return path.join(app.getPath('userData'), 'mic-permission.json');
}

function hasSavedMicPermission(): boolean {
  try {
    const raw = fs.readFileSync(getMicPermissionFile(), 'utf8');
    const parsed = JSON.parse(raw) as { granted?: boolean };
    return parsed.granted === true;
  } catch {
    return false;
  }
}

function saveMicPermissionGranted() {
  try {
    fs.writeFileSync(getMicPermissionFile(), JSON.stringify({ granted: true }), 'utf8');
  } catch {
    // ignore permission persistence error
  }
}

async function checkWindowsMicrophonePrivacy(): Promise<boolean> {
  if (process.platform !== 'win32') return true;
  try {
    const status = systemPreferences.getMediaAccessStatus('microphone');
    if (status !== 'denied') return true;

    const targetWin = mainWindow;
    const result = targetWin
      ? await dialog.showMessageBox(targetWin, {
          type: 'warning',
          title: 'Микрофон заблокирован в Windows',
          message: 'Windows запрещает доступ к микрофону для классических приложений',
          detail:
            'Включите «Разрешить классическим приложениям доступ к микрофону» в параметрах конфиденциальности Windows.',
          buttons: ['Открыть параметры Windows', 'Отмена'],
          defaultId: 0,
          cancelId: 1,
        })
      : await dialog.showMessageBox({
          type: 'warning',
          title: 'Микрофон заблокирован в Windows',
          message: 'Windows запрещает доступ к микрофону для классических приложений',
          detail:
            'Включите «Разрешить классическим приложениям доступ к микрофону» в параметрах конфиденциальности Windows.',
          buttons: ['Открыть параметры Windows', 'Отмена'],
          defaultId: 0,
          cancelId: 1,
        });

    if (result.response === 0) {
      void shell.openExternal('ms-settings:privacy-microphone');
    }
    return false;
  } catch {
    return true;
  }
}

let pendingMicPrompt: Promise<boolean> | null = null;

function requestDesktopMicAccess(): Promise<boolean> {
  if (pendingMicPrompt) return pendingMicPrompt;

  pendingMicPrompt = (async () => {
    const osAllowed = await checkWindowsMicrophonePrivacy();
    if (!osAllowed) return false;

    if (hasSavedMicPermission()) {
      return true;
    }

    const opts = {
      type: 'question' as const,
      title: 'Доступ к микрофону',
      message: 'Разрешить English Trainer доступ к микрофону?',
      detail: 'Микрофон используется только во время голосовой тренировки с преподавателем.',
      buttons: ['Разрешить', 'Запретить'],
      defaultId: 0,
      cancelId: 1,
    };

    const result = mainWindow
      ? await dialog.showMessageBox(mainWindow, opts)
      : await dialog.showMessageBox(opts);

    if (result.response === 0) {
      saveMicPermissionGranted();
      return true;
    }
    return false;
  })().finally(() => {
    pendingMicPrompt = null;
  });

  return pendingMicPrompt;
}

function setupPermissions() {
  const allowedPermissions = new Set([
    'media',
    'audioCapture',
    'microphone',
    'speaker-selection',
    'clipboard-read',
  ]);

  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return allowedPermissions.has(permission);
  });

  session.defaultSession.setDevicePermissionHandler(() => true);

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (!allowedPermissions.has(permission)) {
      callback(false);
      return;
    }
    if (permission === 'clipboard-read' || permission === 'speaker-selection') {
      callback(true);
      return;
    }
    void requestDesktopMicAccess()
      .then((allowed) => callback(allowed))
      .catch(() => callback(true));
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
  const appIcon = resolveAppIcon();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 360,
    minHeight: 620,
    title: 'English Trainer',
    backgroundColor: '#151619',
    icon: appIcon,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (appIcon) {
    mainWindow.setIcon(appIcon);
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${serverHandle.port}`);
  await notifyIfApiKeyMissing(mainWindow);
  void requestDesktopMicAccess();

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
