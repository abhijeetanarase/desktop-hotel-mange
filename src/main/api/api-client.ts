/**
 * Direct REST API Client for Next.js Backend
 *
 * Responsibilities:
 *   1. Direct 100% online integration with Next.js REST API endpoints.
 *   2. Replaces all offline databases, outboxes, sync queues, and sync engines.
 *   3. Handles authentication headers (x-desktop-token & Authorization: Bearer).
 */

import { BrowserWindow } from 'electron';

export interface SyncStatus {
  isOnline: boolean;
  pendingQueueCount: number;
  lastSyncedAt: string;
  mongoDbConnectionStatus: 'connected' | 'offline' | 'syncing';
  serverUrl: string;
  authToken?: string;
  userEmail?: string;
}

export class ApiClient {
  private baseUrl = 'http://localhost:3000/api';
  private authToken: string | null = null;
  private userEmail: string | null = null;
  private mainWindow: BrowserWindow | null = null;

  public setMainWindow(win: BrowserWindow | null): void {
    this.mainWindow = win;
  }

  public setAuthToken(token: string, email?: string): void {
    this.authToken = token;
    if (email) this.userEmail = email;
    console.log(`[ApiClient] Auth token configured for: ${email || 'Desktop User'}`);
  }

  private async request(method: string, path: string, body?: any): Promise<any> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.authToken) {
      headers['Authorization'] = `Bearer ${this.authToken}`;
      headers['x-desktop-token'] = this.authToken;
    }
    if (this.userEmail) {
      headers['x-desktop-user-email'] = this.userEmail;
    }

    try {
      const options: any = {
        method,
        headers,
        cache: 'no-store',
      };
      if (body !== undefined && method !== 'GET' && method !== 'HEAD') {
        options.body = JSON.stringify(body);
      }

      console.log(`[ApiClient] ${method} ${url}`);
      const res = await fetch(url, options);

      if (!res.ok) {
        const errorText = await res.text().catch(() => '');
        console.error(`[ApiClient] ${method} ${url} failed (${res.status}): ${errorText}`);
        if (res.status === 402) {
          console.warn(`[ApiClient] 402 Subscription Expired on ${method} ${url}. Sending auth:subscription-expired event.`);
          if (this.mainWindow && !this.mainWindow.isDestroyed()) {
            this.mainWindow.webContents.send('auth:subscription-expired');
          }
        }
        return null;
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        return await res.json();
      }
      return await res.text();
    } catch (err: any) {
      console.error(`[ApiClient] Network error on ${method} ${url}:`, err.message || err);
      return null;
    }
  }

  // ── Tables ──────────────────────────────────────────────────────────────

  public async getTables(): Promise<any[]> {
    const res = await this.request('GET', '/tables');
    if (!res) return [];
    const rawList = Array.isArray(res) ? res : res.tables || [];
    return rawList.map((t: any) => ({
      id: String(t._id || t.id),
      _id: String(t._id || t.id),
      name: t.table_number || t.name || 'Table',
      table_number: t.table_number || t.name || 'Table',
      tableNumber: t.table_number || t.name || 'Table',
      area: t.section || t.area || 'Main',
      section: t.section || t.area || 'Main',
      capacity: Number(t.capacity) || 4,
      status: t.status || 'available',
    }));
  }

  public async bulkAddTables(tables: any[]): Promise<any[]> {
    if (!Array.isArray(tables) || tables.length === 0) return await this.getTables();
    const payload = tables.map((t) => ({
      table_number: t.name || t.tableNumber || t.table_number || 'Table',
      capacity: Number(t.capacity) || 4,
      section: t.area || t.section || 'Main Dining',
      status: t.status || 'available',
    }));
    await this.request('POST', '/tables/bulk', { tables: payload });
    return await this.getTables();
  }

  public async saveTables(tables: any[]): Promise<any[]> {
    if (!Array.isArray(tables) || tables.length === 0) return [];
    
    // Separate new tables (those without a valid 24-character MongoDB ObjectId)
    const newTables: any[] = [];
    for (const t of tables) {
      const tId = String(t.id || t._id || '');
      const isObjectId = /^[0-9a-fA-F]{24}$/.test(tId);
      if (!isObjectId) {
        newTables.push({
          table_number: t.name || t.tableNumber || t.table_number || 'Table',
          capacity: Number(t.capacity) || 4,
          section: t.area || t.section || 'Main Dining',
          status: t.status || 'available',
        });
      }
    }

    if (newTables.length > 0) {
      if (newTables.length === 1) {
        await this.request('POST', '/tables', newTables[0]);
      } else {
        await this.request('POST', '/tables/bulk', { tables: newTables });
      }
    }

    return await this.getTables();
  }

  public async deleteTable(id: string): Promise<boolean> {
    if (!id) return false;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(id);
    if (!isObjectId) return true;
    const res = await this.request('DELETE', `/tables/${id}`);
    return res !== null;
  }

  public async bulkDeleteTables(ids: string[]): Promise<boolean> {
    if (!Array.isArray(ids) || ids.length === 0) return false;
    const validIds = ids.filter((id) => /^[0-9a-fA-F]{24}$/.test(id));
    if (validIds.length === 0) return true;
    const res = await this.request('DELETE', '/tables/bulk', { ids: validIds });
    return res !== null;
  }

  public async updateTable(id: string, data: any): Promise<any> {
    if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) return null;
    const payload = {
      table_number: data.name || data.tableNumber || data.table_number,
      capacity: Number(data.capacity) || 4,
      section: data.area || data.section || 'Main',
      status: data.status || 'available',
    };
    const res = await this.request('PUT', `/tables/${id}`, payload);
    return res;
  }

  /** Update only the status field of a table. Works even for non-ObjectId local IDs. */
  public async updateTableStatus(id: string, status: string): Promise<any> {
    // Try REST API first (requires valid MongoDB ObjectId)
    if (id && /^[0-9a-fA-F]{24}$/.test(id)) {
      try {
        const res = await this.request('PUT', `/tables/${id}`, { status });
        if (res) return { ...(res as any), id: (res as any)._id || (res as any).id || id, status };
      } catch (err) {
        console.warn('[ApiClient] updateTableStatus REST failed, using local only:', err);
      }
    }
    // For local/offline IDs — return a minimal patch object the renderer can merge
    return { id, status };
  }


  // ── Menu Items ──────────────────────────────────────────────────────────

  public async getMenuItems(): Promise<any[]> {
    const res = await this.request('GET', '/menu');
    if (!res || !Array.isArray(res)) return [];
    return res.map((m: any) => ({
      id: String(m._id || m.id),
      _id: String(m._id || m.id),
      name: m.name || 'Untitled',
      category: m.category || 'Main Course',
      price: Number(m.price) || 0,
      isVegetarian: Boolean(m.isVegetarian || m.dietary_info?.includes('vegetarian')),
      code: m.code || m.sku || (m._id ? String(m._id).slice(-4) : ''),
      sku: m.sku,
      description: m.description,
      taxRate: Number(m.tax_rate || m.taxRate) || 0.1,
      tax_rate: Number(m.tax_rate || m.taxRate) || 0.1,
      isAvailable: m.is_active ?? m.isAvailable ?? true,
      is_active: m.is_active ?? m.isAvailable ?? true,
    }));
  }

  public async saveMenuItems(items: any[]): Promise<any[]> {
    if (!Array.isArray(items)) return [];
    for (const m of items) {
      const mId = String(m.id || m._id || '');
      const isObjectId = /^[0-9a-fA-F]{24}$/.test(mId);
      const payload = {
        category: m.category || 'Main Course',
        name: m.name || 'Untitled',
        price: Number(m.price) || 0,
        description: m.description || '',
        tax_rate: Number(m.taxRate || m.tax_rate) || 0.1,
        is_active: m.isAvailable ?? m.is_active ?? true,
        dietary_info: m.isVegetarian ? ['vegetarian'] : [],
      };
      if (isObjectId) {
        await this.request('PUT', `/menu/${mId}`, payload);
      } else {
        await this.request('POST', '/menu', payload);
      }
    }
    return await this.getMenuItems();
  }

  // ── Orders ──────────────────────────────────────────────────────────────

  public async getOrders(): Promise<any[]> {
    const res = await this.request('GET', '/orders');
    if (!res || !Array.isArray(res)) return [];
    return res.map((o: any) => ({
      id: String(o._id || o.id),
      _id: String(o._id || o.id),
      tableNumber: o.table_id?.table_number || o.tableNumber || 'Takeaway',
      table_id: o.table_id?._id || o.table_id || '',
      customerName: o.customer_name || o.customerName || 'Walk-in',
      customerPhone: o.customer_phone || o.customerPhone || '',
      items: (o.items || []).map((i: any) => ({
        id: String(i._id || i.id || ''),
        productId: String(i.menu_item_id?._id || i.menu_item_id || i.productId || ''),
        name: i.menu_item_id?.name || i.name || 'Item',
        quantity: i.quantity || 1,
        price: i.unit_price || i.price || 0,
      })),
      subtotal: Number(o.subtotal) || 0,
      tax: Number(o.tax) || 0,
      discount: Number(o.discount) || 0,
      total: Number(o.total) || 0,
      paymentMethod: o.payment_method || 'cash',
      status: (() => {
        const s = o.status || '';
        if (s === 'completed' || s === 'billed' || s === 'paid') return 'completed';
        if (s === 'cancelled') return 'cancelled';
        return 'pending'; // open, in-progress, ready, held
      })(),
      createdAt: o.created_at || o.billed_at || o.paid_at || o.updatedAt || o.updated_at || new Date().toISOString(),
      synced: true,
    }));
  }

  public async createOrder(orderData: any): Promise<any> {
    const isObjectId = (id: string) => /^[0-9a-fA-F]{24}$/.test(String(id || ''));
    let tableId = orderData.tableId || orderData.table_id;
    if (!isObjectId(tableId)) {
      const tables = await this.getTables();
      const match = tables.find((t: any) =>
        t.id === orderData.tableId ||
        t.name === orderData.tableNumber ||
        t.table_number === orderData.tableNumber ||
        String(t.name).toLowerCase() === String(orderData.tableNumber).toLowerCase()
      ) || tables[0];
      if (match) tableId = match.id || match._id;
    }

    const menuItems = await this.getMenuItems();
    const resolvedItems = (orderData.items || []).map((i: any) => {
      let menuId = i.productId || i.menu_item_id || i.id;
      if (!isObjectId(menuId)) {
        const match = menuItems.find((m: any) =>
          m.id === menuId ||
          m.name === i.name ||
          m.code === i.code
        ) || menuItems[0];
        if (match) menuId = match.id || match._id;
      }
      return {
        menu_item_id: menuId,
        quantity: i.quantity || 1,
        unit_price: i.price || 0,
        special_instructions: i.special_instructions || '',
      };
    }).filter((item: any) => isObjectId(item.menu_item_id));

    if (!isObjectId(tableId) || resolvedItems.length === 0) {
      console.warn('[ApiClient] Cannot create order: missing valid Table or Menu Item in online database.');
      return orderData;
    }

    const payload = {
      table_id: tableId,
      items: resolvedItems,
    };
    const res = await this.request('POST', '/orders', payload);
    return res || orderData;
  }

  public async updateOrder(id: string, orderData: any): Promise<any> {
    if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) return orderData;
    const isObjectId = (oid: string) => /^[0-9a-fA-F]{24}$/.test(String(oid || ''));

    const menuItems = await this.getMenuItems();
    const resolvedItems = (orderData.items || []).map((i: any) => {
      let menuId = i.productId || i.menu_item_id || i.id;
      if (!isObjectId(menuId)) {
        const match = menuItems.find((m: any) =>
          m.id === menuId ||
          m.name === i.name ||
          m.code === i.code
        ) || menuItems[0];
        if (match) menuId = match.id || match._id;
      }
      return {
        menu_item_id: menuId,
        quantity: i.quantity || 1,
        unit_price: i.price || 0,
        special_instructions: i.special_instructions || '',
        status: i.sentToKitchen ? 'ready' : 'pending',
      };
    }).filter((item: any) => isObjectId(item.menu_item_id));

    const payload = {
      items: resolvedItems,
      discount: orderData.discount || 0,
      payment_method: orderData.paymentMethod || 'cash',
      status: orderData.status === 'pending' ? 'open' : (orderData.status || 'open'),
    };

    const res = await this.request('PUT', `/orders/${id}`, payload);
    return res || orderData;
  }

  public async settleOrder(id: string, billingData: any): Promise<any> {
    if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) return { success: true };
    const payload = {
      payment_method: billingData.paymentMethod || 'cash',
      discount: billingData.discount || 0,
    };
    const res = await this.request('POST', `/orders/${id}/bill`, payload);
    return res;
  }


  // ── Attendance & Salary ─────────────────────────────────────────────────

  private staffIdMap: Record<string, string> = {};
  private reverseStaffIdMap: Record<string, string> = {};

  private async resolveUserId(id: string): Promise<string> {
    return id;
  }

  public async getStaff(): Promise<any[]> {
    try {
      const staffList = await this.request('GET', '/staff');
      if (Array.isArray(staffList) && staffList.length > 0) {
        return staffList.map((u: any) => {
          const rawId = u._id || u.id;
          return {
            id: String(rawId),
            realId: String(rawId),
            name: u.name || 'Unnamed Staff',
            role: u.role || 'staff',
            email: u.email || '',
            isActive: u.isActive !== false,
          };
        });
      }
    } catch (err) {
      console.warn('[ApiClient] getStaff error:', err);
    }
    return [];
  }

  public async addStaff(staff: { name: string; role: string; email?: string; password?: string }): Promise<any> {
    try {
      const res = await this.request('POST', '/staff', {
        name: staff.name,
        role: staff.role,
        email: staff.email || `${staff.name.toLowerCase().replace(/\s+/g, '.')}.${Date.now()}@hotelmange.com`,
        password: staff.password || 'Staff@1234',
        isActive: true,
      });
      return res;
    } catch (err) {
      console.warn('[ApiClient] addStaff error:', err);
      return null;
    }
  }

  public async getAttendance(
    filter?:
      | string
      | {
          date?: string;
          month?: string;
          year?: string;
          startDate?: string;
          endDate?: string;
          userId?: string;
        }
  ): Promise<any[]> {
    const params = new URLSearchParams();
    if (typeof filter === 'string') {
      if (filter) params.append('date', filter);
    } else if (filter) {
      if (filter.date) params.append('date', filter.date);
      if (filter.month) params.append('month', filter.month);
      if (filter.year) params.append('year', filter.year);
      if (filter.startDate) params.append('startDate', filter.startDate);
      if (filter.endDate) params.append('endDate', filter.endDate);
      if (filter.userId) {
        const realUser = await this.resolveUserId(filter.userId);
        params.append('userId', realUser);
      }
    }
    const queryString = params.toString();
    const endpoint = queryString ? `/attendance?${queryString}` : '/attendance';
    const res = await this.request('GET', endpoint);
    const list = Array.isArray(res) ? res : (res && Array.isArray(res.data) ? res.data : []);
    return list.map((r: any) => {
      const rawId = typeof r.user === 'object' && r.user !== null ? (r.user._id || r.user.id) : r.user || r.userId;
      const uId = this.reverseStaffIdMap[String(rawId)] || String(rawId);
      const uName = typeof r.user === 'object' && r.user !== null ? r.user.name : r.userName || '';
      return {
        id: r._id || r.id,
        userId: String(uId),
        userName: uName,
        date: r.date,
        status: r.status || 'present',
        checkIn: r.checkInTime || r.checkIn || '',
        checkOut: r.checkOutTime || r.checkOut || '',
        checkInTime: r.checkInTime || r.checkIn || '',
        checkOutTime: r.checkOutTime || r.checkOut || '',
        overtimeHours: Number(r.overtimeHours) || 0,
        notes: r.notes || '',
      };
    });
  }

  public async saveAttendance(records: any[]): Promise<any[]> {
    if (!Array.isArray(records)) return [];
    const payload = [];
    for (const r of records) {
      const realUser = await this.resolveUserId(r.userId || r.user || r.id);
      payload.push({
        user: realUser,
        date: r.date,
        status: r.status || 'present',
        checkInTime: r.checkInTime || r.checkIn || '',
        checkOutTime: r.checkOutTime || r.checkOut || '',
        overtimeHours: Number(r.overtimeHours) || 0,
        notes: r.notes || '',
      });
    }
    const res = await this.request('POST', '/attendance', payload);
    const resultList = Array.isArray(res) ? res : (res && Array.isArray(res.data) ? res.data : records);
    return resultList;
  }

  public async getSalaryConfigs(): Promise<any[]> {
    const res = await this.request('GET', '/salary/config');
    const list = Array.isArray(res) ? res : res ? [res] : [];
    return list.map((c: any) => {
      const rawId = typeof c.user === 'object' && c.user !== null ? (c.user._id || c.user.id) : c.user || c.userId;
      const uId = this.reverseStaffIdMap[String(rawId)] || String(rawId);
      return {
        id: c._id || c.id,
        userId: String(uId),
        baseSalary: Number(c.baseSalary) || 0,
        dailyRate: Number(c.dailyRate) || 0,
        hourlyRate: Number(c.hourlyRate) || 0,
        overtimeRatePerHour: Number(c.overtimeRatePerHour) || 0,
        allowances: Number(c.allowances) || 0,
        deductions: Number(c.deductions) || 0,
        fixedDeductions: Number(c.deductions) || 0,
        salaryType: c.salaryType || 'monthly',
      };
    });
  }

  public async saveSalaryConfig(config: any): Promise<any> {
    const realUser = await this.resolveUserId(config.userId || config.user || config.id);
    const payload = {
      ...config,
      user: realUser,
      deductions: config.deductions !== undefined ? Number(config.deductions) : Number(config.fixedDeductions || 0),
    };
    const res = await this.request('POST', '/salary/config', payload);
    return res || config;
  }

  public async getSalaryAdvances(userId?: string, month?: string): Promise<any[]> {
    const params = new URLSearchParams();
    if (userId) {
      const realUser = await this.resolveUserId(userId);
      params.append('userId', realUser);
    }
    if (month) params.append('month', month);
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await this.request('GET', `/salary/advances${query}`);
    const list = Array.isArray(res) ? res : [];
    return list.map((a: any) => {
      const rawId = typeof a.user === 'object' && a.user !== null ? (a.user._id || a.user.id) : a.user || a.userId;
      const uId = this.reverseStaffIdMap[String(rawId)] || String(rawId);
      return {
        id: a._id || a.id,
        userId: String(uId),
        date: a.date,
        amount: Number(a.amount) || 0,
        month: a.month,
        notes: a.reason || a.notes || '',
        reason: a.reason || a.notes || '',
      };
    });
  }

  public async addSalaryAdvance(advance: any): Promise<any> {
    const realUser = await this.resolveUserId(advance.userId || advance.user || advance.id);
    const payload = {
      user: realUser,
      month: advance.month,
      amount: Number(advance.amount) || 0,
      reason: advance.notes || advance.reason || 'Salary Advance',
    };
    const res = await this.request('POST', '/salary/advances', payload);
    return res || advance;
  }

  public async updateSalaryAdvance(id: string, advance: any): Promise<any> {
    const payload: any = {};
    if (advance.amount !== undefined) payload.amount = Number(advance.amount) || 0;
    if (advance.notes !== undefined || advance.reason !== undefined) {
      payload.reason = advance.notes || advance.reason || 'Salary Advance';
    }
    if (advance.month !== undefined) payload.month = advance.month;
    const res = await this.request('PUT', `/salary/advances/${id}`, payload);
    return res || advance;
  }

  public async deleteSalaryAdvance(id: string): Promise<any> {
    const res = await this.request('DELETE', `/salary/advances/${id}`);
    return res || { success: true };
  }

  // ── Status & Compatibility Methods ──────────────────────────────────────

  public getStatus(): SyncStatus {
    return {
      isOnline: true,
      pendingQueueCount: 0,
      lastSyncedAt: new Date().toISOString(),
      mongoDbConnectionStatus: 'connected',
      serverUrl: this.baseUrl,
      authToken: this.authToken || undefined,
      userEmail: this.userEmail || undefined,
    };
  }

  public setOnlineStatus(_status: boolean): boolean {
    return true;
  }

  public async triggerSync(): Promise<{ success: boolean; syncedCount: number; message: string }> {
    const tables = await this.getTables();
    const menuItems = await this.getMenuItems();
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('sync:data-updated', {
        tables,
        menuItems,
        syncedAt: new Date().toISOString(),
      });
    }
    return {
      success: true,
      syncedCount: 0,
      message: 'Direct API refresh completed',
    };
  }
}

export const apiClient = new ApiClient();
