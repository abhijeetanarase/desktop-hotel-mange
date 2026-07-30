import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'path';
import { offlineDb } from './db/database';
import { printerService } from './hardware/printer';
import { licenseService } from './licensing/license-service';
import { syncEngine } from './sync/sync-engine';

app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-software-rasterizer');

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'Hotel Billing Studio Desktop',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#1e1e1e',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  // DevTools for debugging — remove in production build
  mainWindow.webContents.openDevTools();

  // Give the sync engine a reference so it can push events to the renderer
  syncEngine.setMainWindow(mainWindow);

  mainWindow.on('closed', () => {
    syncEngine.setMainWindow(null);
    mainWindow = null;
  });
}

// ─── IPC Helper ───────────────────────────────────────────────────────────────

function handleWithLogging(channel: string, handler: (...args: any[]) => any) {
  ipcMain.handle(channel, async (_, ...args) => {
    console.log(`[IPC Main] '${channel}' invoked`, args.length ? JSON.stringify(args).substring(0, 100) : '');
    try {
      const result = await handler(...args);
      const preview = Array.isArray(result)
        ? `Array(${result.length})`
        : typeof result === 'object' && result !== null
        ? JSON.stringify(result).substring(0, 120)
        : String(result);
      console.log(`[IPC Main] '${channel}' → ${preview}`);
      return result;
    } catch (err: any) {
      console.error(`[IPC Main Error] '${channel}':`, err?.message || err);
      throw err;
    }
  });
}

// ─── IPC Registration ─────────────────────────────────────────────────────────

function registerIpcHandlers() {
  console.log('[IPC Main] Registering IPC handlers...');

  // ── Offline DB — Local-write operations (queued for cloud sync) ────────────
  handleWithLogging('db:getMenuItems', () => offlineDb.getMenuItems());
  handleWithLogging('db:saveMenuItems', (items) => offlineDb.setMenuItems(items));
  handleWithLogging('db:getTables', () => offlineDb.getTables());
  handleWithLogging('db:saveTables', (tables) => offlineDb.setTables(tables));
  handleWithLogging('db:getOrders', () => offlineDb.getOrders());
  handleWithLogging('db:createOrder', (orderData) => offlineDb.createOrder(orderData));

  // ── Offline DB — Cloud-pull operations (NOT queued, prevent loop) ──────────
  handleWithLogging('db:saveTablesFromCloud', (tables) => offlineDb.setTablesFromCloud(tables));
  handleWithLogging('db:saveMenuItemsFromCloud', (items) => offlineDb.setMenuItemsFromCloud(items));

  // ── Attendance & Salary ────────────────────────────────────────────────────
  handleWithLogging('db:getAttendance', (date) => offlineDb.getAttendance(date));
  handleWithLogging('db:saveAttendance', (records) => offlineDb.saveAttendance(records));
  handleWithLogging('db:getSalaryConfigs', () => offlineDb.getSalaryConfigs());
  handleWithLogging('db:saveSalaryConfig', (config) => offlineDb.saveSalaryConfig(config));
  handleWithLogging('db:getSalaryAdvances', (userId, month) => offlineDb.getSalaryAdvances(userId, month));
  handleWithLogging('db:addSalaryAdvance', (advance) => offlineDb.addSalaryAdvance(advance));

  // ── Hardware Printer ───────────────────────────────────────────────────────
  handleWithLogging('printer:getConfig', () => printerService.getConfig());
  handleWithLogging('printer:updateConfig', (config) => printerService.updateConfig(config));
  handleWithLogging('printer:print', (order) => printerService.printReceipt(order));
  handleWithLogging('printer:printKOT', (kot) => printerService.printKOT(kot));

  // ── Licensing ──────────────────────────────────────────────────────────────
  handleWithLogging('license:getStatus', () => licenseService.getLicenseStatus());
  handleWithLogging('license:activate', (key) => licenseService.activateLicenseKey(key));

  // ── Sync ───────────────────────────────────────────────────────────────────
  handleWithLogging('sync:getStatus', () => syncEngine.getStatus());
  handleWithLogging('sync:toggleOnline', (status) => syncEngine.setOnlineStatus(status));
  handleWithLogging('sync:trigger', () => syncEngine.triggerSync());
  handleWithLogging('sync:setAuthToken', (token, email) => syncEngine.setAuthToken(token, email));

  // ── External Portal Auth ───────────────────────────────────────────────────
  handleWithLogging('app:openLoginPortal', (targetUrl?: string) => {
    const loginUrl = targetUrl || 'http://localhost:3000/auth/desktop';
    console.log(`[IPC Main] Opening external login portal: ${loginUrl}`);
    return shell.openExternal(loginUrl);
  });

  console.log('[IPC Main] All IPC handlers registered.');
}

// ─── App Lifecycle ────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  // 1. Initialize the persistent offline DB (reads from disk)
  const userDataPath = app.getPath('userData');
  offlineDb.init(userDataPath);

  // 2. Register all IPC handlers
  registerIpcHandlers();

  // 3. Create the window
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
