/**
 * Offline Database Manager — File-Persisted JSON Store
 *
 * Stores all data in <userData>/hotel-offline-db.json so records survive
 * app restarts. Provides a clean separation between local-write operations
 * (which queue an outbox event for cloud sync) and cloud-pull operations
 * (which write locally WITHOUT queuing, preventing the pull→push loop).
 *
 * Call offlineDb.init(app.getPath('userData')) from app.whenReady() before
 * registering any IPC handlers.
 */

import fs from 'fs';
import path from 'path';

// ─── Domain Interfaces ──────────────────────────────────────────────────────

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  isVegetarian: boolean;
  code: string;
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

export interface AttendanceRecord {
  id: string;
  userId: string;
  userName: string;
  role: string;
  date: string; // YYYY-MM-DD
  status: 'present' | 'absent' | 'half_day' | 'paid_leave';
  checkInTime?: string;
  checkOutTime?: string;
  overtimeHours: number;
  notes?: string;
}

export interface SalaryConfigRecord {
  userId: string;
  userName: string;
  baseSalary: number;
  salaryType: 'monthly' | 'daily' | 'hourly';
  dailyRate: number;
  overtimeRatePerHour: number;
  allowances: number;
  fixedDeductions: number;
}

export interface SalaryAdvanceRecord {
  id: string;
  userId: string;
  month: string; // YYYY-MM
  amount: number;
  reason: string;
  date: string;
}

export interface SyncOutboxItem {
  id: string;
  action:
    | 'CREATE_ORDER'
    | 'UPDATE_MENU'
    | 'UPDATE_TABLE'
    | 'SAVE_ATTENDANCE'
    | 'SAVE_SALARY_CONFIG'
    | 'RECORD_ADVANCE';
  payload: any;
  status: 'pending' | 'synced' | 'failed';
  createdAt: string;
  retryCount: number;
}

// ─── Database Shape ──────────────────────────────────────────────────────────

interface DbData {
  orders: Order[];
  menuItems: MenuItem[];
  tables: TableArea[];
  attendanceRecords: AttendanceRecord[];
  salaryConfigs: SalaryConfigRecord[];
  salaryAdvances: SalaryAdvanceRecord[];
  syncOutbox: SyncOutboxItem[];
}

function emptyDb(): DbData {
  return {
    orders: [],
    menuItems: [],
    tables: [],
    attendanceRecords: [],
    salaryConfigs: [],
    salaryAdvances: [],
    syncOutbox: [],
  };
}

// ─── OfflineDatabase Class ───────────────────────────────────────────────────

class OfflineDatabase {
  private dbFilePath: string = '';
  private data: DbData = emptyDb();
  private initialized = false;

  /**
   * Must be called once from main process after app.whenReady().
   * Loads the persisted JSON from disk (or creates an empty one).
   */
  public init(userDataPath: string): void {
    this.dbFilePath = path.join(userDataPath, 'hotel-offline-db.json');
    this.loadFromDisk();
    this.initialized = true;
    console.log(`[OfflineDB] Initialized. DB file: ${this.dbFilePath}`);
    console.log(
      `[OfflineDB] Loaded — tables: ${this.data.tables.length}, ` +
        `menuItems: ${this.data.menuItems.length}, orders: ${this.data.orders.length}, ` +
        `outbox: ${this.data.syncOutbox.length} pending`
    );
  }

  // ── Disk I/O ──────────────────────────────────────────────────────────────

  private loadFromDisk(): void {
    try {
      if (this.dbFilePath && fs.existsSync(this.dbFilePath)) {
        const raw = fs.readFileSync(this.dbFilePath, 'utf8');
        const parsed: Partial<DbData> = JSON.parse(raw);
        this.data = {
          ...emptyDb(),
          ...parsed,
          // Ensure syncOutbox items have retryCount
          syncOutbox: (parsed.syncOutbox || []).map((x) => ({
            ...x,
            retryCount: x.retryCount ?? 0,
          })),
        };
      }
    } catch (err: any) {
      console.error('[OfflineDB] Failed to load from disk — starting clean:', err.message);
      this.data = emptyDb();
    }
  }

  private saveToDisk(): void {
    if (!this.dbFilePath) return;
    try {
      fs.writeFileSync(this.dbFilePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err: any) {
      console.error('[OfflineDB] Failed to write to disk:', err.message);
    }
  }

  // ── Menu Items ────────────────────────────────────────────────────────────

  public getMenuItems(): MenuItem[] {
    return this.data.menuItems;
  }

  /** Local user edit — queues outbox event for cloud sync */
  public setMenuItems(newItems: MenuItem[]): MenuItem[] {
    this.data.menuItems = newItems;
    this.enqueue('UPDATE_MENU', newItems);
    this.saveToDisk();
    return this.data.menuItems;
  }

  /** Cloud pull — writes locally WITHOUT queuing (prevents push-back loop) */
  public setMenuItemsFromCloud(items: MenuItem[]): MenuItem[] {
    this.data.menuItems = items;
    this.saveToDisk();
    console.log(`[OfflineDB] Menu items updated from cloud: ${items.length} items`);
    return this.data.menuItems;
  }

  // ── Tables ────────────────────────────────────────────────────────────────

  public getTables(): TableArea[] {
    return this.data.tables;
  }

  /** Local user edit — queues outbox event for cloud sync */
  public setTables(newTables: TableArea[]): TableArea[] {
    this.data.tables = newTables;
    this.enqueue('UPDATE_TABLE', newTables);
    this.saveToDisk();
    return this.data.tables;
  }

  /** Cloud pull — writes locally WITHOUT queuing (prevents push-back loop) */
  public setTablesFromCloud(tables: TableArea[]): TableArea[] {
    this.data.tables = tables;
    this.saveToDisk();
    console.log(`[OfflineDB] Tables updated from cloud: ${tables.length} tables`);
    return this.data.tables;
  }

  // ── Orders ────────────────────────────────────────────────────────────────

  public getOrders(): Order[] {
    return this.data.orders;
  }

  public createOrder(orderData: Omit<Order, 'id' | 'createdAt' | 'synced'>): Order {
    const id = `ORD-${Date.now().toString().slice(-8)}`;
    const newOrder: Order = {
      ...orderData,
      id,
      createdAt: new Date().toISOString(),
      synced: false,
    };

    this.data.orders.unshift(newOrder);
    this.enqueue('CREATE_ORDER', newOrder);
    this.saveToDisk();
    console.log(`[OfflineDB] Order created: ${id}, total: ₹${newOrder.total}`);
    return newOrder;
  }

  /** Mark an order as synced by its local ID */
  public markOrderSynced(orderId: string): void {
    const order = this.data.orders.find((o) => o.id === orderId);
    if (order) {
      order.synced = true;
      this.saveToDisk();
    }
  }

  // ── Attendance ────────────────────────────────────────────────────────────

  public getAttendance(date?: string): AttendanceRecord[] {
    if (date) {
      return this.data.attendanceRecords.filter((a) => a.date === date);
    }
    return this.data.attendanceRecords;
  }

  public saveAttendance(records: AttendanceRecord[]): AttendanceRecord[] {
    records.forEach((rec) => {
      const idx = this.data.attendanceRecords.findIndex(
        (a) => a.userId === rec.userId && a.date === rec.date
      );
      if (idx >= 0) {
        this.data.attendanceRecords[idx] = rec;
      } else {
        this.data.attendanceRecords.push(rec);
      }
    });
    this.enqueue('SAVE_ATTENDANCE', records);
    this.saveToDisk();
    return this.data.attendanceRecords;
  }

  // ── Salary Config ─────────────────────────────────────────────────────────

  public getSalaryConfigs(): SalaryConfigRecord[] {
    return this.data.salaryConfigs;
  }

  public saveSalaryConfig(config: SalaryConfigRecord): SalaryConfigRecord {
    const idx = this.data.salaryConfigs.findIndex((c) => c.userId === config.userId);
    if (idx >= 0) {
      this.data.salaryConfigs[idx] = config;
    } else {
      this.data.salaryConfigs.push(config);
    }
    this.enqueue('SAVE_SALARY_CONFIG', config);
    this.saveToDisk();
    return config;
  }

  // ── Salary Advances ───────────────────────────────────────────────────────

  public getSalaryAdvances(userId?: string, month?: string): SalaryAdvanceRecord[] {
    let res = this.data.salaryAdvances;
    if (userId) res = res.filter((a) => a.userId === userId);
    if (month) res = res.filter((a) => a.month === month);
    return res;
  }

  public addSalaryAdvance(advance: Omit<SalaryAdvanceRecord, 'id'>): SalaryAdvanceRecord {
    const created: SalaryAdvanceRecord = {
      ...advance,
      id: `adv-${Date.now()}`,
    };
    this.data.salaryAdvances.push(created);
    this.enqueue('RECORD_ADVANCE', created);
    this.saveToDisk();
    return created;
  }

  // ── Sync Outbox ───────────────────────────────────────────────────────────

  public getSyncOutbox(): SyncOutboxItem[] {
    return this.data.syncOutbox;
  }

  /** Remove successfully synced items from the outbox entirely */
  public removeOutboxItems(ids: string[]): void {
    this.data.syncOutbox = this.data.syncOutbox.filter((x) => !ids.includes(x.id));
    this.saveToDisk();
  }

  /** Increment retry count and mark as failed for a set of items */
  public markOutboxFailed(ids: string[]): void {
    for (const item of this.data.syncOutbox) {
      if (ids.includes(item.id)) {
        item.retryCount = (item.retryCount || 0) + 1;
        if (item.retryCount >= 5) {
          item.status = 'failed';
        }
      }
    }
    this.saveToDisk();
  }

  // ── Private Helpers ───────────────────────────────────────────────────────

  private enqueue(action: SyncOutboxItem['action'], payload: any): void {
    this.data.syncOutbox.push({
      id: `outbox-${action.toLowerCase()}-${Date.now()}`,
      action,
      payload,
      status: 'pending',
      createdAt: new Date().toISOString(),
      retryCount: 0,
    });
  }
}

export const offlineDb = new OfflineDatabase();
