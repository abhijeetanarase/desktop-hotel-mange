import React, { useMemo, useState } from 'react';
import { TableArea, MenuItem, Order } from '../../types/electron';
import {
  LayoutDashboard,
  TrendingUp,
  DollarSign,
  Receipt,
  Grid,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  CalendarCheck,
  CreditCard,
  UtensilsCrossed,
  Calendar,
  ChevronDown,
  TrendingDown
} from 'lucide-react';

type DateFilterPreset = 'today' | 'yesterday' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'last_30' | 'last_90' | 'all_time' | 'custom';

interface DashboardViewProps {
  orders: Order[];
  tables: TableArea[];
  menuItems: MenuItem[];
  onNavigate: (view: string) => void;
  isOnline?: boolean;
}

function getPresetRange(preset: DateFilterPreset, customStart?: string, customEnd?: string): { start: Date | null; end: Date | null; label: string } {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  switch (preset) {
    case 'today':
      return { start: todayStart, end: todayEnd, label: 'Today' };
    case 'yesterday': {
      const ys = new Date(todayStart); ys.setDate(ys.getDate() - 1);
      const ye = new Date(todayEnd); ye.setDate(ye.getDate() - 1);
      return { start: ys, end: ye, label: 'Yesterday' };
    }
    case 'this_week': {
      const day = now.getDay();
      const ws = new Date(todayStart); ws.setDate(ws.getDate() - day);
      return { start: ws, end: todayEnd, label: 'This Week' };
    }
    case 'last_week': {
      const day = now.getDay();
      const lws = new Date(todayStart); lws.setDate(lws.getDate() - day - 7);
      const lwe = new Date(todayEnd); lwe.setDate(lwe.getDate() - day - 1);
      return { start: lws, end: lwe, label: 'Last Week' };
    }
    case 'this_month': {
      const ms = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: ms, end: todayEnd, label: 'This Month' };
    }
    case 'last_month': {
      const lms = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lme = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return { start: lms, end: lme, label: 'Last Month' };
    }
    case 'last_30': {
      const s = new Date(todayStart); s.setDate(s.getDate() - 29);
      return { start: s, end: todayEnd, label: 'Last 30 Days' };
    }
    case 'last_90': {
      const s = new Date(todayStart); s.setDate(s.getDate() - 89);
      return { start: s, end: todayEnd, label: 'Last 90 Days' };
    }
    case 'all_time':
      return { start: null, end: null, label: 'All Time' };
    case 'custom': {
      const s = customStart ? new Date(customStart + 'T00:00:00') : null;
      const e = customEnd ? new Date(customEnd + 'T23:59:59') : null;
      const fmt = (d: Date | null) =>
        d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '...';
      return { start: s, end: e, label: `${fmt(s)} – ${fmt(e)}` };
    }
    default:
      return { start: null, end: null, label: 'All Time' };
  }
}

const PRESET_OPTIONS: { id: DateFilterPreset; label: string; group: string }[] = [
  { id: 'today',      label: 'Today',        group: 'Days' },
  { id: 'yesterday',  label: 'Yesterday',    group: 'Days' },
  { id: 'this_week',  label: 'This Week',    group: 'Weeks' },
  { id: 'last_week',  label: 'Last Week',    group: 'Weeks' },
  { id: 'this_month', label: 'This Month',   group: 'Months' },
  { id: 'last_month', label: 'Last Month',   group: 'Months' },
  { id: 'last_30',    label: 'Last 30 Days', group: 'Ranges' },
  { id: 'last_90',    label: 'Last 90 Days', group: 'Ranges' },
  { id: 'all_time',   label: 'All Time',     group: 'Ranges' },
  { id: 'custom',     label: 'Custom Range', group: 'Custom' },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  orders,
  tables,
  menuItems,
  onNavigate,
  isOnline = true,
}) => {
  const [preset, setPreset] = useState<DateFilterPreset>('today');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const { start, end, label } = getPresetRange(preset, customStart, customEnd);

  // Filter orders by the selected date range
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (!start && !end) return true;
      const d = new Date(o.createdAt);
      if (start && d < start) return false;
      if (end && d > end) return false;
      return true;
    });
  }, [orders, start, end]);

  // Compare-period: same duration shifted back (for delta)
  const prevFilteredOrders = useMemo(() => {
    if (!start || !end) return [];
    const duration = end.getTime() - start.getTime();
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = new Date(prevEnd.getTime() - duration);
    return orders.filter((o) => {
      const d = new Date(o.createdAt);
      return d >= prevStart && d <= prevEnd;
    });
  }, [orders, start, end]);

  const metrics = useMemo(() => {
    const isCompleted = (o: Order) =>
      o.status === 'completed' || (o.status as string) === 'billed' || (o.status as string) === 'paid';

    const completedOrders = filteredOrders.filter(isCompleted);
    const prevCompleted = prevFilteredOrders.filter(isCompleted);

    const totalRevenue = completedOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const prevRevenue = prevCompleted.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const revenueChange = prevRevenue > 0 ? ((totalRevenue - prevRevenue) / prevRevenue) * 100 : null;

    const totalOrdersCount = completedOrders.length;
    const prevOrdersCount = prevCompleted.length;
    const ordersChange = prevOrdersCount > 0 ? ((totalOrdersCount - prevOrdersCount) / prevOrdersCount) * 100 : null;

    const averageOrderValue = totalOrdersCount > 0 ? totalRevenue / totalOrdersCount : 0;
    const prevAvg = prevOrdersCount > 0 ? prevRevenue / prevOrdersCount : 0;
    const avgChange = prevAvg > 0 ? ((averageOrderValue - prevAvg) / prevAvg) * 100 : null;

    // Table Occupancy (always live, not date-filtered)
    const allTablesCount = tables.length;
    const occupiedTablesCount = tables.filter(
      (t) => t.status === 'occupied' || t.status === 'reserved'
    ).length;
    const occupancyRate = allTablesCount > 0 ? Math.round((occupiedTablesCount / allTablesCount) * 100) : 0;

    // Top Selling Items
    const itemMap: Record<string, { name: string; quantity: number; revenue: number }> = {};
    completedOrders.forEach((o) => {
      o.items.forEach((item) => {
        if (!itemMap[item.name]) itemMap[item.name] = { name: item.name, quantity: 0, revenue: 0 };
        itemMap[item.name].quantity += Number(item.quantity) || 0;
        itemMap[item.name].revenue += (Number(item.price) || 0) * (Number(item.quantity) || 0);
      });
    });
    const topItems = Object.values(itemMap).sort((a, b) => b.quantity - a.quantity).slice(0, 5);

    return {
      totalRevenue, prevRevenue, revenueChange,
      totalOrdersCount, prevOrdersCount, ordersChange,
      averageOrderValue, avgChange,
      allTablesCount, occupiedTablesCount, occupancyRate,
      topItems,
    };
  }, [filteredOrders, prevFilteredOrders, tables]);

  const fmtDelta = (val: number | null) => {
    if (val === null) return null;
    const sign = val >= 0 ? '+' : '';
    return `${sign}${val.toFixed(1)}%`;
  };

  const DeltaBadge = ({ val }: { val: number | null }) => {
    if (val === null) return <span className="text-[11px] text-vscode-muted">vs prev period</span>;
    const positive = val >= 0;
    return (
      <span className={`flex items-center gap-0.5 text-[11px] font-bold ${positive ? 'text-emerald-400' : 'text-red-400'}`}>
        {positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
        {fmtDelta(val)} vs prev
      </span>
    );
  };

  const groups = ['Days', 'Weeks', 'Months', 'Ranges', 'Custom'];

  return (
    <div className="flex-1 bg-vscode-editor text-vscode-text p-6 overflow-y-auto space-y-5 select-none animate-in fade-in duration-200">

      {/* Header + Date Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vscode-sidebar p-5 rounded-xl border border-vscode-border shadow-lg">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-xl bg-emerald-600 text-white shadow-lg shadow-emerald-950/40">
            <LayoutDashboard size={22} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white tracking-tight">Restaurant POS Dashboard</h1>
            <p className="text-xs text-vscode-muted">
              Analytics for: <span className="text-emerald-400 font-semibold">{label}</span>
            </p>
          </div>
        </div>

        {/* Date Filter Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Preset Dropdown */}
          <div className="relative">
            <button
              onClick={() => setDropdownOpen((v) => !v)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-vscode-editor border border-vscode-border hover:border-emerald-500/50 text-xs font-semibold text-vscode-text transition-colors min-w-[150px] justify-between"
            >
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-emerald-400" />
                <span>{label}</span>
              </div>
              <ChevronDown size={14} className={`transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-52 bg-vscode-sidebar border border-vscode-border rounded-xl shadow-2xl z-50 py-1.5 overflow-hidden">
                {groups.map((group) => {
                  const items = PRESET_OPTIONS.filter((o) => o.group === group);
                  return (
                    <div key={group}>
                      <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-vscode-muted">
                        {group}
                      </div>
                      {items.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            setPreset(item.id);
                            if (item.id !== 'custom') setDropdownOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2 text-xs font-semibold transition-colors ${
                            preset === item.id
                              ? 'bg-emerald-600/20 text-emerald-400'
                              : 'text-vscode-text hover:bg-vscode-editor/60'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  );
                })}

                {/* Custom date inputs inline */}
                {preset === 'custom' && (
                  <div className="px-3 pb-3 pt-1 space-y-2 border-t border-vscode-border mt-1">
                    <div>
                      <label className="text-[10px] text-vscode-muted font-semibold block mb-0.5">From</label>
                      <input
                        type="date"
                        value={customStart}
                        onChange={(e) => setCustomStart(e.target.value)}
                        className="w-full bg-vscode-editor border border-vscode-border rounded-md px-2 py-1.5 text-xs text-vscode-text focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-vscode-muted font-semibold block mb-0.5">To</label>
                      <input
                        type="date"
                        value={customEnd}
                        onChange={(e) => setCustomEnd(e.target.value)}
                        className="w-full bg-vscode-editor border border-vscode-border rounded-md px-2 py-1.5 text-xs text-vscode-text focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <button
                      onClick={() => setDropdownOpen(false)}
                      className="w-full py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors"
                    >
                      Apply Range
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sync status pill */}
          <span
            className={`px-3 py-2 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
              isOnline
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                : 'bg-amber-500/20 border-amber-500 text-amber-400'
            }`}
          >
            {isOnline ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
            {isOnline ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-vscode-sidebar p-5 rounded-xl border border-vscode-border shadow-md hover:border-emerald-500/50 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-vscode-muted uppercase tracking-wider">Total Revenue</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400"><DollarSign size={16} /></div>
          </div>
          <div className="text-2xl font-black text-white mb-1">₹{metrics.totalRevenue.toLocaleString()}</div>
          <DeltaBadge val={metrics.revenueChange} />
        </div>

        <div className="bg-vscode-sidebar p-5 rounded-xl border border-vscode-border shadow-md hover:border-blue-500/50 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-vscode-muted uppercase tracking-wider">Completed Orders</span>
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400"><Receipt size={16} /></div>
          </div>
          <div className="text-2xl font-black text-white mb-1">{metrics.totalOrdersCount}</div>
          <DeltaBadge val={metrics.ordersChange} />
        </div>

        <div className="bg-vscode-sidebar p-5 rounded-xl border border-vscode-border shadow-md hover:border-purple-500/50 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-vscode-muted uppercase tracking-wider">Avg. Order Value</span>
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400"><BarChart3 size={16} /></div>
          </div>
          <div className="text-2xl font-black text-white mb-1">₹{Math.round(metrics.averageOrderValue).toLocaleString()}</div>
          <DeltaBadge val={metrics.avgChange} />
        </div>

        <div className="bg-vscode-sidebar p-5 rounded-xl border border-vscode-border shadow-md hover:border-amber-500/50 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-vscode-muted uppercase tracking-wider">Table Occupancy</span>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400"><Grid size={16} /></div>
          </div>
          <div className="text-2xl font-black text-white mb-1">{metrics.occupancyRate}%</div>
          <span className="text-[11px] text-vscode-muted">
            {metrics.occupiedTablesCount} / {metrics.allTablesCount} tables occupied (live)
          </span>
        </div>
      </div>

      {/* Top Items & Quick Nav */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Top Selling Items */}
        <div className="lg:col-span-2 bg-vscode-sidebar p-5 rounded-xl border border-vscode-border shadow-lg">
          <div className="flex items-center gap-2 border-b border-vscode-border pb-3 mb-4">
            <UtensilsCrossed size={17} className="text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Top Selling Items</h3>
              <p className="text-[11px] text-vscode-muted">
                Sales volume and revenue for <span className="text-emerald-400">{label}</span>
              </p>
            </div>
          </div>

          {metrics.topItems.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2 text-vscode-muted">
              <UtensilsCrossed size={30} className="opacity-25" />
              <span className="text-xs font-semibold text-vscode-text">No completed orders in this period</span>
              <span className="text-[11px]">Try selecting a different date range.</span>
            </div>
          ) : (
            <div className="space-y-3">
              {metrics.topItems.map((item, idx) => {
                const maxQty = metrics.topItems[0]?.quantity || 1;
                const pct = Math.round((item.quantity / maxQty) * 100);
                return (
                  <div key={item.name} className="p-3 rounded-lg bg-vscode-editor/50 border border-vscode-border/60 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-vscode-accent/20 border border-vscode-accent/30 text-vscode-accent font-bold flex items-center justify-center text-[11px]">
                          #{idx + 1}
                        </span>
                        <span className="font-bold text-white">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-vscode-muted">Qty: <strong className="text-white">{item.quantity}</strong></span>
                        <span className="font-mono font-bold text-emerald-400">₹{item.revenue.toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-vscode-border/50 overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Launchpad */}
        <div className="bg-vscode-sidebar p-5 rounded-xl border border-vscode-border shadow-lg flex flex-col justify-between">
          <div>
            <div className="border-b border-vscode-border pb-3 mb-4">
              <h3 className="text-sm font-bold text-white">Quick Navigation</h3>
              <p className="text-[11px] text-vscode-muted">Jump to essential operational modules.</p>
            </div>
            <div className="space-y-2.5">
              {[
                { view: 'pos',        label: 'POS Billing',         sub: 'Create new orders & bills',   icon: Receipt,       color: 'emerald' },
                { view: 'tables',     label: 'Table Floor Map',     sub: 'Manage dine-in seating',       icon: Grid,          color: 'blue' },
                { view: 'attendance', label: 'Staff Attendance',    sub: 'Live employee log',            icon: CalendarCheck, color: 'purple' },
                { view: 'licensing',  label: 'Subscription',        sub: 'Plans, invoices & renewals',   icon: CreditCard,    color: 'amber' },
              ].map(({ view, label: lbl, sub, icon: Icon, color }) => (
                <button
                  key={view}
                  onClick={() => onNavigate(view)}
                  className={`w-full p-3 rounded-xl bg-${color}-500/10 hover:bg-${color}-500/20 border border-${color}-500/30 text-left transition-all flex items-center justify-between group`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-1.5 rounded-lg bg-${color}-600 text-white`}>
                      <Icon size={15} />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block">{lbl}</span>
                      <span className="text-[11px] text-vscode-muted">{sub}</span>
                    </div>
                  </div>
                  <ArrowUpRight size={14} className={`text-${color}-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform`} />
                </button>
              ))}
            </div>
          </div>
          <div className="pt-4 mt-4 border-t border-vscode-border text-[11px] text-vscode-muted flex items-center justify-between">
            <span>Menu Catalog</span>
            <span className="text-white font-bold">{menuItems.length} Items</span>
          </div>
        </div>
      </div>
    </div>
  );
};
