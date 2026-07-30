import React, { useState } from 'react';
import { 
  ChevronDown, 
  ChevronRight, 
  Layers, 
  Grid, 
  Clock, 
  UtensilsCrossed,
  Sparkles,
  Plus
} from 'lucide-react';
import { MenuItem, TableArea } from '../../types/electron';

interface SidebarProps {
  categories: string[];
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  tables: TableArea[];
  selectedTable?: string;
  onSelectTable: (tableNo: string) => void;
  heldBillsCount: number;
  openCommandPalette: () => void;
  onOpenAddMenuItemModal?: () => void;
  onOpenBulkTables?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
  tables,
  selectedTable,
  onSelectTable,
  heldBillsCount,
  openCommandPalette,
  onOpenAddMenuItemModal,
  onOpenBulkTables,
}) => {
  const [categoriesOpen, setCategoriesOpen] = useState(true);
  const [tablesOpen, setTablesOpen] = useState(true);
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string>('All');

  return (
    <div className="w-60 bg-vscode-sidebar flex flex-col border-r border-vscode-border select-none text-xs">
      {/* Sidebar Top Header */}
      <div className="h-9 px-4 flex items-center justify-between font-medium text-vscode-text tracking-wider text-[11px] uppercase border-b border-vscode-border">
        <span>EXPLORER : POS</span>
        <button
          onClick={openCommandPalette}
          className="text-vscode-muted hover:text-vscode-text px-1.5 py-0.5 rounded bg-vscode-input text-[10px] lowercase tracking-normal flex items-center gap-1 border border-vscode-border"
          title="Open Command Palette"
        >
          <Sparkles size={11} />
          <span>Cmd+K</span>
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
              <button
                onClick={() => onSelectCategory('All')}
                className={`w-full text-left px-3 py-1.5 rounded flex items-center gap-2 transition-colors ${
                  selectedCategory === 'All'
                    ? 'bg-vscode-accent text-white font-medium shadow-sm'
                    : 'text-vscode-muted hover:text-vscode-text hover:bg-vscode-hover'
                }`}
              >
                <UtensilsCrossed size={12} />
                <span>All Items</span>
              </button>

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

              {onOpenAddMenuItemModal && (
                <button
                  onClick={onOpenAddMenuItemModal}
                  className="w-full text-left px-3 py-1 rounded flex items-center gap-2 text-emerald-500 hover:text-emerald-400 hover:bg-emerald-950/40 transition-colors text-[11px] font-bold mt-1"
                >
                  <Plus size={12} />
                  <span>+ Add New Item</span>
                </button>
              )}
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
                {['All', ...Array.from(new Set(tables.map((t) => t.area)))].map((area) => (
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
                .filter((tbl) => selectedAreaFilter === 'All' || tbl.area === selectedAreaFilter)
                .map((tbl) => {
                  const isSelected = selectedTable === tbl.name;
                  const statusColor =
                    tbl.status === 'occupied'
                      ? 'bg-amber-500'
                      : tbl.status === 'reserved'
                      ? 'bg-purple-500'
                      : 'bg-emerald-500';

                  return (
                    <button
                      key={tbl.id}
                      onClick={() => onSelectTable(tbl.name)}
                      className={`w-full text-left px-3 py-1.5 rounded flex items-center justify-between transition-colors ${
                        isSelected
                          ? 'bg-vscode-accent text-white font-medium shadow-sm'
                          : 'text-vscode-muted hover:text-vscode-text hover:bg-vscode-hover'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${statusColor}`} />
                        <span>{tbl.name} ({tbl.area})</span>
                      </div>
                      <span className="text-[10px] text-vscode-muted">{tbl.capacity}P</span>
                    </button>
                  );
                })}
            </div>
          )}
        </div>

        {/* DRAFT HELD BILLS */}
        <div className="px-3 py-2 border-t border-vscode-border mt-3">
          <div className="flex items-center justify-between text-vscode-muted">
            <span className="flex items-center gap-1.5 uppercase tracking-wider text-[10px] font-semibold">
              <Clock size={12} /> HELD DRAFTS
            </span>
            <span className="bg-vscode-input text-vscode-text border border-vscode-border px-1.5 py-0.2 rounded text-[10px]">
              {heldBillsCount}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
