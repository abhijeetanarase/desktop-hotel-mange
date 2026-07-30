import React from 'react';
import { X, Plus, Receipt, LogIn } from 'lucide-react';
import { BillingTab } from '../pos/BillingTab';
import { MenuItem, OrderItem, Order } from '../../types/electron';

export interface TabItem {
  id: string;
  title: string;
  selectedTable?: string;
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
  onHoldBill: (items: OrderItem[], table?: string, customer?: string, notes?: string) => void;
  authUser?: { email: string; name: string; role: string; restaurantName: string } | null;
  onOpenAddMenuItemModal?: () => void;
  activeTableOrders?: Record<string, { items: OrderItem[]; customerName?: string; customerPhone?: string; sentKotItems?: Record<string, number>; kotCount?: number }>;
  onSaveTableOrder?: (tableNumber: string, items: OrderItem[], customerName?: string, customerPhone?: string, sentKotItems?: Record<string, number>, kotCount?: number) => void;
  onOrderCompleted?: (tableNumber?: string) => void;
  autoOpenPayment?: boolean;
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
  activeTableOrders,
  onSaveTableOrder,
  onOrderCompleted,
  autoOpenPayment,
}) => {
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  return (
    <div className="flex-1 flex flex-col bg-vscode-editor overflow-hidden">
      {/* VS Code Tab Bar Header */}
      <div className="h-9 bg-vscode-sidebar border-b border-vscode-border flex items-center overflow-x-auto select-none">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`h-full px-3 flex items-center gap-2 text-xs border-r border-vscode-border cursor-pointer transition-colors group relative ${
                isActive
                  ? 'bg-vscode-editor text-vscode-text font-semibold border-t-2 border-t-vscode-statusbar'
                  : 'bg-vscode-sidebar text-vscode-muted hover:bg-vscode-hover hover:text-vscode-text'
              }`}
            >
              <Receipt size={13} className={isActive ? 'text-vscode-statusbar' : 'text-vscode-muted'} />
              <span>{tab.title}</span>
              {tabs.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  className="p-0.5 rounded text-vscode-muted opacity-60 hover:opacity-100 hover:bg-vscode-hover hover:text-vscode-text"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}

        {/* New Tab Button */}
        <button
          onClick={onNewTab}
          title="New Bill Tab (Cmd+T)"
          className="h-full px-3 flex items-center justify-center text-vscode-muted hover:text-vscode-text hover:bg-vscode-hover transition-colors border-r border-vscode-border"
        >
          <Plus size={15} />
        </button>

        {/* Quick Add Menu Item Button in Tab Bar */}
        {onOpenAddMenuItemModal && (
          <button
            onClick={onOpenAddMenuItemModal}
            title="Add New Menu Item"
            className="h-full px-3 text-[11px] font-bold text-emerald-400 hover:text-white hover:bg-emerald-600/40 flex items-center gap-1.5 transition-colors border-r border-vscode-border"
          >
            <Plus size={13} />
            <span>+ Add Menu Item</span>
          </button>
        )}

        {/* Right Corner: User Account Badge & Login status */}
        <div className="ml-auto h-full px-3 flex items-center gap-2 border-l border-vscode-border bg-vscode-sidebar">
          {authUser ? (
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm animate-pulse" />
              <span className="font-bold text-vscode-text">{authUser.name}</span>
              <span className="text-vscode-muted text-[10px]">({authUser.restaurantName})</span>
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

      {/* Workbench Tab Content Body */}
      {activeTab && (
        <BillingTab
          key={activeTab.id}
          tabId={activeTab.id}
          tabTitle={activeTab.title}
          menuItems={menuItems}
          selectedCategory={selectedCategory}
          onSelectCategory={onSelectCategory}
          selectedTable={activeTab.selectedTable}
          autoOpenPayment={autoOpenPayment}
          onPrintReceipt={onPrintReceipt}
          onHoldBill={onHoldBill}
          onOpenAddMenuItemModal={onOpenAddMenuItemModal}
          activeTableOrders={activeTableOrders}
          onSaveTableOrder={onSaveTableOrder}
          onOrderCompleted={onOrderCompleted}
        />
      )}
    </div>
  );
};
