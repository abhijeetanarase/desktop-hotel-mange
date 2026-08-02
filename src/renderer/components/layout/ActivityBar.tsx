import React, { useState } from 'react';
import { 
  Receipt, 
  History, 
  Printer, 
  KeyRound, 
  CreditCard,
  RefreshCw, 
  Settings,
  Terminal,
  Grid,
  Palette,
  LogIn,
  UserCircle2,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  LogOut,
  CalendarCheck,
  Banknote,
  Plus,
  Utensils,
  Building2,
  LayoutDashboard
} from 'lucide-react';

export type ActivityView = 'dashboard' | 'pos' | 'history' | 'hardware' | 'licensing' | 'tables' | 'theme' | 'attendance' | 'salary' | 'profile';

interface ActivityBarProps {
  activeView: ActivityView;
  setActiveView: (view: ActivityView) => void;
  pendingSyncCount?: number;
  authUser?: { email: string; name: string; role: string; restaurantName: string } | null;
  onLogout?: () => void;
  onOpenBulkTables?: () => void;
  onOpenAddMenuItemModal?: () => void;
}

export const ActivityBar: React.FC<ActivityBarProps> = ({
  activeView,
  setActiveView,
  pendingSyncCount,
  authUser,
  onLogout,
  onOpenBulkTables,
  onOpenAddMenuItemModal,
}) => {
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard Analytics (Cmd+0)' },
    { id: 'tables', icon: Grid, label: 'Table Floor Map (Cmd+1)' },
    { id: 'pos', icon: Receipt, label: 'POS Billing Workbench (Cmd+2)' },
    { id: 'history', icon: History, label: 'Orders & Invoices (Cmd+3)' },
    { id: 'attendance', icon: CalendarCheck, label: 'Staff Attendance Log (Cmd+4)' },
    { id: 'salary', icon: Banknote, label: 'Payroll & Salary Calculator (Cmd+5)' },
    { id: 'hardware', icon: Printer, label: 'Hardware Printers (Cmd+6)' },
    { id: 'licensing', icon: CreditCard, label: 'Subscriptions & Plans (Cmd+7)' },
    { id: 'profile', icon: Building2, label: 'General Profile & Settings (Cmd+8)' },
    { id: 'theme', icon: Palette, label: 'UI Theme & Appearance (Cmd+9)' },
  ];

  return (
    <div className="w-12 bg-vscode-activity flex flex-col justify-between items-center py-3 border-r border-vscode-border select-none z-20 relative">
      <div className="flex flex-col items-center gap-4 w-full">
        {/* VS Code Studio Logo */}
        <div className="w-8 h-8 rounded-lg bg-vscode-accent flex items-center justify-center text-white font-bold text-xs mb-2 shadow-md">
          <Terminal size={18} />
        </div>

        {/* View Switchers */}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveView(item.id as ActivityView);
                setIsProfileMenuOpen(false);
              }}
              title={item.label}
              className={`relative p-2 rounded-md transition-all group ${
                isActive
                  ? 'text-white bg-vscode-accent'
                  : 'text-vscode-muted hover:text-vscode-text hover:bg-vscode-hover'
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-vscode-statusbar rounded-r-full" />
              )}
              <Icon size={20} />
            </button>
          );
        })}
      </div>

      {/* Bottom Corner Profile & Settings */}
      <div className="flex flex-col items-center gap-2 relative">
        {/* Profile Avatar Button (VS Code Accounts Icon) */}
        <button
          onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
          title="Account & Profile Settings"
          className={`p-2 rounded-md transition-all relative ${
            isProfileMenuOpen
              ? 'text-white bg-vscode-accent'
              : 'text-vscode-muted hover:text-vscode-text hover:bg-vscode-hover'
          }`}
        >
          <UserCircle2 size={22} className="text-emerald-500" />
          <span className="absolute bottom-1 right-1 w-2 h-2 rounded-full bg-emerald-500 border border-vscode-activity" />
        </button>

        {/* VS Code Style Profile Popover Menu */}
        {isProfileMenuOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-14 bottom-0 w-64 bg-vscode-sidebar border border-vscode-border rounded-lg shadow-2xl p-3 z-50 animate-in fade-in slide-in-from-left-2 duration-150 text-xs text-vscode-text space-y-2"
          >
            {/* User Account Info Header */}
            <div className="flex items-center gap-2.5 pb-2 border-b border-vscode-border">
              <div className="w-9 h-9 rounded-full bg-vscode-accent text-white font-bold flex items-center justify-center text-sm shadow-md">
                <UserCircle2 size={24} />
              </div>
              <div className="flex-1 overflow-hidden">
                <h4 className="font-bold text-vscode-text truncate">{authUser?.name || 'Admin Cashier'}</h4>
                <p className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {authUser?.restaurantName || 'Hotel Cloud Connected'}
                </p>
              </div>
            </div>

            {/* Account Quick Action Options */}
            <div className="space-y-1 pt-1">
              {/* Requirement 2: Add Multiple Table Option in Account Tab */}
              <button
                onClick={() => {
                  if (onOpenBulkTables) onOpenBulkTables();
                  else setActiveView('tables');
                  setIsProfileMenuOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded bg-emerald-950/40 hover:bg-emerald-600 hover:text-white flex items-center gap-2 text-emerald-400 font-bold transition-colors group border border-emerald-800/40"
              >
                <Grid size={14} className="text-emerald-400 group-hover:text-white" />
                <span>+ Add Multiple Tables (Bulk)</span>
              </button>

              {/* Requirement 1: Create Option for Add Menu Items */}
              {onOpenAddMenuItemModal && (
                <button
                  onClick={() => {
                    onOpenAddMenuItemModal();
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded bg-vscode-input hover:bg-vscode-accent hover:text-white flex items-center gap-2 text-vscode-text font-semibold transition-colors group border border-vscode-border"
                >
                  <Utensils size={14} className="text-vscode-statusbar group-hover:text-white" />
                  <span>+ Add New Menu Item</span>
                </button>
              )}

              <button
                onClick={() => {
                  window.electronAPI?.openLoginPortal('http://localhost:3000/auth/login');
                  setIsProfileMenuOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded hover:bg-vscode-accent hover:text-white flex items-center justify-between text-vscode-text transition-colors group"
              >
                <div className="flex items-center gap-2">
                  <LogIn size={14} className="text-emerald-500 group-hover:text-white" />
                  <span className="font-medium">Sign in to Cloud POS...</span>
                </div>
                <ExternalLink size={12} className="text-vscode-muted group-hover:text-white" />
              </button>

              <button
                onClick={() => {
                  setActiveView('licensing');
                  setIsProfileMenuOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded hover:bg-vscode-accent hover:text-white flex items-center gap-2 text-vscode-text transition-colors group"
              >
                <CreditCard size={14} className="text-amber-500 group-hover:text-white" />
                <span>Manage Subscriptions & Plans</span>
              </button>

              <button
                onClick={() => {
                  setActiveView('profile');
                  setIsProfileMenuOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded hover:bg-vscode-accent hover:text-white flex items-center gap-2 text-vscode-text transition-colors group"
              >
                <Building2 size={14} className="text-emerald-500 group-hover:text-white" />
                <span>General Profile & Settings</span>
              </button>

              <button
                onClick={() => {
                  setActiveView('theme');
                  setIsProfileMenuOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded hover:bg-vscode-accent hover:text-white flex items-center gap-2 text-vscode-text transition-colors group"
              >
                <Palette size={14} className="text-sky-500 group-hover:text-white" />
                <span>Switch Theme (Dark / White)</span>
              </button>

              <button
                onClick={() => {
                  setActiveView('hardware');
                  setIsProfileMenuOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded hover:bg-vscode-accent hover:text-white flex items-center gap-2 text-vscode-text transition-colors group"
              >
                <Printer size={14} className="text-purple-500 group-hover:text-white" />
                <span>Configure Receipt Printer</span>
              </button>

              {onLogout && (
                <button
                  onClick={() => {
                    onLogout();
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded hover:bg-red-600 hover:text-white flex items-center gap-2 text-red-500 transition-colors group pt-2 border-t border-vscode-border mt-1"
                >
                  <LogOut size={14} />
                  <span className="font-bold">Lock Application & Sign Out</span>
                </button>
              )}
            </div>

            <div className="pt-2 border-t border-vscode-border flex justify-between text-[10px] text-vscode-muted font-mono">
              <span>Hotel POS v1.0</span>
              <span className="text-emerald-600 font-bold">PRO PLAN</span>
            </div>
          </div>
        )}

        <button
          onClick={() => setActiveView('hardware')}
          title="Hardware Settings"
          className="p-2 text-vscode-muted hover:text-vscode-text hover:bg-vscode-hover rounded-md"
        >
          <Settings size={18} />
        </button>
      </div>
    </div>
  );
};
