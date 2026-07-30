import { contextBridge, ipcRenderer } from 'electron';

// ─── Logging Helpers ──────────────────────────────────────────────────────────

function logBridgeCall(channel: string, ...args: any[]) {
  const preview = args.map((a) =>
    typeof a === 'object' && a !== null
      ? JSON.stringify(a).substring(0, 80)
      : String(a)
  );
  console.log(`[Bridge] '${channel}' →`, ...preview);
}

async function invokeWithLogging(channel: string, ...args: any[]) {
  logBridgeCall(channel, ...args);
  try {
    const res = await ipcRenderer.invoke(channel, ...args);
    const preview =
      Array.isArray(res)
        ? `Array(${res.length})`
        : typeof res === 'object' && res !== null
        ? JSON.stringify(res).substring(0, 100)
        : String(res);
    console.log(`[Bridge] '${channel}' ← ${preview}`);
    return res;
  } catch (err: any) {
    console.error(`[Bridge Error] '${channel}':`, err?.message ?? err);
    throw err;
  }
}

// ─── Exposed API ──────────────────────────────────────────────────────────────

export const electronAPI = {
  // ── Offline DB — local writes (queued for sync) ──────────────────────────
  getMenuItems: () => invokeWithLogging('db:getMenuItems'),
  saveMenuItems: (items: any) => invokeWithLogging('db:saveMenuItems', items),
  getTables: () => invokeWithLogging('db:getTables'),
  saveTables: (tables: any) => invokeWithLogging('db:saveTables', tables),
  getOrders: () => invokeWithLogging('db:getOrders'),
  createOrder: (order: any) => invokeWithLogging('db:createOrder', order),

  // ── Cloud pull writes (NOT queued — prevents outbox loop) ─────────────────
  saveTablesFromCloud: (tables: any) => invokeWithLogging('db:saveTablesFromCloud', tables),
  saveMenuItemsFromCloud: (items: any) => invokeWithLogging('db:saveMenuItemsFromCloud', items),

  // ── Attendance & Salary ───────────────────────────────────────────────────
  getAttendance: (date?: string) => invokeWithLogging('db:getAttendance', date),
  saveAttendance: (records: any[]) => invokeWithLogging('db:saveAttendance', records),
  getSalaryConfigs: () => invokeWithLogging('db:getSalaryConfigs'),
  saveSalaryConfig: (config: any) => invokeWithLogging('db:saveSalaryConfig', config),
  getSalaryAdvances: (userId?: string, month?: string) =>
    invokeWithLogging('db:getSalaryAdvances', userId, month),
  addSalaryAdvance: (advance: any) => invokeWithLogging('db:addSalaryAdvance', advance),

  // ── Printer ───────────────────────────────────────────────────────────────
  getPrinterConfig: () => invokeWithLogging('printer:getConfig'),
  updatePrinterConfig: (config: any) => invokeWithLogging('printer:updateConfig', config),
  printReceipt: (order: any) => invokeWithLogging('printer:print', order),
  printKOT: (kot: any) => invokeWithLogging('printer:printKOT', kot),

  // ── Licensing ─────────────────────────────────────────────────────────────
  getLicenseStatus: () => invokeWithLogging('license:getStatus'),
  activateLicense: (key: string) => invokeWithLogging('license:activate', key),

  // ── Sync ──────────────────────────────────────────────────────────────────
  getSyncStatus: () => invokeWithLogging('sync:getStatus'),
  toggleOnlineStatus: (status: boolean) => invokeWithLogging('sync:toggleOnline', status),
  triggerManualSync: () => invokeWithLogging('sync:trigger'),
  setSyncAuthToken: (token: string, email?: string) =>
    invokeWithLogging('sync:setAuthToken', token, email),

  // ── Main-process → Renderer push events ───────────────────────────────────
  /**
   * Listen for background sync completions pushed from the main process.
   * Returns an unsubscribe function — call it in useEffect cleanup.
   */
  onSyncDataUpdated: (
    callback: (data: { tables: any[]; menuItems: any[]; syncedAt: string }) => void
  ): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('sync:data-updated', handler);
    return () => ipcRenderer.removeListener('sync:data-updated', handler);
  },

  // ── External Auth ─────────────────────────────────────────────────────────
  openLoginPortal: (url?: string) => invokeWithLogging('app:openLoginPortal', url),
};

// ─── Context Bridge ───────────────────────────────────────────────────────────

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electronAPI', electronAPI);
  } catch (error) {
    console.error('[Preload] contextBridge.exposeInMainWorld failed:', error);
  }
} else {
  // @ts-ignore — fallback when contextIsolation is disabled
  window.electronAPI = electronAPI;
}
