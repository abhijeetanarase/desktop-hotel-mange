import React, { useState } from 'react';
import { Grid, Users, Plus, Sparkles, Layers, Utensils } from 'lucide-react';
import { TableArea, OrderItem } from '../../types/electron';
import { BulkTableGeneratorView } from './BulkTableGeneratorView';
import { OccupiedTableModal } from './OccupiedTableModal';

interface TablesFloorMapViewProps {
  tables: TableArea[];
  onOpenTableBill: (tableName: string, autoOpenPayment?: boolean) => void;
  onAddTable: (table: Omit<TableArea, 'id' | 'status'>) => void;
  onBulkAddTables: (tables: Omit<TableArea, 'id' | 'status'>[]) => void;
  onDeleteTable: (id: string) => void;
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
  initialMode = 'floormap',
  activeTableOrders,
  onCleanTable,
}) => {
  const [viewMode, setViewMode] = useState<'floormap' | 'bulk'>(initialMode);
  const [selectedOccupiedTable, setSelectedOccupiedTable] = useState<TableArea | null>(null);
  
  React.useEffect(() => {
    if (initialMode) {
      setViewMode(initialMode);
    }
  }, [initialMode]);
  const [selectedArea, setSelectedArea] = useState<string>('All');

  const areas = ['All', ...Array.from(new Set(tables.map((t) => t.area)))];

  const filteredTables = tables.filter(
    (t) => selectedArea === 'All' || t.area === selectedArea
  );

  if (viewMode === 'bulk') {
    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="bg-[#252526] border-b border-vscode-border px-6 py-2 flex items-center justify-between">
          <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Sparkles size={14} className="text-vscode-statusbar" /> TABLE MANAGEMENT SETTINGS
          </span>
          <button
            onClick={() => setViewMode('floormap')}
            className="bg-vscode-accent hover:bg-vscode-statusbar text-white text-xs px-3 py-1 rounded font-bold transition-colors"
          >
            ← Return to Interactive Floor Map
          </button>
        </div>
        <BulkTableGeneratorView
          tables={tables}
          onAddTable={onAddTable}
          onBulkAddTables={onBulkAddTables}
          onDeleteTable={onDeleteTable}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 p-4 bg-vscode-editor text-vscode-text overflow-y-auto w-full space-y-3 select-none">
      <div className="border-b border-vscode-border pb-2.5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-vscode-text flex items-center gap-2">
            <Grid size={18} className="text-vscode-statusbar" />
            Interactive Dining Floor Map & Table Management
          </h2>
        </div>

        {/* Area Filter Buttons & Bulk Action */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('bulk')}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] px-2.5 py-1 rounded-md font-bold flex items-center gap-1 shadow-sm transition-colors"
          >
            <Sparkles size={13} /> Bulk Generate Tables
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
      <div className="flex items-center gap-5 text-[11px] bg-vscode-sidebar px-3 py-1.5 rounded border border-vscode-border">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span className="text-vscode-text font-medium">Available ({tables.filter(t => t.status === 'available').length})</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span className="text-vscode-text font-medium">Occupied ({tables.filter(t => t.status === 'occupied').length})</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
          <span className="text-vscode-text font-medium">Reserved ({tables.filter(t => t.status === 'reserved').length})</span>
        </div>
      </div>

      {/* High Density Tables Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
        {filteredTables.map((table) => {
          const statusBg =
            table.status === 'occupied'
              ? 'border-amber-500/60 bg-amber-950/20 hover:border-amber-400'
              : table.status === 'reserved'
              ? 'border-purple-500/60 bg-purple-950/20 hover:border-purple-400'
              : 'border-emerald-500/60 bg-emerald-950/20 hover:border-emerald-400';

          const badgeBg =
            table.status === 'occupied'
              ? 'bg-amber-500 text-black'
              : table.status === 'reserved'
              ? 'bg-purple-500 text-white'
              : 'bg-emerald-500 text-black';

          const tableActiveOrder = activeTableOrders?.[table.name];
          const activeItemCount = tableActiveOrder?.items?.reduce((acc, i) => acc + i.quantity, 0) || 0;

          return (
            <div
              key={table.id}
              onClick={() => {
                if (table.status === 'occupied') {
                  setSelectedOccupiedTable(table);
                } else {
                  onOpenTableBill(table.name);
                }
              }}
              className={`border-2 rounded-lg p-2.5 flex flex-col justify-between cursor-pointer transition-all hover:scale-[1.02] shadow ${statusBg}`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-mono font-semibold text-vscode-muted">
                    {table.area}
                  </span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${badgeBg}`}>
                    {table.status.toUpperCase()}
                  </span>
                </div>

                <h3 className="text-base font-extrabold text-vscode-text font-mono">{table.name}</h3>

                <div className="flex items-center gap-1 text-[11px] text-vscode-muted mt-1">
                  <Users size={12} />
                  <span>{table.capacity} Seats</span>
                </div>
              </div>

              <div className="mt-2 pt-1.5 border-t border-vscode-border flex items-center justify-between">
                {table.status === 'occupied' ? (
                  <span className="text-[10px] text-amber-400 font-bold flex items-center gap-1">
                    <Utensils size={11} /> {activeItemCount > 0 ? `${activeItemCount} Items` : 'Occupied'}
                  </span>
                ) : (
                  <span className="text-[10px] text-sky-400 font-medium flex items-center gap-0.5">
                    <Plus size={11} /> Open Bill
                  </span>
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
