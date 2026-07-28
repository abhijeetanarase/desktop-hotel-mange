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

  // Open the DevTools automatically for debugging
  mainWindow.webContents.openDevTools();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers Registration
function registerIpcHandlers() {
  // DB IPC (SQLite Engine)
  ipcMain.handle('db:getMenuItems', () => offlineDb.getMenuItems());
  ipcMain.handle('db:saveMenuItems', (_, items) => offlineDb.setMenuItems(items));
  ipcMain.handle('db:getTables', () => offlineDb.getTables());
  ipcMain.handle('db:saveTables', (_, tables) => offlineDb.setTables(tables));
  ipcMain.handle('db:getOrders', () => offlineDb.getOrders());
  ipcMain.handle('db:createOrder', (_, orderData) => offlineDb.createOrder(orderData));

  // Hardware Printer IPC
  ipcMain.handle('printer:getConfig', () => printerService.getConfig());
  ipcMain.handle('printer:updateConfig', (_, config) => printerService.updateConfig(config));
  ipcMain.handle('printer:print', (_, order) => printerService.printReceipt(order));
  ipcMain.handle('printer:printKOT', (_, kot) => printerService.printKOT(kot));

  // License IPC
  ipcMain.handle('license:getStatus', () => licenseService.getLicenseStatus());
  ipcMain.handle('license:activate', (_, key) => licenseService.activateLicenseKey(key));

  // Sync IPC
  ipcMain.handle('sync:getStatus', () => syncEngine.getStatus());
  ipcMain.handle('sync:toggleOnline', (_, status) => syncEngine.setOnlineStatus(status));
  ipcMain.handle('sync:trigger', () => syncEngine.triggerSync());

  // External Portal Auth IPC - Industry Standard OAuth Browser Handoff
  ipcMain.handle('app:openLoginPortal', (_, targetUrl?: string) => {
    const loginUrl = targetUrl || 'http://localhost:3000/auth/desktop';
    return shell.openExternal(loginUrl);
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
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
