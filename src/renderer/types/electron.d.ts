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
  status: 'available' | 'occupied' | 'reserved' | 'dirty';
}

export interface OrderItem {
  id: string;
  productId: string;
  name: string;
  quantity: number;
  price: number;
  /** True when this item has already been sent to the kitchen via a KOT. Read-only in cart. */
  sentToKitchen?: boolean;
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
  status: 'pending' | 'completed' | 'held' | 'cancelled' | 'open';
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
  bulkAddTables: (tables: TableArea[]) => Promise<TableArea[]>;
  deleteTable: (id: string) => Promise<boolean>;
  bulkDeleteTables: (ids: string[]) => Promise<boolean>;
  updateTable: (args: { id: string; data: any }) => Promise<any>;
  /** Directly update only a table's status field, persisted to local DB */
  updateTableStatus: (id: string, status: string) => Promise<TableArea>;
  /** Cloud pull write — does NOT queue to outbox (prevents sync loop) */
  saveTablesFromCloud: (tables: TableArea[]) => Promise<TableArea[]>;
  createOrderFromCloud: (order: Order) => Promise<Order>;
  saveAttendanceFromCloud: (records: any[]) => Promise<any[]>;
  saveSalaryConfigFromCloud: (config: any) => Promise<any>;
  addSalaryAdvanceFromCloud: (advance: any) => Promise<any>;
  getOrders: () => Promise<Order[]>;
  createOrder: (order: Omit<Order, 'id' | 'createdAt' | 'synced'>) => Promise<Order>;
  updateOrder: (id: string, order: Partial<Order>) => Promise<Order>;
  settleOrder: (id: string, billingData: { paymentMethod: string; discount: number }) => Promise<any>;

  getStaff: () => Promise<any[]>;
  addStaff?: (staff: { name: string; role: string; email?: string; password?: string }) => Promise<any>;
  getAttendance: (filter?: any) => Promise<any[]>;
  saveAttendance: (records: any[]) => Promise<any[]>;
  getSalaryConfigs: () => Promise<any[]>;
  saveSalaryConfig: (config: any) => Promise<any>;
  getSalaryAdvances: (userId?: string, month?: string) => Promise<any[]>;
  addSalaryAdvance: (advance: any) => Promise<any>;
  updateSalaryAdvance: (id: string, advance: any) => Promise<any>;
  deleteSalaryAdvance: (id: string) => Promise<any>;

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
  pushDirect: (payload: { orders?: any[]; tables?: any[]; menuItems?: any[]; attendance?: any[]; salaryConfig?: any[]; salaryAdvances?: any[] }) => Promise<boolean>;
  deleteTableDirect: (id: string) => Promise<boolean>;

  /** Register listener for background sync data-updated events from main process */
  onSyncDataUpdated: (
    callback: (data: { tables: TableArea[]; menuItems: MenuItem[]; syncedAt: string }) => void
  ) => () => void;

  /** Register listener for subscription expired events from main process */
  onSubscriptionExpired?: (callback: () => void) => () => void;

  openLoginPortal: (url?: string) => Promise<{ success: boolean; user?: any }>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
