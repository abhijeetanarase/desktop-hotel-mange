import React, { useState, useCallback, useEffect } from 'react';
import { X, Plus, Receipt, LogIn } from 'lucide-react';
import { BillingTab } from '../pos/BillingTab';
import { MenuItem, OrderItem, Order, TableArea } from '../../types/electron';

export interface TabItem {
  id: string;
  title: string;
  selectedTable?: string;
  /** Populated when opening an occupied table — pre-loads cart with items marked sentToKitchen */
  initialPendingOrder?: Order;
  autoOpenPayment?: boolean;
}

interface TabbedWorkbenchProps {
  tabs: TabItem[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  menuItems: MenuItem[];
  selectedCategory: string;
  onSelectCategory?: (category: string) => void;
  onPrintReceipt: (order: Order) => void;
  onHoldBill: (items: OrderItem[], table?: string, customer?: string, notes?: string, orderId?: string) => void;
  authUser?: { email: string; name: string; role: string; restaurantName: string } | null;
  onOpenAddMenuItemModal?: () => void;
  /** Pending orders (KOT sent, bill not yet paid) — shown as badge in tab bar */
  pendingOrders?: Order[];
  tables: TableArea[];
  onUpdateTableStatus?: (identifier: string, status: TableArea['status']) => void;
}

export const TabbedWorkbench: React.FC<TabbedWorkbenchProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  menuItems,
  selectedCategory,
  onSelectCategory,
  onPrintReceipt,
  onHoldBill,
  authUser,
  onOpenAddMenuItemModal,
  pendingOrders = [],
  tables,
  onUpdateTableStatus,
}) => {
  // Per-tab persistent cart state keyed by tab ID
  const [tabCarts, setTabCarts] = useState<Record<string, OrderItem[]>>({});

  const getCartForTab = (tabId: string): OrderItem[] => tabCarts[tabId] ?? [];

  const setCartForTab = useCallback((tabId: string, items: OrderItem[]) => {
    setTabCarts((prev) => ({ ...prev, [tabId]: items }));
  }, []);

  // When a tab is closed, clean up its cart
  const handleCloseTab = (tabId: string) => {
    setTabCarts((prev) => {
      const next = { ...prev };
      delete next[tabId];
      return next;
    });
    onCloseTab(tabId);
  };

  /**
   * Reactively populate/update the cart with items already sent to the kitchen
   * whenever tabs or pendingOrders changes.
   */
  useEffect(() => {
    console.log(
      '[TabbedWorkbench] Syncing tabs to pending orders. Tabs:',
      tabs.map((t) => `${t.title}:${t.selectedTable}`),
      'PendingOrders:',
      pendingOrders.map((o) => `${o.tableNumber}:${o.status}`)
    );
    tabs.forEach((tab) => {
      if (tab.selectedTable) {
        let pendingOrder: Order | undefined;
        if (tab.selectedTable === 'Takeaway') {
          if (tab.id.startsWith('tab-takeaway-')) {
            const orderId = tab.id.replace('tab-takeaway-', '');
            pendingOrder = pendingOrders.find((o) => o.id === orderId);
          } else if (tab.initialPendingOrder) {
            pendingOrder = pendingOrders.find((o) => o.id === tab.initialPendingOrder?.id);
          }
        } else {
          const table = tables.find((t) => t.name === tab.selectedTable);
          const tableStatus = table?.status;
          pendingOrder = tableStatus === 'available'
            ? undefined
            : pendingOrders.find((o) => o.tableNumber === tab.selectedTable);
        }

        console.log(
          `[TabbedWorkbench] Checking table ${tab.selectedTable} (tab ${tab.id}). PendingOrder found:`,
          pendingOrder ? `Yes (${pendingOrder.items?.length || 0} items)` : 'No'
        );
        if (pendingOrder) {
          setTabCarts((prev) => {
            const currentCart = prev[tab.id] || [];
            // Format DB items with sentToKitchen=true so they are marked as kitchen-printed
            const dbKitchenItems: OrderItem[] = (pendingOrder.items || []).map((item: any) => {
              // Populate from populating menu_item_id or plain field
              const name = item.menu_item_id?.name || item.name || 'Menu Item';
              const productId = item.menu_item_id?._id || item.menu_item_id?.id || item.productId || item.menu_item_id;
              return {
                id: item._id || item.id || `db-item-${productId}-${Math.random().toString(36).slice(2, 5)}`,
                productId,
                name,
                quantity: item.quantity,
                price: item.unit_price || item.price || 0,
                sentToKitchen: true,
              };
            });

            // Retain any new items in the cart (not yet sent to kitchen)
            const localNewItems = currentCart.filter((i) => !i.sentToKitchen);
            const currentKitchenItems = currentCart.filter((i) => i.sentToKitchen);

            // Compare kitchen items to prevent infinite state updates
            const needsUpdate =
              currentKitchenItems.length !== dbKitchenItems.length ||
              dbKitchenItems.some((dbItem) => {
                const match = currentKitchenItems.find((ci) => ci.productId === dbItem.productId);
                return !match || match.quantity !== dbItem.quantity;
              });

            if (needsUpdate) {
              return {
                ...prev,
                [tab.id]: [...dbKitchenItems, ...localNewItems],
              };
            }
            return prev;
          });
        } else {
          // If no pending order exists, remove kitchen items from this tab's cart
          setTabCarts((prev) => {
            const currentCart = prev[tab.id] || [];
            const currentKitchenItems = currentCart.filter((i) => i.sentToKitchen);
            if (currentKitchenItems.length > 0) {
              const localNewItems = currentCart.filter((i) => !i.sentToKitchen);
              return {
                ...prev,
                [tab.id]: localNewItems,
              };
            }
            return prev;
          });
        }
      }
    });
  }, [tabs, pendingOrders, tables]);

  return (
    <div className="flex-1 flex flex-col bg-vscode-editor overflow-hidden">
      {/* VS Code Tab Bar Header */}
      <div className="h-9 bg-vscode-sidebar border-b border-vscode-border flex items-center overflow-x-auto select-none no-scrollbar">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const cart = tabCarts[tab.id] ?? [];
          // Show total items — new items stand out because they don't have sentToKitchen
          const itemCount = cart.reduce((acc, i) => acc + i.quantity, 0);
          const newItemCount = cart.filter((i) => !i.sentToKitchen).reduce((acc, i) => acc + i.quantity, 0);
          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`h-full px-3 flex items-center gap-2 text-xs border-r border-vscode-border cursor-pointer transition-colors group relative flex-shrink-0 ${
                isActive
                  ? 'bg-vscode-editor text-vscode-text font-semibold border-t-2 border-t-vscode-statusbar'
                  : 'bg-vscode-sidebar text-vscode-muted hover:bg-vscode-hover hover:text-vscode-text'
              }`}
            >
              <Receipt size={13} className={isActive ? 'text-vscode-statusbar' : 'text-vscode-muted'} />
              <span>{tab.title}</span>
              {/* Blue badge: total items in cart */}
              {itemCount > 0 && (
                <span className="bg-vscode-statusbar text-white text-[9px] font-black px-1.5 py-0.5 rounded-full min-w-[16px] text-center leading-none">
                  {itemCount}
                </span>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleCloseTab(tab.id);
                }}
                className="p-0.5 rounded text-vscode-muted opacity-60 hover:opacity-100 hover:bg-vscode-hover hover:text-vscode-text"
              >
                <X size={12} />
              </button>
            </div>
          );
        })}

        {/* Right Corner: User Account Badge & Login status */}
        <div className="ml-auto h-full px-3 flex items-center gap-2 border-l border-vscode-border bg-vscode-sidebar">
          {authUser ? (
            <div className="flex items-center font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm animate-pulse" />
            </div>
          ) : (
            <button
              onClick={() => window.electronAPI?.openLoginPortal('http://localhost:3000/auth/login?desktop=true')}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1.5 shadow-sm transition-all"
            >
              <LogIn size={13} />
              <span>Login to Cloud</span>
            </button>
          )}
        </div>
      </div>

      {/* Render ALL tab panels — hidden not unmounted, preserves state across switches */}
      {tabs.map((tab) => (
        <div key={tab.id} className={`flex-1 flex flex-col overflow-hidden ${tab.id === activeTabId ? 'flex' : 'hidden'}`}>
          <BillingTab
            tabId={tab.id}
            tabTitle={tab.title}
            menuItems={menuItems}
            selectedCategory={selectedCategory}
            onSelectCategory={onSelectCategory}
            selectedTable={tab.selectedTable}
            autoOpenPayment={tab.autoOpenPayment}
            onPrintReceipt={onPrintReceipt}
            onHoldBill={onHoldBill}
            cartItems={getCartForTab(tab.id)}
            onCartChange={(items) => setCartForTab(tab.id, items)}
            pendingOrder={pendingOrders.find((o) => o.tableNumber === tab.selectedTable)}
            tableStatus={tables.find((t) => t.name === tab.selectedTable)?.status}
            onUpdateTableStatus={onUpdateTableStatus}
          />
        </div>
      ))}
    </div>
  );
};
