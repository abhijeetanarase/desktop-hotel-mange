import { contextBridge, ipcRenderer } from 'electron';

export const electronAPI = {
  // DB APIs (SQLite Offline Storage)
  getMenuItems: () => ipcRenderer.invoke('db:getMenuItems'),
  saveMenuItems: (items: any) => ipcRenderer.invoke('db:saveMenuItems', items),
  getTables: () => ipcRenderer.invoke('db:getTables'),
  saveTables: (tables: any) => ipcRenderer.invoke('db:saveTables', tables),
  getOrders: () => ipcRenderer.invoke('db:getOrders'),
  createOrder: (order: any) => ipcRenderer.invoke('db:createOrder', order),

  // Printer APIs
  getPrinterConfig: () => ipcRenderer.invoke('printer:getConfig'),
  updatePrinterConfig: (config: any) => ipcRenderer.invoke('printer:updateConfig', config),
  printReceipt: (order: any) => ipcRenderer.invoke('printer:print', order),
  printKOT: (kot: any) => ipcRenderer.invoke('printer:printKOT', kot),

  // Licensing APIs
  getLicenseStatus: () => ipcRenderer.invoke('license:getStatus'),
  activateLicense: (key: string) => ipcRenderer.invoke('license:activate', key),

  // Sync APIs
  getSyncStatus: () => ipcRenderer.invoke('sync:getStatus'),
  toggleOnlineStatus: (status: boolean) => ipcRenderer.invoke('sync:toggleOnline', status),
  triggerManualSync: () => ipcRenderer.invoke('sync:trigger'),

  // App & External Auth Link API
  openLoginPortal: (url?: string) => ipcRenderer.invoke('app:openLoginPortal', url),
};

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electronAPI', electronAPI);
  } catch (error) {
    console.error(error);
  }
} else {
  // @ts-ignore (define in window if contextIsolation is disabled)
  window.electronAPI = electronAPI;
}
