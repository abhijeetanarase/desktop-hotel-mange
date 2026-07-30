export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  isVegetarian: boolean;
  code: string;
  // Additional fields from cloud sync
  sku?: string;
  description?: string;
  taxRate?: number;
  isAvailable?: boolean;
}

export interface TableArea {
  id: string;
  name: string;
  area: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved';
}

export interface OrderItem {
  id: string;
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  paymentMethod: 'cash' | 'card' | 'upi';
  status: 'completed' | 'held' | 'cancelled';
  createdAt: string;
  synced: boolean;
}

export interface PrinterConfig {
  connectionType: 'wifi' | 'usb' | 'bluetooth';
  wifiIp?: string;
  wifiPort?: number;
  usbDeviceId?: string;
  bluetoothMac?: string;
  printerName: string;
  paperWidth: '80mm' | '58mm';
  autoCut: boolean;
  openCashDrawer: boolean;
}

export interface LicenseStatus {
  isActivated: boolean;
  licenseKey: string;
  licenseType: 'ENTERPRISE_PRO' | 'LIFETIME' | 'TRIAL';
  machineId: string;
  expiresAt: string;
  daysRemaining: number;
  tenantName: string;
  offlineGracePeriodDays: number;
  statusText: string;
}

export interface SyncStatus {
  isOnline: boolean;
  pendingQueueCount: number;
  lastSyncedAt: string;
  mongoDbConnectionStatus: 'connected' | 'offline' | 'syncing';
  serverUrl: string;
}

export interface ElectronAPI {
  getMenuItems: () => Promise<MenuItem[]>;
  saveMenuItems: (items: MenuItem[]) => Promise<MenuItem[]>;
  /** Cloud pull write — does NOT queue to outbox (prevents sync loop) */
  saveMenuItemsFromCloud: (items: MenuItem[]) => Promise<MenuItem[]>;
  getTables: () => Promise<TableArea[]>;
  saveTables: (tables: TableArea[]) => Promise<TableArea[]>;
  /** Cloud pull write — does NOT queue to outbox (prevents sync loop) */
  saveTablesFromCloud: (tables: TableArea[]) => Promise<TableArea[]>;
  getOrders: () => Promise<Order[]>;
  createOrder: (order: Omit<Order, 'id' | 'createdAt' | 'synced'>) => Promise<Order>;

  getAttendance: (date?: string) => Promise<any[]>;
  saveAttendance: (records: any[]) => Promise<any[]>;
  getSalaryConfigs: () => Promise<any[]>;
  saveSalaryConfig: (config: any) => Promise<any>;
  getSalaryAdvances: (userId?: string, month?: string) => Promise<any[]>;
  addSalaryAdvance: (advance: any) => Promise<any>;

  getPrinterConfig: () => Promise<PrinterConfig>;
  updatePrinterConfig: (config: Partial<PrinterConfig>) => Promise<PrinterConfig>;
  printReceipt: (order: Order) => Promise<{ success: boolean; message: string }>;
  printKOT: (kot: { id: string; tableNumber?: string; customerName?: string; items: OrderItem[]; notes?: string; createdAt: string }) => Promise<{ success: boolean; message: string }>;

  getLicenseStatus: () => Promise<LicenseStatus>;
  activateLicense: (key: string) => Promise<{ success: boolean; message: string; license?: LicenseStatus }>;

  getSyncStatus: () => Promise<SyncStatus>;
  toggleOnlineStatus: (status: boolean) => Promise<SyncStatus>;
  triggerManualSync: () => Promise<{ success: boolean; syncedCount: number; message: string }>;
  setSyncAuthToken: (token: string, email?: string) => Promise<void>;

  /** Register listener for background sync data-updated events from main process */
  onSyncDataUpdated: (
    callback: (data: { tables: TableArea[]; menuItems: MenuItem[]; syncedAt: string }) => void
  ) => () => void;

  openLoginPortal: (url?: string) => Promise<{ success: boolean; user?: any }>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
