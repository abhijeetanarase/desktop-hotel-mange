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
    if (user.token) {
      localStorage.setItem('desktop_auth_token', user.token);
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

  const [activeView, setActiveView] = useState<ActivityView>('tables');
  const [tableMode, setTableMode] = useState<'floormap' | 'bulk'>('floormap');
  const [currentTheme, setCurrentTheme] = useState<AppTheme>('vscode-high-contrast');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedTable, setSelectedTable] = useState<string>('T-01');
  const [autoOpenPayment, setAutoOpenPayment] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isAddMenuItemModalOpen, setIsAddMenuItemModalOpen] = useState<boolean>(false);

  // Dynamically Apply Theme CSS Variables to documentElement
  useEffect(() => {
    const vars = THEME_VARIABLES[currentTheme];
    if (vars) {
      Object.entries(vars).forEach(([key, val]) => {
        document.documentElement.style.setProperty(key, val);
      });
    }
  }, [currentTheme]);

  // Workbench Tabs state
  const [tabs, setTabs] = useState<TabItem[]>([
    { id: 'tab-1', title: 'Billing Tab #1', selectedTable: 'Takeaway' },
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

  // Table active orders state map (tableNumber -> items, customer details, sent KOT tracking)
  const [activeTableOrders, setActiveTableOrders] = useState<Record<string, { items: OrderItem[]; customerName?: string; customerPhone?: string; sentKotItems?: Record<string, number>; kotCount?: number }>>(() => {
    try {
      const saved = localStorage.getItem('desktop_active_table_orders');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      'T-01': {
        customerName: 'Rahul Sharma',
        items: [
          { id: 'oi-1', productId: 'm1', name: 'Paneer Butter Masala', quantity: 1, price: 280 },
          { id: 'oi-2', productId: 'm3', name: 'Butter Naan', quantity: 3, price: 50 },
        ],
        sentKotItems: { 'm1': 1, 'm3': 3 },
        kotCount: 1,
      },
    };
  });

  const [tables, setTables] = useState<TableArea[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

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
    daysRemaining: 528,
    tenantName: 'Royal Palace Grand Hotel & Restaurant',
    offlineGracePeriodDays: 30,
    statusText: 'Active & Verified (Offline Signature Valid)',
  });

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
      const updatedStatus = await window.electronAPI.getSyncStatus();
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
  const handleSaveTableOrder = (
    tableNumber: string,
    items: OrderItem[],
    customerName?: string,
    customerPhone?: string,
    sentKotItems?: Record<string, number>,
    kotCount?: number
  ) => {
    if (!tableNumber || tableNumber === 'Takeaway' || tableNumber === 'Quick Counter') return;

    setActiveTableOrders((prev) => {
      const prevOrder = prev[tableNumber];
      const updated = {
        ...prev,
        [tableNumber]: {
          items,
          customerName,
          customerPhone,
          sentKotItems: sentKotItems !== undefined ? sentKotItems : prevOrder?.sentKotItems,
          kotCount: kotCount !== undefined ? kotCount : prevOrder?.kotCount,
        },
      };
      localStorage.setItem('desktop_active_table_orders', JSON.stringify(updated));
      return updated;
    });

    if (items.length > 0) {
      setTables((prev) => {
        const updated = prev.map((t) => (t.name === tableNumber ? { ...t, status: 'occupied' as const } : t));
        localStorage.setItem('desktop_tables', JSON.stringify(updated));
        if (window.electronAPI?.saveTables) window.electronAPI.saveTables(updated);
        return updated;
      });
    }
  };

  const handleOrderCompleted = (tableNumber?: string) => {
    if (!tableNumber || tableNumber === 'Takeaway' || tableNumber === 'Quick Counter') return;

    setActiveTableOrders((prev) => {
      const updated = { ...prev };
      delete updated[tableNumber];
      localStorage.setItem('desktop_active_table_orders', JSON.stringify(updated));
      return updated;
    });

    setTables((prev) => {
      const updated = prev.map((t) => (t.name === tableNumber ? { ...t, status: 'available' as const } : t));
      localStorage.setItem('desktop_tables', JSON.stringify(updated));
      if (window.electronAPI?.saveTables) window.electronAPI.saveTables(updated);
      return updated;
    });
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
        } catch (e) {
          console.error('[App] Error loading initial data from electronAPI:', e);
        }
      }
    }

    loadInitialData();
  }, []);

  // Auto-sync with cloud on auth change and every 60 seconds
  useEffect(() => {
    if (!authUser) return;
    syncWithCloudServer(authUser);
    const intervalId = setInterval(() => syncWithCloudServer(authUser), 60000);
    return () => clearInterval(intervalId);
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

  // Unique categories list
  const categories = Array.from(new Set(menuItems.map((item) => item.category)));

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

  const handlePrintReceipt = async (order: Order) => {
    setOrders((prev) => [order, ...prev]);
    if (window.electronAPI) {
      const res = await window.electronAPI.printReceipt(order);
      console.log('Printer result:', res);
      // Refresh sync status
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

  const handleHoldBill = (items: OrderItem[], table?: string, customer?: string, notes?: string) => {
    handlePrintKOT(items, table, customer, notes);
    if (table) {
      handleSaveTableOrder(table, items, customer);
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
      const ords = await window.electronAPI.getOrders();
      setOrders(ords);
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

  return (
    <div className="flex flex-col h-screen w-screen bg-vscode-editor text-vscode-text overflow-hidden select-none relative">
      {/* Authentication Lock Gate */}
      {!authUser && (
        <AuthLockScreen onAuthenticate={handleAuthenticate} />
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
              setAutoOpenPayment(false);
              // Update active tab title
              setTabs((prev) =>
                prev.map((t) =>
                  t.id === activeTabId
                    ? { ...t, title: `Bill (${tableNo})`, selectedTable: tableNo }
                    : t
                )
              );
            }}
            heldBillsCount={Object.keys(activeTableOrders).length}
            openCommandPalette={() => setIsCommandPaletteOpen(true)}
            onOpenAddMenuItemModal={() => setIsAddMenuItemModalOpen(true)}
            onOpenBulkTables={handleOpenBulkTables}
          />
        )}

        {/* Central View Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {activeView === 'pos' && (
            <TabbedWorkbench
              tabs={tabs}
              activeTabId={activeTabId}
              onSelectTab={(tabId) => {
                setActiveTabId(tabId);
                setAutoOpenPayment(false);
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
              activeTableOrders={activeTableOrders}
              onSaveTableOrder={handleSaveTableOrder}
              onOrderCompleted={handleOrderCompleted}
              autoOpenPayment={autoOpenPayment}
            />
          )}

          {activeView === 'tables' && (
            <TablesFloorMapView
              tables={tables}
              initialMode={tableMode}
              activeTableOrders={activeTableOrders}
              onCleanTable={handleOrderCompleted}
              onOpenTableBill={(tableName, autoPayment = false) => {
                setSelectedTable(tableName);
                setAutoOpenPayment(autoPayment);
                setActiveView('pos');
                // Open new or select tab with this table
                const existing = tabs.find((t) => t.selectedTable === tableName);
                if (existing) {
                  setActiveTabId(existing.id);
                } else {
                  const newId = `tab-${Date.now()}`;
                  setTabs((prev) => [
                    ...prev,
                    { id: newId, title: `Bill (${tableName})`, selectedTable: tableName },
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
                // IMPORTANT: Side effects (IPC) must NOT be inside setTables updater.
                // React Strict Mode calls updater functions twice — putting IPC inside
                // would cause every operation to fire twice.
                const newTables = [...tables, created];
                setTables(newTables);
                if (window.electronAPI?.saveTables) {
                  window.electronAPI.saveTables(newTables).then(() => {
                    debouncedSync(authUser);
                  });
                }
              }}
              onBulkAddTables={(bulkTables) => {
                const createdList: TableArea[] = bulkTables.map((t, idx) => ({
                  ...t,
                  id: `t-${Date.now()}-${idx}`,
                  status: 'available',
                }));
                const newTables = [...tables, ...createdList];
                setTables(newTables);
                if (window.electronAPI?.saveTables) {
                  window.electronAPI.saveTables(newTables).then(() => {
                    debouncedSync(authUser);
                  });
                }
              }}
              onDeleteTable={(id) => {
                const newTables = tables.filter((t) => t.id !== id);
                setTables(newTables);
                if (window.electronAPI?.saveTables) {
                  window.electronAPI.saveTables(newTables).then(() => {
                    debouncedSync(authUser);
                  });
                }
              }}
            />
          )}

          {activeView === 'history' && (
            <OrdersHistoryView orders={orders} onReprintReceipt={handlePrintReceipt} />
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
            />
          )}

          {activeView === 'sync' && (
            <SyncStatusView
              syncStatus={syncStatus}
              onToggleOnline={handleToggleOnline}
              onTriggerSync={handleTriggerSync}
            />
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
        onToggleOnline={handleToggleOnline}
        onOpenSyncView={() => setActiveView('sync')}
        onOpenPrinterView={() => setActiveView('hardware')}
        onOpenLicenseView={() => setActiveView('licensing')}
        authUser={authUser}
      />
    </div>
  );
}

export default App;
