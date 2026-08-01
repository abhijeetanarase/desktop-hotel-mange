import React, { useState } from 'react';
import { 
  ChevronDown, 
  ChevronRight, 
  Layers, 
  Grid, 
  Clock, 
  UtensilsCrossed,
  Sparkles,
  Plus,
  X
} from 'lucide-react';
import { MenuItem, TableArea, Order } from '../../types/electron';

interface SidebarProps {
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  tables: TableArea[];
  selectedTable?: string;
  onSelectTable: (tableNo: string) => void;
  takeawayOrders: Order[];
  activeTabId: string;
  onSelectTakeaway: (order: Order) => void;
  openCommandPalette: () => void;
  onOpenAddMenuItemModal?: () => void;
  onOpenBulkTables?: () => void;
  onUpdateTableStatus?: (id: string, status: TableArea['status']) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
  tables,
  selectedTable,
  onSelectTable,
  takeawayOrders,
  activeTabId,
  onSelectTakeaway,
  openCommandPalette,
  onOpenAddMenuItemModal,
  onOpenBulkTables,
  onUpdateTableStatus,
}) => {
  const [categoriesOpen, setCategoriesOpen] = useState(true);
  const [tablesOpen, setTablesOpen] = useState(true);
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string>('');
  const [dirtyTableToClean, setDirtyTableToClean] = useState<TableArea | null>(null);

  React.useEffect(() => {
    const uniqueAreas = Array.from(new Set(tables.map((t) => t.area))).filter(Boolean);
    if (uniqueAreas.length > 0 && (selectedAreaFilter === '' || selectedAreaFilter === 'All' || !uniqueAreas.includes(selectedAreaFilter))) {
      setSelectedAreaFilter(uniqueAreas[0]);
    }
  }, [tables, selectedAreaFilter]);

  return (
    <div className="w-60 bg-vscode-sidebar flex flex-col border-r border-vscode-border select-none text-xs">
      {/* Sidebar Top Header */}
      <div className="h-9 px-3 flex items-center justify-center border-b border-vscode-border">
        <button
          onClick={() => onSelectTable('Takeaway')}
          className="w-full bg-vscode-accent hover:opacity-90 text-white text-[11.5px] font-bold py-1.5 px-3 rounded flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer"
        >
          <span>Takeaway</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {/* CATEGORIES SECTION */}
        <div className="mb-2">
          <div className="flex items-center justify-between px-3 py-1 hover:bg-vscode-hover group">
            <div
              onClick={() => setCategoriesOpen(!categoriesOpen)}
              className="flex items-center gap-1.5 text-vscode-text font-semibold cursor-pointer flex-1"
            >
              {categoriesOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <Layers size={13} className="text-vscode-statusbar" />
              <span className="uppercase tracking-wider text-[10px]">MENU CATEGORIES</span>
            </div>

            {onOpenAddMenuItemModal && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenAddMenuItemModal();
                }}
                title="Add New Menu Item"
                className="p-1 rounded text-vscode-muted hover:text-white hover:bg-vscode-accent transition-colors"
              >
                <Plus size={13} />
              </button>
            )}
          </div>

          {categoriesOpen && (
            <div className="ml-2 pl-2 border-l border-vscode-border mt-1 space-y-0.5">

              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => onSelectCategory(cat)}
                  className={`w-full text-left px-3 py-1.5 rounded flex items-center gap-2 transition-colors ${
                    selectedCategory === cat
                      ? 'bg-vscode-accent text-white font-medium shadow-sm'
                      : 'text-vscode-muted hover:text-vscode-text hover:bg-vscode-hover'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-vscode-statusbar" />
                  <span>{cat}</span>
                </button>
              ))}


            </div>
          )}
        </div>

        {/* TABLES SECTION */}
        <div className="mb-2">
          <div className="flex items-center justify-between px-3 py-1 hover:bg-vscode-hover group">
            <div
              onClick={() => setTablesOpen(!tablesOpen)}
              className="flex items-center gap-1.5 text-vscode-text font-semibold cursor-pointer flex-1"
            >
              {tablesOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <Grid size={13} className="text-vscode-statusbar" />
              <span className="uppercase tracking-wider text-[10px]">TABLE FLOOR MAP</span>
            </div>

            {onOpenBulkTables && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenBulkTables();
                }}
                title="Add Multiple Tables (Bulk Generator)"
                className="p-1 rounded text-vscode-muted hover:text-white hover:bg-vscode-accent transition-colors flex items-center gap-0.5 text-[10px]"
              >
                <Plus size={13} />
              </button>
            )}
          </div>

          {tablesOpen && (
            <div className="ml-2 pl-2 border-l border-vscode-border mt-1 space-y-1">
              {/* Area Filter Selector Pills */}
              <div className="px-1 py-1 flex flex-wrap gap-1 border-b border-vscode-border pb-2 mb-1">
                {Array.from(new Set(tables.map((t) => t.area))).filter(Boolean).map((area) => (
                  <button
                    key={area}
                    onClick={() => setSelectedAreaFilter(area)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                      selectedAreaFilter === area
                        ? 'bg-vscode-accent text-white font-bold'
                        : 'bg-vscode-input text-vscode-muted hover:text-vscode-text'
                    }`}
                  >
                    {area}
                  </button>
                ))}
              </div>

              {tables
                .filter((tbl) => !selectedAreaFilter || tbl.area === selectedAreaFilter)
                .map((tbl) => {
                  const isSelected = selectedTable === tbl.name;
                  const isDirty = tbl.status === 'dirty';
                  const statusColor =
                    tbl.status === 'occupied'
                      ? 'bg-amber-500'
                      : tbl.status === 'reserved'
                      ? 'bg-purple-500'
                      : isDirty
                      ? 'bg-rose-500'
                      : 'bg-emerald-500';

                  return (
                    <div
                      key={tbl.id}
                      className={`group/item flex items-center justify-between px-3 py-1 rounded transition-colors ${
                        isSelected
                          ? 'bg-vscode-accent text-white font-medium shadow-sm'
                          : 'text-vscode-muted hover:text-vscode-text hover:bg-vscode-hover'
                      }`}
                    >
                      <button
                        onClick={() => {
                          if (isDirty) {
                            setDirtyTableToClean(tbl);
                          } else {
                            onSelectTable(tbl.name);
                          }
                        }}
                        className="flex-1 text-left flex items-center gap-2"
                      >
                        <span className={`w-2 h-2 rounded-full ${statusColor}`} />
                        <span className="truncate">{tbl.name} ({tbl.area})</span>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-vscode-muted opacity-80 group-hover/item:opacity-100">{tbl.capacity}P</span>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* TAKEAWAY ORDERS */}
        <div className="px-3 py-2 border-t border-vscode-border mt-3">
          <div className="flex items-center justify-between text-vscode-muted mb-2">
            <span className="flex items-center gap-1.5 uppercase tracking-wider text-[10px] font-semibold text-vscode-text">
              <Clock size={12} className="text-vscode-statusbar" /> TAKEAWAY ORDERS
            </span>
            <span className="bg-vscode-input text-vscode-text border border-vscode-border px-1.5 py-0.2 rounded text-[10px] font-bold">
              {takeawayOrders.length}
            </span>
          </div>

          <div className="space-y-1 max-h-40 overflow-y-auto pr-1 no-scrollbar">
            {takeawayOrders.length === 0 ? (
              <div className="text-[10px] text-vscode-muted py-2 text-center italic">
                No active takeaway orders
              </div>
            ) : (
              takeawayOrders.map((ord) => {
                const isSelected = activeTabId === `tab-takeaway-${ord.id}`;
                const itemsCount = ord.items.reduce((acc, i) => acc + i.quantity, 0);
                const shortId = ord.id.slice(-6).toUpperCase();
                return (
                  <div
                    key={ord.id}
                    onClick={() => onSelectTakeaway(ord)}
                    className={`group px-2 py-1.5 rounded border transition-all cursor-pointer flex flex-col gap-0.5 ${
                      isSelected
                        ? 'bg-vscode-accent border-vscode-accent text-white'
                        : 'bg-vscode-sidebar border-vscode-border hover:bg-vscode-hover text-vscode-muted hover:text-vscode-text'
                    }`}
                  >
                    <div className="flex items-center justify-between font-medium">
                      <span className={isSelected ? 'text-white font-bold' : 'text-vscode-text font-bold'}>
                        #{shortId} ({ord.customerName})
                      </span>
                      <span className="font-bold">₹{ord.total}</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] opacity-80">
                      <span>{itemsCount} items</span>
                      <span>{new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Dirty table "Mark as Clean" Modal Dialog */}
      {dirtyTableToClean && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-vscode-sidebar border border-vscode-border rounded-xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-vscode-text">
            {/* Header */}
            <div className="bg-rose-950/60 border-b border-rose-800/50 px-4 py-3 flex items-center justify-between">
              <span className="font-extrabold text-[12px] text-rose-400 flex items-center gap-1.5 uppercase tracking-wider">
                🧹 Clean Table
              </span>
              <button
                onClick={() => setDirtyTableToClean(null)}
                className="text-vscode-muted hover:text-white"
              >
                <X size={15} />
              </button>
            </div>
            {/* Body */}
            <div className="p-4 space-y-3">
              <p className="text-xs text-vscode-muted leading-relaxed">
                Table <span className="font-bold text-vscode-text">{dirtyTableToClean.name}</span> ({dirtyTableToClean.area}) is currently marked as dirty.
              </p>
              <p className="text-[11px] text-vscode-muted">
                Would you like to mark it as clean and available for new guests?
              </p>
            </div>
            {/* Actions */}
            <div className="p-3 bg-vscode-editor border-t border-vscode-border flex gap-2">
              <button
                onClick={() => {
                  if (onUpdateTableStatus) {
                    onUpdateTableStatus(dirtyTableToClean.id, 'available');
                  }
                  setDirtyTableToClean(null);
                }}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded text-xs transition-colors shadow-md"
              >
                ✅ Mark as Clean
              </button>
              <button
                onClick={() => setDirtyTableToClean(null)}
                className="px-4 py-2 bg-vscode-input hover:bg-vscode-hover text-vscode-text text-xs rounded border border-vscode-border font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
