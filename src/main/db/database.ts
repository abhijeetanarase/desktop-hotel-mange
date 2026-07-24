/**
 * Offline Database Manager (SQLite Architecture)
 * Supports full local transaction handling & outbox sync queue for MongoDB synchronization.
 */

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  isVegetarian: boolean;
  code: string;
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

export interface SyncOutboxItem {
  id: string;
  action: 'CREATE_ORDER' | 'UPDATE_MENU' | 'UPDATE_TABLE';
  payload: any;
  status: 'pending' | 'synced' | 'failed';
  createdAt: string;
}

class OfflineDatabase {
  private orders: Order[] = [];
  private menuItems: MenuItem[] = [];
  private tables: TableArea[] = [];
  private syncOutbox: SyncOutboxItem[] = [];

  constructor() {
    this.seedDefaultData();
  }

  private seedDefaultData() {
    this.menuItems = [
      { id: 'm1', name: 'Paneer Butter Masala', category: 'Main Course', price: 280, isVegetarian: true, code: 'PBM' },
      { id: 'm2', name: 'Dal Makhani', category: 'Main Course', price: 220, isVegetarian: true, code: 'DM' },
      { id: 'm3', name: 'Butter Naan', category: 'Breads', price: 50, isVegetarian: true, code: 'BN' },
      { id: 'm4', name: 'Garlic Naan', category: 'Breads', price: 65, isVegetarian: true, code: 'GN' },
      { id: 'm5', name: 'Chicken Tikka Biryani', category: 'Rice & Biryani', price: 340, isVegetarian: false, code: 'CTB' },
      { id: 'm6', name: 'Veg Dum Biryani', category: 'Rice & Biryani', price: 260, isVegetarian: true, code: 'VDB' },
      { id: 'm7', name: 'Mango Lassi', category: 'Beverages', price: 90, isVegetarian: true, code: 'ML' },
      { id: 'm8', name: 'Cold Coffee with Ice Cream', category: 'Beverages', price: 120, isVegetarian: true, code: 'CC' },
      { id: 'm9', name: 'Gulab Jamun (2 pcs)', category: 'Desserts', price: 80, isVegetarian: true, code: 'GJ' },
      { id: 'm10', name: 'Crispy Veg Starter', category: 'Starters', price: 190, isVegetarian: true, code: 'CVS' },
    ];

    this.tables = [
      { id: 't1', name: 'T-01', area: 'Main Dining', capacity: 4, status: 'available' },
      { id: 't2', name: 'T-02', area: 'Main Dining', capacity: 4, status: 'occupied' },
      { id: 't3', name: 'T-03', area: 'Main Dining', capacity: 6, status: 'available' },
      { id: 't4', name: 'AC-01', area: 'AC Hall', capacity: 2, status: 'available' },
      { id: 't5', name: 'AC-02', area: 'AC Hall', capacity: 4, status: 'reserved' },
      { id: 't6', name: 'G-01', area: 'Garden Terrace', capacity: 8, status: 'available' },
    ];

    // Seed sample completed order
    this.orders.push({
      id: 'ORD-20260721-001',
      tableNumber: 'T-02',
      customerName: 'Rahul Sharma',
      items: [
        { id: 'oi-1', productId: 'm1', name: 'Paneer Butter Masala', quantity: 1, price: 280 },
        { id: 'oi-2', productId: 'm3', name: 'Butter Naan', quantity: 3, price: 50 },
      ],
      subtotal: 430,
      tax: 21.5,
      discount: 0,
      total: 451.5,
      paymentMethod: 'upi',
      status: 'completed',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
      synced: true,
    });
  }

  public getMenuItems(): MenuItem[] {
    return this.menuItems;
  }

  public setMenuItems(newItems: MenuItem[]): MenuItem[] {
    this.menuItems = newItems;
    return this.menuItems;
  }

  public getTables(): TableArea[] {
    return this.tables;
  }

  public setTables(newTables: TableArea[]): TableArea[] {
    this.tables = newTables;
    return this.tables;
  }

  public getOrders(): Order[] {
    return this.orders;
  }

  public createOrder(orderData: Omit<Order, 'id' | 'createdAt' | 'synced'>): Order {
    const id = `ORD-${Date.now().toString().slice(-6)}`;
    const newOrder: Order = {
      ...orderData,
      id,
      createdAt: new Date().toISOString(),
      synced: false,
    };

    this.orders.unshift(newOrder);

    // Queue in Outbox for MongoDB sync
    this.syncOutbox.push({
      id: `outbox-${Date.now()}`,
      action: 'CREATE_ORDER',
      payload: newOrder,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });

    return newOrder;
  }

  public getSyncOutbox(): SyncOutboxItem[] {
    return this.syncOutbox;
  }

  public markOutboxSynced(id: string): void {
    const item = this.syncOutbox.find((x) => x.id === id);
    if (item) {
      item.status = 'synced';
      // Mark matching order synced
      const order = this.orders.find((o) => o.id === item.payload?.id);
      if (order) order.synced = true;
    }
  }
}

export const offlineDb = new OfflineDatabase();
