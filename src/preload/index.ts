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
  bulkAddTables: (tables: any[]) => invokeWithLogging('db:bulkAddTables', tables),
  deleteTable: (id: string) => invokeWithLogging('db:deleteTable', id),
  bulkDeleteTables: (ids: string[]) => invokeWithLogging('db:bulkDeleteTables', ids),
  updateTable: (args: { id: string; data: any }) => invokeWithLogging('db:updateTable', args),
  updateTableStatus: (id: string, status: string) => invokeWithLogging('db:updateTableStatus', id, status),
  getOrders: () => invokeWithLogging('db:getOrders'),
  createOrder: (order: any) => invokeWithLogging('db:createOrder', order),
  updateOrder: (id: string, order: any) => invokeWithLogging('db:updateOrder', id, order),
  settleOrder: (id: string, billingData: any) => invokeWithLogging('db:settleOrder', id, billingData),

  // ── Cloud pull writes (NOT queued — prevents outbox loop) ─────────────────
  saveTablesFromCloud: (tables: any) => invokeWithLogging('db:saveTablesFromCloud', tables),
  saveMenuItemsFromCloud: (items: any) => invokeWithLogging('db:saveMenuItemsFromCloud', items),
  createOrderFromCloud: (order: any) => invokeWithLogging('db:createOrderFromCloud', order),
  saveAttendanceFromCloud: (records: any[]) => invokeWithLogging('db:saveAttendanceFromCloud', records),
  saveSalaryConfigFromCloud: (config: any) => invokeWithLogging('db:saveSalaryConfigFromCloud', config),
  addSalaryAdvanceFromCloud: (advance: any) => invokeWithLogging('db:addSalaryAdvanceFromCloud', advance),

  // ── Staff, Attendance & Salary ───────────────────────────────────────────
  getStaff: () => invokeWithLogging('db:getStaff'),
  addStaff: (staff: any) => invokeWithLogging('db:addStaff', staff),
  getAttendance: (filter?: any) => invokeWithLogging('db:getAttendance', filter),
  saveAttendance: (records: any[]) => invokeWithLogging('db:saveAttendance', records),
  getSalaryConfigs: () => invokeWithLogging('db:getSalaryConfigs'),
  saveSalaryConfig: (config: any) => invokeWithLogging('db:saveSalaryConfig', config),
  getSalaryAdvances: (userId?: string, month?: string) =>
    invokeWithLogging('db:getSalaryAdvances', userId, month),
  addSalaryAdvance: (advance: any) => invokeWithLogging('db:addSalaryAdvance', advance),
  updateSalaryAdvance: (id: string, advance: any) => invokeWithLogging('db:updateSalaryAdvance', id, advance),
  deleteSalaryAdvance: (id: string) => invokeWithLogging('db:deleteSalaryAdvance', id),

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
  pushDirect: (payload: any) => invokeWithLogging('sync:pushDirect', payload),
  deleteTableDirect: (id: string) => invokeWithLogging('sync:deleteTableDirect', id),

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

  onSubscriptionExpired: (callback: () => void): (() => void) => {
    const handler = () => callback();
    ipcRenderer.on('auth:subscription-expired', handler);
    return () => ipcRenderer.removeListener('auth:subscription-expired', handler);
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
