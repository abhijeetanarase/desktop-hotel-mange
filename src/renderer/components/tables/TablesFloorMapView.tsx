import React, { useState } from 'react';
import { Grid, Users, Plus, Sparkles, Edit3, X, Check, Trash2 } from 'lucide-react';
import { TableArea, OrderItem } from '../../types/electron';
import { BulkTableGeneratorView } from './BulkTableGeneratorView';
import { OccupiedTableModal } from './OccupiedTableModal';

interface TablesFloorMapViewProps {
  tables: TableArea[];
  onOpenTableBill: (tableName: string, autoOpenPayment?: boolean) => void;
  onAddTable: (table: Omit<TableArea, 'id' | 'status'>) => void;
  onBulkAddTables: (tables: Omit<TableArea, 'id' | 'status'>[]) => void;
  onDeleteTable: (id: string) => void;
  onEditTable?: (id: string, updated: Omit<TableArea, 'id' | 'status'>) => void;
  onBulkDeleteTables?: (ids: string[]) => void;
  onUpdateTableStatus?: (identifier: string, status: TableArea['status']) => void;
  initialMode?: 'floormap' | 'bulk';
  activeTableOrders?: Record<string, { items: OrderItem[]; customerName?: string; customerPhone?: string }>;
  onCleanTable?: (tableName: string) => void;
}

export const TablesFloorMapView: React.FC<TablesFloorMapViewProps> = ({
  tables,
  onOpenTableBill,
  onAddTable,
  onBulkAddTables,
  onDeleteTable,
  onEditTable,
  onBulkDeleteTables,
  onUpdateTableStatus,
  initialMode = 'floormap',
  activeTableOrders,
  onCleanTable,
}) => {
  const [viewMode, setViewMode] = useState<'floormap' | 'bulk'>(initialMode);

  React.useEffect(() => {
    if (initialMode) setViewMode(initialMode);
  }, [initialMode]);

  const [selectedArea, setSelectedArea] = useState<string>('All');

  // Inline edit state
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editArea, setEditArea] = useState<string>('');
  const [editCapacity, setEditCapacity] = useState<number>(4);

  // Dirty table clean popup state
  const [dirtyPopupId, setDirtyPopupId] = useState<string | null>(null);

  // Occupied table action modal state
  const [selectedOccupiedTable, setSelectedOccupiedTable] = useState<TableArea | null>(null);

  const areas = ['All', ...Array.from(new Set(tables.map((t) => t.area)))];
  const filteredTables = tables.filter(
    (t) => selectedArea === 'All' || t.area === selectedArea
  );

  const startEditing = (tbl: TableArea) => {
    setEditingTableId(tbl.id);
    setEditName(tbl.name);
    setEditArea(tbl.area || 'Main Dining');
    setEditCapacity(tbl.capacity || 4);
  };

  const handleSaveEdit = (id: string) => {
    if (onEditTable) {
      onEditTable(id, { name: editName, area: editArea, capacity: Number(editCapacity) || 4 });
    }
    setEditingTableId(null);
  };

  const handleMarkClean = (tableId: string) => {
    onUpdateTableStatus?.(tableId, 'available');
    setDirtyPopupId(null);
  };

  // ── Status helpers ────────────────────────────────────────────────────────
  const statusBorder = (status: TableArea['status']) => {
    switch (status) {
      case 'occupied': return 'border-amber-500/70 bg-amber-950/20 hover:border-amber-400';
      case 'reserved': return 'border-purple-500/60 bg-purple-950/20 hover:border-purple-400';
      case 'dirty':    return 'border-rose-500/70 bg-rose-950/20 hover:border-rose-400';
      default:         return 'border-emerald-500/60 bg-emerald-950/20 hover:border-emerald-400';
    }
  };

  const statusBadge = (status: TableArea['status']) => {
    switch (status) {
      case 'occupied': return 'bg-amber-500 text-black';
      case 'reserved': return 'bg-purple-500 text-white';
      case 'dirty':    return 'bg-rose-500 text-white';
      default:         return 'bg-emerald-500 text-black';
    }
  };

  const statusLabel = (status: TableArea['status']) => {
    switch (status) {
      case 'occupied': return '🍽 OCCUPIED';
      case 'reserved': return '📋 RESERVED';
      case 'dirty':    return '🧹 NEEDS CLEAN';
      default:         return '✅ AVAILABLE';
    }
  };

  // ── Counts for legend ─────────────────────────────────────────────────────
  const counts = {
    available: tables.filter((t) => t.status === 'available').length,
    occupied:  tables.filter((t) => t.status === 'occupied').length,
    reserved:  tables.filter((t) => t.status === 'reserved').length,
    dirty:     tables.filter((t) => t.status === 'dirty').length,
  };

  if (viewMode === 'bulk') {
    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="bg-[#252526] border-b border-vscode-border px-6 py-2 flex items-center justify-between">
          <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Sparkles size={14} className="text-vscode-statusbar" /> TABLE MANAGEMENT SETTINGS
          </span>
          <button
            onClick={() => setViewMode('floormap')}
            className="text-xs text-vscode-muted hover:text-white font-semibold flex items-center gap-1 border border-vscode-border px-2.5 py-1 rounded bg-vscode-input hover:bg-vscode-hover transition-colors"
          >
            ← Back to Floor Map
          </button>
        </div>
        <BulkTableGeneratorView
          tables={tables}
          onAddTable={onAddTable}
          onBulkAddTables={onBulkAddTables}
          onDeleteTable={onDeleteTable}
          onEditTable={onEditTable}
          onBulkDeleteTables={onBulkDeleteTables}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 h-full p-4 bg-vscode-editor text-vscode-text flex flex-col overflow-hidden space-y-3 w-full select-none min-h-0">
      {/* Header */}
      <div className="border-b border-vscode-border pb-2.5 flex items-center justify-between flex-shrink-0">
        <div>
          <h2 className="text-base font-bold text-vscode-text flex items-center gap-2">
            <Grid size={18} className="text-vscode-statusbar" />
            Interactive Dining Floor Map &amp; Table Management
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('bulk')}
            className="bg-vscode-accent hover:bg-vscode-statusbar text-white text-[11px] px-2.5 py-1 rounded-md font-bold flex items-center gap-1 shadow-sm transition-colors border border-vscode-statusbar"
          >
            Manage Tables
          </button>

          <div className="flex gap-1 bg-vscode-sidebar p-0.5 rounded border border-vscode-border">
            {areas.map((area) => (
              <button
                key={area}
                onClick={() => setSelectedArea(area)}
                className={`px-2.5 py-0.5 rounded text-[11px] font-medium transition-colors ${
                  selectedArea === area
                    ? 'bg-vscode-accent text-white font-bold'
                    : 'text-vscode-muted hover:text-vscode-text'
                }`}
              >
                {area}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Legend Bar */}
      <div className="flex items-center gap-5 text-[11px] bg-vscode-sidebar px-3 py-1.5 rounded border border-vscode-border flex-shrink-0 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span className="text-vscode-text font-medium">Available ({counts.available})</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span className="text-vscode-text font-medium">Occupied ({counts.occupied})</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
          <span className="text-vscode-text font-medium">Reserved ({counts.reserved})</span>
        </div>
        {counts.dirty > 0 && (
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="text-rose-400 font-bold">Needs Cleaning ({counts.dirty})</span>
          </div>
        )}
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3 overflow-y-auto flex-1 pr-1 pb-4">
        {filteredTables.map((table) => {
          const isEditing = editingTableId === table.id;
          const isDirtyPopup = dirtyPopupId === table.id;

          // ── Inline edit card ──────────────────────────────────────────────
          if (isEditing) {
            return (
              <div
                key={table.id}
                className="bg-vscode-sidebar border-2 border-vscode-statusbar rounded-lg p-2.5 flex flex-col justify-between space-y-2 shadow-lg z-10"
              >
                <div className="flex items-center justify-between border-b border-vscode-border pb-1">
                  <span className="text-[10px] font-bold text-vscode-statusbar">Edit Table</span>
                  <button onClick={() => setEditingTableId(null)} className="text-vscode-muted hover:text-vscode-text">
                    <X size={12} />
                  </button>
                </div>

                <div>
                  <label className="text-[9px] uppercase font-bold text-vscode-muted block mb-0.5">Identifier</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-2 py-0.5 text-xs font-mono font-bold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[9px] uppercase font-bold text-vscode-muted block mb-0.5">Seats / Capacity</label>
                  <div className="flex items-center justify-between bg-vscode-input border border-vscode-border rounded p-0.5">
                    <button type="button" onClick={() => setEditCapacity(Math.max(1, editCapacity - 1))} className="w-5 h-5 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded text-[10px] font-black text-vscode-muted hover:text-vscode-text">-</button>
                    <span className="font-mono font-bold text-xs text-vscode-text">{editCapacity}</span>
                    <button type="button" onClick={() => setEditCapacity(Math.min(12, editCapacity + 1))} className="w-5 h-5 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded text-[10px] font-black text-vscode-muted hover:text-vscode-text">+</button>
                  </div>
                </div>

                <div className="flex gap-1 pt-1">
                  <button onClick={() => handleSaveEdit(table.id)} className="flex-1 bg-vscode-accent hover:bg-vscode-statusbar text-white rounded py-1 text-[10px] font-bold">Save</button>
                  <button onClick={() => setEditingTableId(null)} className="px-2 bg-vscode-input hover:bg-vscode-hover text-vscode-muted hover:text-vscode-text rounded py-1 text-[10px]">Cancel</button>
                </div>
              </div>
            );
          }

          // ── Dirty table "Mark as Clean" popup card ───────────────────────
          if (isDirtyPopup) {
            return (
              <div
                key={table.id}
                className="bg-vscode-sidebar border-2 border-rose-500 rounded-lg p-3 flex flex-col gap-2 shadow-xl z-10 animate-in fade-in duration-150"
              >
                <div className="flex items-center justify-between border-b border-vscode-border pb-1.5">
                  <span className="text-[11px] font-extrabold text-rose-400 flex items-center gap-1">
                    🧹 Table {table.name}
                  </span>
                  <button onClick={() => setDirtyPopupId(null)} className="text-vscode-muted hover:text-vscode-text">
                    <X size={12} />
                  </button>
                </div>
                <p className="text-[10px] text-vscode-muted leading-relaxed">
                  This table needs cleaning. Mark it as clean to make it available for new guests.
                </p>
                <button
                  onClick={() => handleMarkClean(table.id)}
                  className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold rounded-lg transition-colors"
                >
                  ✅ Mark as Clean (Available)
                </button>
                <button
                  onClick={() => setDirtyPopupId(null)}
                  className="w-full py-1 bg-vscode-input hover:bg-vscode-hover text-vscode-muted text-[10px] rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            );
          }

          // ── Normal table card ─────────────────────────────────────────────
          const isDirty = table.status === 'dirty';

          return (
            <div
              key={table.id}
              onClick={() => {
                if (isDirty) {
                  // Show clean popup instead of opening bill
                  setDirtyPopupId(table.id);
                } else if (table.status === 'occupied') {
                  setSelectedOccupiedTable(table);
                } else {
                  onOpenTableBill(table.name);
                }
              }}
              className={`border-2 rounded-lg p-2.5 flex flex-col justify-between cursor-pointer transition-all hover:scale-[1.02] shadow ${statusBorder(table.status)}`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono font-semibold text-vscode-muted">{table.area}</span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${statusBadge(table.status)}`}>
                    {statusLabel(table.status)}
                  </span>
                </div>

                <h3 className="text-base font-extrabold text-vscode-text font-mono">{table.name}</h3>

                <div className="flex items-center gap-1 text-[11px] text-vscode-muted mt-1">
                  <Users size={12} />
                  <span>{table.capacity} Seats</span>
                </div>
              </div>

              <div className="mt-2 pt-1.5 border-t border-vscode-border flex items-center justify-between">
                {isDirty ? (
                  <span className="text-[10px] text-rose-400 font-bold flex items-center gap-0.5">
                    🧹 Tap to Clean
                  </span>
                ) : (
                  <span className="text-[10px] text-sky-400 font-medium flex items-center gap-0.5">
                    <Plus size={11} /> Open Bill
                  </span>
                )}

                {onEditTable && !isDirty && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditing(table);
                    }}
                    className="text-vscode-muted hover:text-white p-0.5 rounded hover:bg-vscode-hover transition-colors flex items-center gap-0.5 text-[10px] font-semibold"
                    title={`Edit Table ${table.name}`}
                  >
                    <Edit3 size={11} /> Edit
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* OCCUPIED TABLE ACTIONS MODAL */}
      <OccupiedTableModal
        isOpen={!!selectedOccupiedTable}
        onClose={() => setSelectedOccupiedTable(null)}
        table={selectedOccupiedTable}
        activeOrder={selectedOccupiedTable ? activeTableOrders?.[selectedOccupiedTable.name] : null}
        onAddOrders={() => {
          if (selectedOccupiedTable) {
            onOpenTableBill(selectedOccupiedTable.name, false);
            setSelectedOccupiedTable(null);
          }
        }}
        onReviewOrders={() => {
          // Handled inside OccupiedTableModal
        }}
        onPrintFinalBill={() => {
          if (selectedOccupiedTable) {
            onOpenTableBill(selectedOccupiedTable.name, true);
            setSelectedOccupiedTable(null);
          }
        }}
        onCleanTable={() => {
          if (selectedOccupiedTable && onCleanTable) {
            onCleanTable(selectedOccupiedTable.name);
            setSelectedOccupiedTable(null);
          }
        }}
      />
    </div>
  );
};
