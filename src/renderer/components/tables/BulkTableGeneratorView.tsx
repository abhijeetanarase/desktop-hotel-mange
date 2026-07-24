import React, { useState } from 'react';
import { 
  Grid, 
  Plus, 
  Trash2, 
  Users, 
  Sparkles, 
  CheckCircle2, 
  Layers, 
  Utensils, 
  Edit3,
  Check
} from 'lucide-react';
import { TableArea } from '../../types/electron';

interface BulkTableGeneratorViewProps {
  tables: TableArea[];
  onAddTable: (table: Omit<TableArea, 'id' | 'status'>) => void;
  onBulkAddTables: (tables: Omit<TableArea, 'id' | 'status'>[]) => void;
  onDeleteTable: (id: string) => void;
}

export const BulkTableGeneratorView: React.FC<BulkTableGeneratorViewProps> = ({
  tables,
  onAddTable,
  onBulkAddTables,
  onDeleteTable,
}) => {
  // Existing Sections
  const existingSections = Array.from(
    new Set(tables.map((t) => t.area || 'Main Dining'))
  );

  // Bulk Generator State
  const [bulkArea, setBulkArea] = useState<string>('Main Dining');
  const [customArea, setCustomArea] = useState<string>('');
  const [isCustomArea, setIsCustomArea] = useState<boolean>(false);
  const [bulkCount, setBulkCount] = useState<number>(10);
  const [defaultCapacity, setDefaultCapacity] = useState<number>(4);

  // Preview of generated tables
  const [previewTables, setPreviewTables] = useState<{
    table_number: string;
    area: string;
    capacity: number;
  }[] | null>(null);

  // Single Add State
  const [singleNumber, setSingleNumber] = useState<string>('');
  const [singleArea, setSingleArea] = useState<string>('Main Dining');
  const [singleCapacity, setSingleCapacity] = useState<number>(4);

  const [notification, setNotification] = useState<string | null>(null);

  // Handle Bulk Generation
  const handleGeneratePreview = () => {
    const areaName = isCustomArea && customArea.trim() ? customArea.trim() : bulkArea;

    // Find highest table number in section
    const sectionTables = tables.filter(
      (t) => t.area.toLowerCase() === areaName.toLowerCase()
    );

    let maxNum = 0;
    sectionTables.forEach((t) => {
      const match = t.name.match(/\d+/);
      if (match) {
        const num = parseInt(match[0]);
        if (num > maxNum) maxNum = num;
      }
    });

    const prefix = areaName.toUpperCase().slice(0, 2);
    const newItems = Array.from({ length: bulkCount }).map((_, i) => ({
      table_number: `${prefix}-${String(maxNum + i + 1).padStart(2, '0')}`,
      area: areaName,
      capacity: defaultCapacity,
    }));

    setPreviewTables(newItems);
  };

  // Save Bulk Preview
  const handleSaveBulk = () => {
    if (!previewTables || previewTables.length === 0) return;

    const payload = previewTables.map((t) => ({
      name: t.table_number,
      area: t.area,
      capacity: t.capacity,
    }));

    onBulkAddTables(payload);
    setNotification(`Successfully created ${payload.length} new tables in ${previewTables[0].area}!`);
    setPreviewTables(null);
    setTimeout(() => setNotification(null), 3000);
  };

  // Save Single Table
  const handleSaveSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleNumber.trim()) return;

    onAddTable({
      name: singleNumber.trim(),
      area: singleArea,
      capacity: singleCapacity,
    });

    setNotification(`Table ${singleNumber} added successfully!`);
    setSingleNumber('');
    setTimeout(() => setNotification(null), 3000);
  };

  return (
    <div className="flex-1 p-4 bg-vscode-editor text-vscode-text overflow-y-auto w-full space-y-4 select-none">
      {/* Page Header */}
      <div className="border-b border-vscode-border pb-2.5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Sparkles size={18} className="text-vscode-statusbar" />
            Bulk Table Generator & Floor Layout Settings
          </h2>
        </div>
      </div>

      {notification && (
        <div className="bg-emerald-950 border border-emerald-600 text-emerald-300 px-4 py-2.5 rounded text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 size={16} />
          <span>{notification}</span>
        </div>
      )}

      {/* TWO COLUMN LAYOUT: BULK GENERATOR & SINGLE ADD */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* LEFT 2 COLS: BULK GENERATOR */}
        <div className="md:col-span-2 bg-vscode-sidebar border border-vscode-border rounded-xl p-5 space-y-4 shadow-xl">
          <h3 className="text-xs font-bold text-vscode-text uppercase tracking-wider flex items-center gap-2 border-b border-vscode-border pb-2">
            <Layers size={14} className="text-vscode-statusbar" />
            1. BULK TABLE GENERATOR
          </h3>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-vscode-muted mb-1 font-medium">Dining Area / Section</label>
              {!isCustomArea ? (
                <select
                  value={bulkArea}
                  onChange={(e) => {
                    if (e.target.value === 'CUSTOM') {
                      setIsCustomArea(true);
                    } else {
                      setBulkArea(e.target.value);
                    }
                  }}
                  className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 focus:outline-none focus:border-vscode-statusbar"
                >
                  {existingSections.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec} Section
                    </option>
                  ))}
                  <option value="CUSTOM">+ Add New Custom Section...</option>
                </select>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter Custom Area (e.g. Rooftop)..."
                    value={customArea}
                    onChange={(e) => setCustomArea(e.target.value)}
                    className="flex-1 bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 focus:outline-none focus:border-vscode-statusbar"
                  />
                  <button
                    onClick={() => setIsCustomArea(false)}
                    className="px-2 bg-vscode-input text-vscode-muted hover:text-vscode-text rounded border border-vscode-border"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-vscode-muted mb-1 font-medium">Number of Tables to Generate</label>
              <input
                type="number"
                min="1"
                max="50"
                value={bulkCount}
                onChange={(e) => setBulkCount(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 font-mono focus:outline-none focus:border-vscode-statusbar"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-vscode-muted mb-1 font-medium">Default Seating Capacity</label>
              <select
                value={defaultCapacity}
                onChange={(e) => setDefaultCapacity(parseInt(e.target.value))}
                className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 font-mono focus:outline-none focus:border-vscode-statusbar"
              >
                <option value={2}>2 Persons (Couples Table)</option>
                <option value={4}>4 Persons (Standard Table)</option>
                <option value={6}>6 Persons (Family Table)</option>
                <option value={8}>8 Persons (Large Group)</option>
                <option value={10}>10 Persons (Banquet / Party)</option>
              </select>
            </div>

            <div className="flex items-end">
              <button
                onClick={handleGeneratePreview}
                className="w-full bg-vscode-accent hover:bg-vscode-statusbar text-white py-2 rounded font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-colors"
              >
                <Sparkles size={14} /> Generate Preview ({bulkCount} Tables)
              </button>
            </div>
          </div>

          {/* BULK PREVIEW CARDS */}
          {previewTables && previewTables.length > 0 && (
            <div className="mt-4 pt-4 border-t border-vscode-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-vscode-text">
                  PREVIEW GENERATED TABLES ({previewTables.length})
                </span>
                <button
                  onClick={handleSaveBulk}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-1.5 rounded font-bold text-xs flex items-center gap-1.5 shadow-lg transition-colors"
                >
                  <Check size={14} /> Confirm & Save All Tables
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-56 overflow-y-auto p-2 bg-vscode-editor rounded border border-vscode-border">
                {previewTables.map((t, idx) => (
                  <div
                    key={idx}
                    className="bg-vscode-sidebar border border-vscode-border rounded p-2 text-center space-y-1"
                  >
                    <span className="font-mono font-bold text-xs text-emerald-600 block">{t.table_number}</span>
                    <span className="text-[10px] text-vscode-muted block">{t.area}</span>
                    <select
                      value={t.capacity}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setPreviewTables((prev) =>
                          prev ? prev.map((item, i) => (i === idx ? { ...item, capacity: val } : item)) : null
                        );
                      }}
                      className="bg-vscode-input text-[10px] text-vscode-text px-1 py-0.5 rounded border border-vscode-border font-mono text-center w-full"
                    >
                      <option value={2}>2P</option>
                      <option value={4}>4P</option>
                      <option value={6}>6P</option>
                      <option value={8}>8P</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT 1 COL: SINGLE TABLE ADD FORM */}
        <div className="bg-vscode-sidebar border border-vscode-border rounded-xl p-5 space-y-4 shadow-xl">
          <h3 className="text-xs font-bold text-vscode-text uppercase tracking-wider flex items-center gap-2 border-b border-vscode-border pb-2">
            <Plus size={14} className="text-vscode-statusbar" />
            2. ADD SINGLE TABLE
          </h3>

          <form onSubmit={handleSaveSingle} className="space-y-3 text-xs">
            <div>
              <label className="block text-vscode-muted mb-1 font-medium">Table Number / Label</label>
              <input
                type="text"
                placeholder="e.g. T-12 or VIP-01..."
                value={singleNumber}
                onChange={(e) => setSingleNumber(e.target.value)}
                className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 font-mono focus:outline-none focus:border-vscode-statusbar"
                required
              />
            </div>

            <div>
              <label className="block text-vscode-muted mb-1 font-medium">Area / Section</label>
              <select
                value={singleArea}
                onChange={(e) => setSingleArea(e.target.value)}
                className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 focus:outline-none focus:border-vscode-statusbar"
              >
                {existingSections.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-vscode-muted mb-1 font-medium">Seating Capacity</label>
              <input
                type="number"
                min="1"
                max="20"
                value={singleCapacity}
                onChange={(e) => setSingleCapacity(parseInt(e.target.value) || 4)}
                className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 font-mono focus:outline-none focus:border-vscode-statusbar"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-vscode-input hover:bg-vscode-hover text-vscode-text py-2 rounded font-bold text-xs flex items-center justify-center gap-1.5 border border-vscode-border shadow-sm transition-colors mt-2"
            >
              <Plus size={14} /> Add Single Table
            </button>
          </form>
        </div>
      </div>

      {/* EXISTING REGISTERED TABLES LIST */}
      <div className="bg-vscode-sidebar border border-vscode-border rounded-xl p-5 space-y-4 shadow-xl">
        <h3 className="text-xs font-bold text-vscode-text uppercase tracking-wider flex items-center justify-between border-b border-vscode-border pb-2">
          <span className="flex items-center gap-2">
            <Grid size={14} className="text-vscode-statusbar" /> REGISTERED TABLES ({tables.length})
          </span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {tables.map((t) => (
            <div
              key={t.id}
              className="bg-vscode-editor border border-vscode-border rounded-lg p-3 flex flex-col justify-between group hover:border-vscode-statusbar transition-colors shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-sm text-vscode-text">{t.name}</span>
                  <button
                    onClick={() => onDeleteTable(t.id)}
                    className="text-vscode-muted hover:text-red-500 p-1 opacity-60 group-hover:opacity-100 transition-opacity"
                    title="Delete Table"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <span className="text-[10px] text-vscode-muted block mt-0.5">{t.area}</span>
              </div>

              <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-mono mt-2 pt-2 border-t border-vscode-border">
                <Users size={12} />
                <span>{t.capacity} Seats</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
