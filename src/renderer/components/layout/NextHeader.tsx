import React, { useState, useEffect } from 'react';
import { Utensils, Grid, History, Printer, KeyRound, RefreshCw, Wifi, WifiOff, LayoutGrid, CreditCard, Building2, LayoutDashboard } from 'lucide-react';
import { ActivityView } from './ActivityBar';

interface NextHeaderProps {
  activeView: ActivityView;
  setActiveView: (view: ActivityView) => void;
  isOnline: boolean;
  onToggleOnline: () => void;
  pendingSyncCount: number;
  onToggleLayoutMode: () => void;
  layoutMode: 'vscode' | 'nextjs';
}

export const NextHeader: React.FC<NextHeaderProps> = ({
  activeView,
  setActiveView,
  isOnline,
  onToggleOnline,
  pendingSyncCount,
  onToggleLayoutMode,
  layoutMode,
}) => {
  const [hotelName, setHotelName] = useState<string>('Hotel Management System');

  useEffect(() => {
    const updateHotelName = () => {
      try {
        const saved = localStorage.getItem('hotel_profile_settings');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.name) {
            setHotelName(parsed.name);
          }
        }
      } catch {}
    };
    updateHotelName();
    window.addEventListener('storage', updateHotelName);
    return () => window.removeEventListener('storage', updateHotelName);
  }, []);

  const navTabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'pos', label: 'POS Billing', icon: Utensils },
    { id: 'tables', label: 'Floor Map', icon: Grid },
    { id: 'history', label: 'Invoices', icon: History },
    { id: 'hardware', label: 'Printers', icon: Printer },
    { id: 'licensing', label: 'Subscriptions', icon: CreditCard },
    { id: 'profile', label: 'Profile', icon: Building2 },
    { id: 'sync', label: 'Sync Queue', icon: RefreshCw, badge: pendingSyncCount },
  ];

  return (
    <header className="h-14 bg-[#181818] border-b border-[#2d2d2d] px-6 flex items-center justify-between text-white shadow-lg select-none z-30">
      {/* Brand & Logo */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center font-bold text-white shadow-md">
          <Utensils size={20} />
        </div>
        <div>
          <h1 className="font-bold text-sm leading-tight text-white">{hotelName}</h1>
          <span className="text-[10px] text-[#858585] block font-mono">Hotel POS • Standard View</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex items-center gap-1.5 bg-[#252526] p-1 rounded-xl border border-[#3c3c3c]">
        {navTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveView(tab.id as ActivityView)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all relative ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-[#858585] hover:text-[#cccccc] hover:bg-[#2a2d2e]'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="bg-amber-500 text-black text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Right Controls & Layout Switcher */}
      <div className="flex items-center gap-3 text-xs">
        {/* Connection Toggle Pill */}
        <button
          onClick={onToggleOnline}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#252526] border border-[#3c3c3c] hover:border-[#4f4f4f] transition-colors"
        >
          {isOnline ? (
            <>
              <Wifi size={13} className="text-emerald-400" />
              <span className="text-emerald-400 font-bold text-[11px]">ONLINE (Cloud Connected)</span>
            </>
          ) : (
            <>
              <WifiOff size={13} className="text-amber-400" />
              <span className="text-amber-400 font-bold text-[11px]">OFFLINE (Local Storage)</span>
            </>
          )}
        </button>

        {/* Layout Mode Toggle Button */}
        <button
          onClick={onToggleLayoutMode}
          className="bg-vscode-accent hover:bg-vscode-statusbar text-white font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all shadow-md"
          title="Switch Layout Style"
        >
          <LayoutGrid size={14} />
          <span>Switch to Compact View</span>
        </button>
      </div>
    </header>
  );
};
