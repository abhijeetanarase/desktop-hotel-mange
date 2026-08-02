import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ActivityBar, ActivityView } from './components/layout/ActivityBar';
import { Sidebar } from './components/layout/Sidebar';
import { TabbedWorkbench, TabItem } from './components/layout/TabbedWorkbench';
import { StatusBar } from './components/layout/StatusBar';
import { CommandPalette } from './components/command/CommandPalette';
import { HardwareManagerView } from './components/hardware/HardwareManagerView';
import { LicenseView } from './components/licensing/LicenseView';
import { SyncStatusView } from './components/sync/SyncStatusView';
import { OrdersHistoryView } from './components/orders/OrdersHistoryView';
import { TablesFloorMapView } from './components/tables/TablesFloorMapView';
import { ThemeSettingsView, AppTheme, THEME_VARIABLES } from './components/theme/ThemeSettingsView';
import { AuthLockScreen } from './components/auth/AuthLockScreen';
import { AttendanceView } from './components/attendance/AttendanceView';
import { SalaryView } from './components/salary/SalaryView';
import { GeneralProfileView } from './components/profile/GeneralProfileView';
import { DashboardView } from './components/dashboard/DashboardView';
import { AddMenuItemModal } from './components/pos/AddMenuItemModal';
import { MenuItem, TableArea, Order, PrinterConfig, LicenseStatus, SyncStatus, OrderItem } from './types/electron';

const DEFAULT_MENU_ITEMS: MenuItem[] = [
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

export function App() {
  // Desktop Authentication Lock State
  const [authUser, setAuthUser] = useState<{ email: string; name: string; role: string; restaurantName: string; token?: string } | null>(() => {
    try {
      const saved = localStorage.getItem('desktop_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const handleAuthenticate = (user: { email: string; name: string; role: string; restaurantName: string; token?: string }) => {
    setAuthUser(user);
    localStorage.setItem('desktop_auth_user', JSON.stringify(user));
    localStorage.removeItem('desktop_subscription_expired');
    if (user.token) {
      localStorage.setItem('desktop_auth_token', user.token);
    }
    if (licenseStatus.daysRemaining <= 0 || !licenseStatus.isActivated) {
      setLicenseStatus(prev => ({
        ...prev,
        daysRemaining: 365,
        isActivated: true,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        statusText: 'Active & Verified',
      }));
    }
  };

  const handleLogout = async () => {
    setAuthUser(null);
    localStorage.removeItem('desktop_auth_user');
    try {
      await fetch('http://localhost:3000/api/auth/desktop-token-exchange', { method: 'DELETE' });
    } catch (err) {
      console.warn('Desktop session clear warning:', err);
    }
  };

  const [activeView, setActiveView] = useState<ActivityView>('dashboard');
  const [tableMode, setTableMode] = useState<'floormap' | 'bulk'>('floormap');
  const [currentTheme, setCurrentTheme] = useState<AppTheme>(() => {
    return (localStorage.getItem('desktop_app_theme') as AppTheme) || 'vscode-high-contrast';
  });
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isAddMenuItemModalOpen, setIsAddMenuItemModalOpen] = useState<boolean>(false);

  // Dynamically Apply Theme CSS Variables & data-theme attribute to documentElement and body
  useEffect(() => {
    const vars = THEME_VARIABLES[currentTheme];
    if (vars) {
      Object.entries(vars).forEach(([key, val]) => {
        document.documentElement.style.setProperty(key, val);
      });
      document.documentElement.setAttribute('data-theme', currentTheme);
      document.body.setAttribute('data-theme', currentTheme);
      localStorage.setItem('desktop_app_theme', currentTheme);
    }
  }, [currentTheme]);

  // Workbench Tabs state
  const [tabs, setTabs] = useState<TabItem[]>([
    { id: 'tab-1', title: 'Quick Bill #1', selectedTable: 'Takeaway' },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-1');

  // Data states
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    try {
      const saved = localStorage.getItem('desktop_menu_items');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return DEFAULT_MENU_ITEMS;
  });
  const [tables, setTables] = useState<TableArea[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [initialDataLoaded, setInitialDataLoaded] = useState(false);
  const [isInitialLoadComplete, setIsInitialLoadComplete] = useState(false);

  // Dynamically compute activeTableOrders map from the database orders state
  const activeTableOrders = React.useMemo(() => {
    const map: Record<string, { items: OrderItem[]; customerName?: string; customerPhone?: string; sentKotItems?: Record<string, number>; kotCount?: number }> = {};
    orders.forEach((o) => {
      if (o.tableNumber && o.tableNumber !== 'Takeaway' && (o.status === 'pending' || o.status === 'open')) {
        const sentKotItems: Record<string, number> = {};
        o.items.forEach((item) => {
          sentKotItems[item.productId] = (sentKotItems[item.productId] || 0) + item.quantity;
        });
        map[o.tableNumber] = {
          items: o.items.map((item) => ({ ...item, sentToKitchen: true })),
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          sentKotItems,
          kotCount: 1,
        };
      }
    });
    return map;
  }, [orders]);

  // System states
  const [printerConfig, setPrinterConfig] = useState<PrinterConfig>({
    connectionType: 'wifi',
    wifiIp: '192.168.1.200',
    wifiPort: 9100,
    printerName: 'Epson TM-T82 Thermal Printer',
    paperWidth: '80mm',
    autoCut: true,
    openCashDrawer: true,
  });

  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>({
    isActivated: true,
    licenseKey: 'HBS-PRO-2026-987A-BC34-8899',
    licenseType: 'ENTERPRISE_PRO',
    machineId: 'MAC-89FE-2026',
    expiresAt: '2027-12-31T23:59:59.000Z',
    daysRemaining: localStorage.getItem('desktop_subscription_expired') === 'true' ? 0 : 528,
    tenantName: JSON.parse(localStorage.getItem('hotel_profile_settings') || '{}').name || 'My Hotel & Restaurant',
    offlineGracePeriodDays: 30,
    statusText: localStorage.getItem('desktop_subscription_expired') === 'true' ? 'Subscription Expired' : 'Active & Verified (Offline Signature Valid)',
  });

  useEffect(() => {
    const handleSubExpired = () => {
      setLicenseStatus((prev) => ({
        ...prev,
        daysRemaining: 0,
        statusText: 'Subscription Expired',
      }));
    };
    window.addEventListener('subscription-expired', handleSubExpired);
    return () => window.removeEventListener('subscription-expired', handleSubExpired);
  }, []);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    isOnline: navigator.onLine,
    pendingQueueCount: 0,
    lastSyncedAt: 'Never',
    mongoDbConnectionStatus: navigator.onLine ? 'connected' : 'offline',
    serverUrl: 'http://localhost:3000/api/sync/desktop',
  });

  // Debounced sync — batches rapid table add/delete operations into one sync call.
  // This prevents the outbox from growing during bulk operations and eliminates
  // concurrent sync calls that fight over the same outbox data.
  const syncDebounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debouncedSync = useCallback(
    (userObj?: any, delayMs = 1500) => {
      if (syncDebounceTimer.current) clearTimeout(syncDebounceTimer.current);
      syncDebounceTimer.current = setTimeout(() => {
        syncWithCloudServer(userObj);
      }, delayMs);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const syncWithCloudServer = async (userObj?: any) => {
    const targetUser = userObj || authUser;
    if (!targetUser) return;

    const token =
      targetUser.token ||
      localStorage.getItem('desktop_auth_token') ||
      `desktop-auth-jwt-${targetUser.email}`;
    const email = targetUser.email || '';

    // Always set auth token BEFORE triggering sync
    if (window.electronAPI?.setSyncAuthToken) {
      await window.electronAPI.setSyncAuthToken(token, email);
    }

    // Trigger the sync engine push+pull cycle in Electron main process.
    // SyncEngine handles both POST (outbox push) and GET (cloud pull),
    // and sends updated tables/menus via 'sync:data-updated' event.
    if (window.electronAPI?.triggerManualSync) {
      await window.electronAPI.triggerManualSync();
      const [tbls, menus, ords, updatedStatus] = await Promise.all([
        window.electronAPI.getTables(),
        window.electronAPI.getMenuItems(),
        window.electronAPI.getOrders(),
        window.electronAPI.getSyncStatus(),
      ]);
      if (tbls && tbls.length > 0) setTables(tbls);
      if (menus && menus.length > 0) setMenuItems(menus);
      setOrders(ords);
      setSyncStatus(updatedStatus);
    } else {
      // Fallback for direct fetch when Electron IPC bridge is unavailable
      try {
        const res = await fetch('http://localhost:3000/api/sync/desktop', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'x-desktop-user-email': email,
            'x-desktop-token': token,
          },
          cache: 'no-store',
        });
        if (res.status === 402) {
          localStorage.setItem('desktop_subscription_expired', 'true');
          setLicenseStatus((prev) => ({
            ...prev,
            daysRemaining: 0,
            statusText: 'Subscription Expired',
          }));
          return;
        }
        if (res.ok) {
          const cloudData = await res.json();
          if (cloudData && Array.isArray(cloudData.tables) && cloudData.tables.length > 0) {
            setTables(cloudData.tables);
            localStorage.setItem('desktop_tables', JSON.stringify(cloudData.tables));
            if (window.electronAPI?.saveTables) {
              await window.electronAPI.saveTables(cloudData.tables);
            }
          }
          if (cloudData && Array.isArray(cloudData.menuItems) && cloudData.menuItems.length > 0) {
            setMenuItems(cloudData.menuItems);
            localStorage.setItem('desktop_menu_items', JSON.stringify(cloudData.menuItems));
            if (window.electronAPI?.saveMenuItems) {
              await window.electronAPI.saveMenuItems(cloudData.menuItems);
            }
          }
          setSyncStatus((prev) => ({
            ...prev,
            isOnline: true,
            lastSyncedAt: new Date().toLocaleTimeString(),
            pendingQueueCount: 0,
          }));
        }
      } catch (err) {
        console.warn('Next.js Cloud Sync API unreached. Operating in Offline Mode.');
      }
    }
  };

  // Active Table Order Handlers
  const handleCleanTable = async (tableName: string) => {
    // 1. Mark table as available in database and state
    await handleUpdateTableStatus(tableName, 'available');
    
    // 2. If there is an active pending order for this table, cancel/delete it in the database
    const pendingOrder = orders.find((o) => o.tableNumber === tableName && (o.status === 'pending' || o.status === 'open'));
    if (pendingOrder && pendingOrder.id) {
      if (window.electronAPI) {
        await window.electronAPI.updateOrder(pendingOrder.id, {
          ...pendingOrder,
          status: 'cancelled',
        });
        const ords = await window.electronAPI.getOrders();
        setOrders(ords);
      }
    }
  };

  // Add Menu Item Handler
  const handleAddMenuItem = (newItemData: Omit<MenuItem, 'id'>) => {
    const createdItem: MenuItem = {
      ...newItemData,
      id: `m-${Date.now()}`,
    };
    setMenuItems((prev) => {
      const updated = [...prev, createdItem];
      localStorage.setItem('desktop_menu_items', JSON.stringify(updated));
      if (window.electronAPI?.saveMenuItems) {
        window.electronAPI.saveMenuItems(updated);
      }
      return updated;
    });
  };

  // Load Data on Startup & Sync Tables from Cloud API with Offline Persistence
  useEffect(() => {
    async function loadInitialData() {
      // 1. Load cached offline data from localStorage for fast initial render
      try {
        const cachedTables = localStorage.getItem('desktop_tables');
        if (cachedTables) {
          const loadedTables = JSON.parse(cachedTables);
          if (loadedTables.length > 0) setTables(loadedTables);
        }

        const cachedMenuItems = localStorage.getItem('desktop_menu_items');
        if (cachedMenuItems) {
          const loadedMenuItems = JSON.parse(cachedMenuItems);
          if (loadedMenuItems.length > 0) setMenuItems(loadedMenuItems);
        }
      } catch (e) {
        console.warn('Failed to parse cached offline data:', e);
      }

      // 2. Load persisted data from electron main process (file-backed DB)
      if (window.electronAPI) {
        try {
          const [tbls, menus, ords, pConfig, lStatus, sStatus] = await Promise.all([
            window.electronAPI.getTables(),
            window.electronAPI.getMenuItems(),
            window.electronAPI.getOrders(),
            window.electronAPI.getPrinterConfig(),
            window.electronAPI.getLicenseStatus(),
            window.electronAPI.getSyncStatus(),
          ]);

          if (tbls && tbls.length > 0) setTables(tbls);
          if (menus && menus.length > 0) setMenuItems(menus);
          setOrders(ords);
          setPrinterConfig(pConfig);
          setLicenseStatus(lStatus);
          setSyncStatus(sStatus);

          console.log('[App] Loaded from local DB — tables:', tbls?.length, 'menus:', menus?.length, 'orders:', ords?.length);
          console.log('[App] Loaded orders details:', (ords || []).slice(0, 10).map(o => `ID:${o.id}, Table:${o.tableNumber}, Status:${o.status}`));
          if (tbls && tbls.length > 0 && ords && ords.length > 0) {
            setIsInitialLoadComplete(true);
          }
        } catch (e) {
          console.error('[App] Error loading initial data from electronAPI:', e);
        } finally {
          setInitialDataLoaded(true);
        }
      } else {
        setInitialDataLoaded(true);
        setIsInitialLoadComplete(true);
      }
    }

    loadInitialData();
  }, []);

  // Synchronize open bills in the tab header with occupied tables on startup
  const isInitialTabsSyncRef = useRef(false);
  useEffect(() => {
    if (isInitialLoadComplete && tables.length > 0 && !isInitialTabsSyncRef.current) {
      isInitialTabsSyncRef.current = true;
      const occupiedTables = tables.filter((t) => t.status === 'occupied');
      if (occupiedTables.length > 0) {
        const restoredTabs: TabItem[] = occupiedTables.map((t) => {
          const pendingOrder = orders.find((o) => o.tableNumber === t.name && (o.status === 'pending' || o.status === 'open'));
          return {
            id: `tab-occupied-${t.id}`,
            title: `Bill (${t.name})`,
            selectedTable: t.name,
            initialPendingOrder: pendingOrder,
          };
        });
        // Append a default takeaway tab
        restoredTabs.push({ id: 'tab-default', title: 'Quick Bill #1', selectedTable: 'Takeaway' });
        setTabs(restoredTabs);
        setActiveTabId(restoredTabs[0].id);
        setSelectedTable(restoredTabs[0].selectedTable || 'Takeaway');
      }
    }
  }, [isInitialLoadComplete, tables, orders]);

  // Fetch initial data from cloud on auth change
  useEffect(() => {
    if (!authUser) return;
    syncWithCloudServer(authUser);
  }, [authUser]);

  // Network online/offline detection
  useEffect(() => {
    const handleOnline = () => {
      setSyncStatus((prev) => ({ ...prev, isOnline: true }));
      if (window.electronAPI?.toggleOnlineStatus) {
        window.electronAPI.toggleOnlineStatus(true);
      }
      if (authUser) syncWithCloudServer(authUser);
    };
    const handleOffline = () => {
      setSyncStatus((prev) => ({ ...prev, isOnline: false, mongoDbConnectionStatus: 'offline' }));
      if (window.electronAPI?.toggleOnlineStatus) {
        window.electronAPI.toggleOnlineStatus(false);
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [authUser]);

  // Listen for background sync completions pushed from main process
  useEffect(() => {
    if (!window.electronAPI?.onSyncDataUpdated) return;
    const unsubscribe = window.electronAPI.onSyncDataUpdated((data) => {
      console.log('[App] Background sync data-updated event received:', data.syncedAt);
      if (data.tables && data.tables.length > 0) setTables(data.tables);
      if (data.menuItems && data.menuItems.length > 0) setMenuItems(data.menuItems);
      setSyncStatus((prev) => ({
        ...prev,
        lastSyncedAt: data.syncedAt,
        pendingQueueCount: 0,
        mongoDbConnectionStatus: 'connected',
      }));
    });
    return unsubscribe;
  }, []);

  // Listen for subscription expired events pushed from main process when any API returns 402
  useEffect(() => {
    if (!window.electronAPI?.onSubscriptionExpired) return;
    const unsubscribe = window.electronAPI.onSubscriptionExpired(() => {
      console.warn('[App] 402 Subscription Expired event received from main process! Locking studio screen.');
      localStorage.setItem('desktop_subscription_expired', 'true');
      setLicenseStatus((prev) => ({
        ...prev,
        daysRemaining: 0,
        statusText: 'Subscription Expired',
      }));
    });
    return unsubscribe;
  }, []);

  // Unique categories list
  const categories = Array.from(new Set(menuItems.map((item) => item.category)));

  useEffect(() => {
    if (categories.length > 0 && (selectedCategory === '' || selectedCategory === 'All' || !categories.includes(selectedCategory))) {
      setSelectedCategory(categories[0]);
    }
  }, [categories, selectedCategory]);

  // Handlers for Workbench Tabs
  const handleNewTab = () => {
    const newId = `tab-${Date.now()}`;
    const newTab: TabItem = {
      id: newId,
      title: `Billing Tab #${tabs.length + 1}`,
      selectedTable: 'Takeaway',
    };
    setTabs([...tabs, newTab]);
    setActiveTabId(newId);
  };

  const handleCloseTab = (id: string) => {
    if (tabs.length === 1) return; // Keep at least one tab
    const nextTabs = tabs.filter((t) => t.id !== id);
    setTabs(nextTabs);
    if (activeTabId === id) {
      setActiveTabId(nextTabs[nextTabs.length - 1].id);
    }
  };

  const handleSelectTakeaway = (order: Order) => {
    setSelectedTable('Takeaway');
    setActiveView('pos');
    const tabId = `tab-takeaway-${order.id}`;
    const existing = tabs.find((t) => t.id === tabId);
    if (existing) {
      setActiveTabId(existing.id);
    } else {
      setTabs((prev) => [
        {
          id: tabId,
          title: `Quick Bill (#${order.id.slice(-4).toUpperCase()})`,
          selectedTable: 'Takeaway',
          initialPendingOrder: order,
        },
        ...prev,
      ]);
      setActiveTabId(tabId);
    }
  };

  // ─── Table Status Helper ────────────────────────────────────────────────
  /**
   * Update a table's status both in React state and in the persistent DB.
   * Accepts table name OR id — looks up the table if a name is given.
   */
  const handleUpdateTableStatus = async (
    tableIdentifier: string,
    status: TableArea['status']
  ) => {
    setTables((prev) => {
      const updated = prev.map((t) =>
        t.id === tableIdentifier || t.name === tableIdentifier
          ? { ...t, status }
          : t
      );
      // Persist to DB
      const target = updated.find(
        (t) => t.id === tableIdentifier || t.name === tableIdentifier
      );
      if (target && window.electronAPI?.updateTableStatus) {
        window.electronAPI.updateTableStatus(target.id, status).catch(console.warn);
      }
      return updated;
    });
  };

  const handlePrintReceipt = async (order: Order) => {
    setOrders((prev) => {
      // Remove any pending order for this table or this order ID, then add the paid order
      const filtered = prev.filter(
        (o) =>
          o.id !== order.id &&
          !(o.tableNumber === order.tableNumber && (o.status === 'pending' || o.status === 'open'))
      );
      return [order, ...filtered];
    });

    // Mark the table as dirty after bill is paid
    if (order.tableNumber) {
      await handleUpdateTableStatus(order.tableNumber, 'dirty');
    }
    if (window.electronAPI) {
      const res = await window.electronAPI.printReceipt(order);
      console.log('Printer result:', res);
      const updatedSync = await window.electronAPI.getSyncStatus();
      setSyncStatus(updatedSync);
    }
  };

  const handlePrintKOT = async (items: OrderItem[], table?: string, customer?: string, notes?: string) => {
    const kotData = {
      id: `KOT-${Math.floor(1000 + Math.random() * 9000)}`,
      tableNumber: table || 'Takeaway',
      customerName: customer,
      items,
      notes,
      createdAt: new Date().toISOString(),
    };
    if (window.electronAPI) {
      const res = await window.electronAPI.printKOT(kotData);
      console.log('KOT Print Result:', res);
    }
    return kotData;
  };

  const handleHoldBill = async (items: OrderItem[], table?: string, customer?: string, notes?: string, orderId?: string) => {
    // 1. Only print items that have not yet been sent to the kitchen
    const unsentItems = items.filter(i => !i.sentToKitchen);
    if (unsentItems.length > 0) {
      await handlePrintKOT(unsentItems, table, customer, notes);
    }

    // 2. Auto-mark table as occupied
    if (table && table !== 'Takeaway') {
      await handleUpdateTableStatus(table, 'occupied');
    }

    // 3. Save or update the pending order in the database
    if (items.length > 0) {
      const existingPending = orderId 
        ? orders.find((o) => o.id === orderId)
        : (table && table !== 'Takeaway'
            ? orders.find((o) => o.tableNumber === table && (o.status === 'pending' || o.status === 'open'))
            : undefined);
      
      const subtotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
      const tax = subtotal * 0.05;
      
      // All items being saved/updated are now marked as sent to kitchen
      const markedItems = items.map(i => ({ ...i, sentToKitchen: true }));
      const orderPayload = {
        tableNumber: table || 'Takeaway',
        customerName: customer || 'Walk-in Guest',
        customerPhone: '',
        items: markedItems,
        subtotal,
        tax,
        discount: 0,
        total: Math.round(subtotal + tax),
        paymentMethod: 'cash' as const,
        status: 'pending' as const,
      };

      if (window.electronAPI) {
        try {
          let raw: any;
          if (existingPending && existingPending.id && /^[0-9a-fA-F]{24}$/.test(existingPending.id)) {
            raw = await window.electronAPI.updateOrder(existingPending.id, orderPayload);
          } else {
            raw = await window.electronAPI.createOrder(orderPayload);
          }

          const saved: Order = {
            ...orderPayload,
            id: raw?._id || raw?.id || existingPending?.id || `PEND-${Date.now()}`,
            createdAt: raw?.createdAt || new Date().toISOString(),
            synced: raw?.synced ?? false,
          };

          setOrders((prev) => {
            // Replace the existing one in state or prepend
            const filtered = prev.filter((o) => o.id !== saved.id);
            return [saved, ...filtered];
          });
        } catch (err) {
          console.error('[App] Failed to save/update order:', err);
        }
      } else {
        const localPending = {
          ...orderPayload,
          id: existingPending?.id || `PEND-${Date.now()}`,
          createdAt: new Date().toISOString(),
          synced: false,
        };
        setOrders((prev) => {
          const filtered = prev.filter((o) => o.id !== localPending.id);
          return [localPending, ...filtered];
        });
      }
    }
  };

  const handleToggleOnline = async () => {
    if (window.electronAPI) {
      const updated = await window.electronAPI.toggleOnlineStatus(!syncStatus.isOnline);
      setSyncStatus(updated);
    } else {
      setSyncStatus((prev) => ({ ...prev, isOnline: !prev.isOnline }));
    }
  };

  const handleTriggerSync = async () => {
    if (window.electronAPI) {
      const res = await window.electronAPI.triggerManualSync();
      const updatedSync = await window.electronAPI.getSyncStatus();
      setSyncStatus(updatedSync);
      const [tbls, ords] = await Promise.all([
        window.electronAPI.getTables(),
        window.electronAPI.getOrders(),
      ]);
      if (tbls && tbls.length > 0) setTables(tbls);
      setOrders(ords);
      console.log('[App] Manual sync orders details:', (ords || []).slice(0, 10).map(o => `ID:${o.id}, Table:${o.tableNumber}, Status:${o.status}`));
      setIsInitialLoadComplete(true);
      return res;
    }
    return { success: true, syncedCount: 1, message: 'Mock Sync Triggered' };
  };

  const handleUpdatePrinterConfig = async (newConfig: Partial<PrinterConfig>) => {
    if (window.electronAPI) {
      const updated = await window.electronAPI.updatePrinterConfig(newConfig);
      setPrinterConfig(updated);
    } else {
      setPrinterConfig((prev) => ({ ...prev, ...newConfig }));
    }
  };

  const handleActivateLicense = async (key: string) => {
    if (window.electronAPI) {
      const res = await window.electronAPI.activateLicense(key);
      if (res.license) setLicenseStatus(res.license);
      return res;
    }
    return { success: true, message: 'Mock License Key Activated' };
  };

  const handleOpenBulkTables = () => {
    setActiveView('tables');
    setTableMode('bulk');
  };

  const isSubscriptionExpired =
    licenseStatus.daysRemaining <= 0 ||
    new Date(licenseStatus.expiresAt).getTime() < Date.now() ||
    !licenseStatus.isActivated ||
    localStorage.getItem('desktop_subscription_expired') === 'true';

  return (
    <div className="flex flex-col h-screen w-screen bg-vscode-editor text-vscode-text overflow-hidden select-none relative">
      {/* Authentication & Subscription Lock Gate */}
      {(!authUser || isSubscriptionExpired) && (
        <AuthLockScreen
          onAuthenticate={handleAuthenticate}
          isSubscriptionExpired={isSubscriptionExpired}
        />
      )}

      {/* Main Studio Workbench Header (Next.js layout style) */}
      <div className="flex-1 flex overflow-hidden">
        {/* Activity Bar (Far Left) */}
        <ActivityBar
          activeView={activeView}
          setActiveView={(view) => {
            setActiveView(view);
            if (view === 'tables') setTableMode('floormap');
          }}
          pendingSyncCount={syncStatus.pendingQueueCount}
          authUser={authUser}
          onLogout={handleLogout}
          onOpenBulkTables={handleOpenBulkTables}
          onOpenAddMenuItemModal={() => setIsAddMenuItemModalOpen(true)}
        />

        {/* Sidebar Explorer (Collapsible) */}
        {activeView === 'pos' && (
          <Sidebar
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            tables={tables}
            selectedTable={selectedTable}
            onSelectTable={(tableNo) => {
              setSelectedTable(tableNo);
              if (tableNo === 'Takeaway') {
                const takeawayNums = tabs
                  .filter((t) => t.selectedTable === 'Takeaway')
                  .map((t) => {
                    const match = t.title.match(/#(\d+)/);
                    return match ? parseInt(match[1], 10) : 1;
                  });
                const nextNum = takeawayNums.length > 0 ? Math.max(...takeawayNums) + 1 : 1;
                const newId = `tab-takeaway-${Date.now()}`;
                setTabs((prev) => [
                  { 
                    id: newId, 
                    title: `Quick Bill #${nextNum}`, 
                    selectedTable: 'Takeaway',
                  },
                  ...prev,
                ]);
                setActiveTabId(newId);
              } else {
                // Open new or select tab with this table (do not overwrite active tab)
                const existing = tabs.find((t) => t.selectedTable === tableNo);
                if (existing) {
                  setActiveTabId(existing.id);
                } else {
                  const newId = `tab-${Date.now()}`;
                  const pendingOrder = orders.find((o) => o.tableNumber === tableNo && (o.status === 'pending' || o.status === 'open'));
                  setTabs((prev) => [
                    { 
                      id: newId, 
                      title: `Bill (${tableNo})`, 
                      selectedTable: tableNo,
                      initialPendingOrder: pendingOrder 
                    },
                    ...prev,
                  ]);
                  setActiveTabId(newId);
                }
              }
            }}
            takeawayOrders={orders.filter((o) => (!o.tableNumber || o.tableNumber === '' || o.tableNumber === 'Takeaway') && (o.status === 'pending' || o.status === 'open'))}
            activeTabId={activeTabId}
            onSelectTakeaway={handleSelectTakeaway}
            openCommandPalette={() => setIsCommandPaletteOpen(true)}
            onOpenAddMenuItemModal={() => setIsAddMenuItemModalOpen(true)}
            onOpenBulkTables={handleOpenBulkTables}
            onUpdateTableStatus={handleUpdateTableStatus}
          />
        )}

        {/* Central View Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {activeView === 'pos' && (
            <TabbedWorkbench
              tabs={tabs}
              activeTabId={activeTabId}
              onSelectTab={(id) => {
                setActiveTabId(id);
                const targetTab = tabs.find((t) => t.id === id);
                if (targetTab?.selectedTable) {
                  setSelectedTable(targetTab.selectedTable);
                }
              }}
              onCloseTab={handleCloseTab}
              onNewTab={handleNewTab}
              menuItems={menuItems}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onPrintReceipt={handlePrintReceipt}
              onHoldBill={handleHoldBill}
              authUser={authUser}
              onOpenAddMenuItemModal={() => setIsAddMenuItemModalOpen(true)}
              pendingOrders={orders.filter((o) => o.status === 'pending' || o.status === 'open')}
              tables={tables}
              onUpdateTableStatus={handleUpdateTableStatus}
            />
          )}

          {activeView === 'tables' && (
            <TablesFloorMapView
              tables={tables}
              initialMode={tableMode}
              onUpdateTableStatus={handleUpdateTableStatus}
              activeTableOrders={activeTableOrders}
              onCleanTable={handleCleanTable}
              onOpenTableBill={(tableName, autoPayment) => {
                setSelectedTable(tableName);
                setActiveView('pos');
                // Open new or select tab with this table
                const existing = tabs.find((t) => t.selectedTable === tableName);
                if (existing) {
                  setTabs((prev) =>
                    prev.map((t) =>
                      t.id === existing.id
                        ? { ...t, autoOpenPayment: autoPayment || false }
                        : t
                    )
                  );
                  setActiveTabId(existing.id);
                } else {
                  const newId = `tab-${Date.now()}`;
                  const pendingOrder = orders.find((o) => o.tableNumber === tableName && (o.status === 'pending' || o.status === 'open'));
                  setTabs((prev) => [
                    { 
                      id: newId, 
                      title: `Bill (${tableName})`, 
                      selectedTable: tableName,
                      initialPendingOrder: pendingOrder,
                      autoOpenPayment: autoPayment || false
                    },
                    ...prev,
                  ]);
                  setActiveTabId(newId);
                }
              }}
              onAddTable={(newTable) => {
                const created: TableArea = {
                  ...newTable,
                  id: `t-${Date.now()}`,
                  status: 'available',
                };
                const newTables = [...tables, created];
                setTables(newTables);
                if (window.electronAPI?.saveTables) {
                  window.electronAPI.saveTables(newTables).catch(err => console.error(err));
                }
              }}
              onBulkAddTables={async (bulkTables) => {
                const createdList: TableArea[] = bulkTables.map((t, idx) => ({
                  ...t,
                  id: `t-${Date.now()}-${idx}`,
                  status: 'available',
                }));
                const newTables = [...tables, ...createdList];
                setTables(newTables);
                if (window.electronAPI?.bulkAddTables) {
                  const updated = await window.electronAPI.bulkAddTables(createdList).catch(err => console.error(err));
                  if (updated) setTables(updated);
                } else if (window.electronAPI?.saveTables) {
                  const updated = await window.electronAPI.saveTables(createdList).catch(err => console.error(err));
                  if (updated) setTables(updated);
                }
              }}
              onDeleteTable={async (id) => {
                const newTables = tables.filter((t) => t.id !== id);
                setTables(newTables);
                if (window.electronAPI?.deleteTableDirect) {
                  await window.electronAPI.deleteTableDirect(id).catch(err => console.error(err));
                } else if (window.electronAPI?.deleteTable) {
                  await window.electronAPI.deleteTable(id).catch(err => console.error(err));
                }
              }}
              onEditTable={async (id, updated) => {
                const newTables = tables.map((t) =>
                  t.id === id ? { ...t, ...updated } : t
                );
                setTables(newTables);
                if (window.electronAPI?.updateTable) {
                  await window.electronAPI.updateTable({ id, data: updated }).catch(err => console.error(err));
                }
              }}
              onBulkDeleteTables={async (ids) => {
                const newTables = tables.filter((t) => !ids.includes(t.id));
                setTables(newTables);
                if (window.electronAPI?.bulkDeleteTables) {
                  await window.electronAPI.bulkDeleteTables(ids).catch(err => console.error(err));
                }
              }}
            />
          )}

          {activeView === 'history' && (
            <OrdersHistoryView orders={orders} onReprintReceipt={handlePrintReceipt} />
          )}

          {activeView === 'dashboard' && (
            <DashboardView
              orders={orders}
              tables={tables}
              menuItems={menuItems}
              onNavigate={(view) => setActiveView(view as ActivityView)}
              isOnline={syncStatus.mongoDbConnectionStatus === 'connected'}
            />
          )}

          {activeView === 'attendance' && (
            <AttendanceView />
          )}

          {activeView === 'salary' && (
            <SalaryView />
          )}

          {activeView === 'hardware' && (
            <HardwareManagerView
              printerConfig={printerConfig}
              onUpdateConfig={handleUpdatePrinterConfig}
              onPrintTestReceipt={handlePrintReceipt}
            />
          )}

          {activeView === 'licensing' && (
            <LicenseView
              licenseStatus={licenseStatus}
              onActivateKey={handleActivateLicense}
              onExpireSubscription={() => {
                setLicenseStatus(prev => ({
                  ...prev,
                  daysRemaining: 0,
                  isActivated: false,
                  statusText: 'Expired - Please renew plan',
                }));
              }}
              onRenewSubscription={() => {
                setLicenseStatus(prev => ({
                  ...prev,
                  daysRemaining: 365,
                  isActivated: true,
                  expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
                  statusText: 'Active & Verified',
                }));
              }}
            />
          )}

          {activeView === 'profile' && (
            <GeneralProfileView />
          )}



          {activeView === 'theme' && (
            <ThemeSettingsView
              currentTheme={currentTheme}
              onSelectTheme={(theme) => setCurrentTheme(theme)}
            />
          )}
        </div>
      </div>

      {/* Command Palette Overlay (Cmd+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        menuItems={menuItems}
        onSelectAction={(action, payload) => {
          if (action === 'new_tab') handleNewTab();
          else if (action === 'trigger_sync') handleTriggerSync();
          else if (action === 'view_hardware') setActiveView('hardware');
          else if (action === 'view_license') setActiveView('licensing');
          else if (action === 'view_profile') setActiveView('profile');
          else if (action === 'view_theme') setActiveView('theme');
        }}
      />

      {/* Add New Menu Item Modal */}
      <AddMenuItemModal
        isOpen={isAddMenuItemModalOpen}
        onClose={() => setIsAddMenuItemModalOpen(false)}
        onAddMenuItem={handleAddMenuItem}
        existingCategories={categories}
      />

      {/* IDE Status Bar (Bottom) */}
      <StatusBar
        syncStatus={syncStatus}
        printerConfig={printerConfig}
        licenseStatus={licenseStatus}
        onOpenPrinterView={() => setActiveView('hardware')}
        onOpenLicenseView={() => setActiveView('licensing')}
        authUser={authUser}
      />
    </div>
  );
}

export default App;
