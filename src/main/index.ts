import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'path';
import { printerService } from './hardware/printer';
import { licenseService } from './licensing/license-service';
import { apiClient } from './api/api-client';

// Enable hardware acceleration for smooth 60fps UI rendering and animations.
// If you encounter visual glitches in specific VMs or older environments, you can uncomment these.
// app.commandLine.appendSwitch('disable-gpu');
// app.commandLine.appendSwitch('disable-software-rasterizer');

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

  // Forward renderer console logs to terminal
  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    console.log(`[Renderer Console] ${message}`);
  });

  // Give the API client a reference to the main window for events
  apiClient.setMainWindow(mainWindow);

  mainWindow.on('closed', () => {
    apiClient.setMainWindow(null);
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

  // ── Direct Next.js REST API Operations ────────
  handleWithLogging('db:getMenuItems', () => apiClient.getMenuItems());
  handleWithLogging('db:saveMenuItems', (items) => apiClient.saveMenuItems(items));
  handleWithLogging('db:getTables', () => apiClient.getTables());
  handleWithLogging('db:saveTables', (tables) => apiClient.saveTables(tables));
  handleWithLogging('db:bulkAddTables', (tables) => apiClient.bulkAddTables(tables));
  handleWithLogging('db:deleteTable', (id) => apiClient.deleteTable(id));
  handleWithLogging('db:bulkDeleteTables', (ids) => apiClient.bulkDeleteTables(ids));
  handleWithLogging('db:updateTable', (args) => apiClient.updateTable(args.id, args.data));
  handleWithLogging('db:updateTableStatus', (id, status) => apiClient.updateTableStatus(id, status));
  handleWithLogging('db:getOrders', () => apiClient.getOrders());
  handleWithLogging('db:createOrder', (orderData) => apiClient.createOrder(orderData));
  handleWithLogging('db:updateOrder', (id, orderData) => apiClient.updateOrder(id, orderData));
  handleWithLogging('db:settleOrder', (id, billingData) => apiClient.settleOrder(id, billingData));

  // ── Pass-through operations (unused in pure online mode) ──────────
  handleWithLogging('db:saveTablesFromCloud', (tables) => tables);
  handleWithLogging('db:saveMenuItemsFromCloud', (items) => items);
  handleWithLogging('db:createOrderFromCloud', (order) => order);
  handleWithLogging('db:saveAttendanceFromCloud', (records) => records);
  handleWithLogging('db:saveSalaryConfigFromCloud', (config) => config);
  handleWithLogging('db:addSalaryAdvanceFromCloud', (advance) => advance);

  // ── Staff, Attendance & Salary ─────────────────────────────────────────────
  handleWithLogging('db:getStaff', () => apiClient.getStaff());
  handleWithLogging('db:addStaff', (staff) => apiClient.addStaff(staff));
  handleWithLogging('db:getAttendance', (date) => apiClient.getAttendance(date));
  handleWithLogging('db:saveAttendance', (records) => apiClient.saveAttendance(records));
  handleWithLogging('db:getSalaryConfigs', () => apiClient.getSalaryConfigs());
  handleWithLogging('db:saveSalaryConfig', (config) => apiClient.saveSalaryConfig(config));
  handleWithLogging('db:getSalaryAdvances', (userId, month) => apiClient.getSalaryAdvances(userId, month));
  handleWithLogging('db:addSalaryAdvance', (advance) => apiClient.addSalaryAdvance(advance));
  handleWithLogging('db:updateSalaryAdvance', (id, advance) => apiClient.updateSalaryAdvance(id, advance));
  handleWithLogging('db:deleteSalaryAdvance', (id) => apiClient.deleteSalaryAdvance(id));

  // ── Hardware Printer ───────────────────────────────────────────────────────
  handleWithLogging('printer:getConfig', () => printerService.getConfig());
  handleWithLogging('printer:updateConfig', (config) => printerService.updateConfig(config));
  handleWithLogging('printer:print', (order) => printerService.printReceipt(order));
  handleWithLogging('printer:printKOT', (kot) => printerService.printKOT(kot));

  // ── Licensing ──────────────────────────────────────────────────────────────
  handleWithLogging('license:getStatus', () => licenseService.getLicenseStatus());
  handleWithLogging('license:activate', (key) => licenseService.activateLicenseKey(key));

  // ── Compatibility Handlers (no offline sync) ──────────────────────────────
  handleWithLogging('sync:getStatus', () => apiClient.getStatus());
  handleWithLogging('sync:toggleOnline', (status) => apiClient.setOnlineStatus(status));
  handleWithLogging('sync:trigger', () => apiClient.triggerSync());
  handleWithLogging('sync:setAuthToken', (token, email) => apiClient.setAuthToken(token, email));
  handleWithLogging('sync:pushDirect', () => true);
  handleWithLogging('sync:deleteTableDirect', (id) => apiClient.deleteTable(id));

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
  // 1. Register all IPC handlers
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
