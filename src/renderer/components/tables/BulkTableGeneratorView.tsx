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
  Check,
  PlusCircle,
  LayoutGrid,
  Save,
  Undo2,
  X,
  AlertCircle
} from 'lucide-react';
import { TableArea } from '../../types/electron';

interface BulkTableGeneratorViewProps {
  tables: TableArea[];
  onAddTable: (table: Omit<TableArea, 'id' | 'status'>) => void;
  onBulkAddTables: (tables: Omit<TableArea, 'id' | 'status'>[]) => void;
  onDeleteTable: (id: string) => void;
  onEditTable?: (id: string, updated: Omit<TableArea, 'id' | 'status'>) => void;
  onBulkDeleteTables?: (ids: string[]) => void;
}

const renderTableVisual = (capacity: number) => {
  const seats = Math.min(Math.max(capacity, 1), 12);
  return (
    <div className="relative w-16 h-16 flex items-center justify-center bg-vscode-accent/20 border-2 border-vscode-statusbar/50 rounded-full transition-all duration-300 shadow-inner my-2">
      <div className="text-[11px] font-extrabold text-vscode-statusbar font-mono tracking-tight flex flex-col items-center">
        <span>{seats}</span>
        <span className="text-[8px] uppercase text-vscode-muted font-semibold">Cap</span>
      </div>
      {/* Draw seats around the circle using theme variables */}
      {Array.from({ length: seats }).map((_, i) => {
        const angle = (i * 360) / seats;
        const radius = 28; // radius in px
        const x = Math.cos((angle * Math.PI) / 180) * radius;
        const y = Math.sin((angle * Math.PI) / 180) * radius;
        return (
          <div
            key={i}
            style={{
              transform: `translate(${x}px, ${y}px)`,
            }}
            className="absolute w-2.5 h-2.5 rounded-full bg-vscode-statusbar border border-vscode-editor shadow-sm transition-all duration-300 scale-90 hover:scale-110"
          />
        );
      })}
    </div>
  );
};

export const BulkTableGeneratorView: React.FC<BulkTableGeneratorViewProps> = ({
  tables,
  onAddTable,
  onBulkAddTables,
  onDeleteTable,
  onEditTable,
  onBulkDeleteTables,
}) => {
  // Existing & Custom Sections State
  const [customSectionsList, setCustomSectionsList] = useState<string[]>([]);
  const existingSections = Array.from(
    new Set([
      'Main Dining',
      ...tables.map((t) => t.area || 'Main Dining'),
      ...customSectionsList,
    ])
  );

  // Bulk Generator Parameters State
  const [bulkArea, setBulkArea] = useState<string>(existingSections[0] || 'Main Dining');
  const [bulkCount, setBulkCount] = useState<number>(10);
  const [bulkCapacity, setBulkCapacity] = useState<number>(4);

  // Draft Generated Layout State (Populated AFTER clicking "Generate Layout")
  const [generatedTables, setGeneratedTables] = useState<
    Array<{ id: string; name: string; area: string; capacity: number }> | null
  >(null);

  // Custom Section UI State
  const [isCustomArea, setIsCustomArea] = useState<boolean>(false);
  const [customArea, setCustomArea] = useState<string>('');

  // Single Table Form State
  const [singleName, setSingleName] = useState<string>('');
  const [singleArea, setSingleArea] = useState<string>(existingSections[0] || 'Main Dining');
  const [singleCapacity, setSingleCapacity] = useState<number>(4);

  // Multi-select & Catalog Filter State
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editArea, setEditArea] = useState<string>('Main Dining');
  const [editCapacity, setEditCapacity] = useState<number>(4);
  const [sectionFilter, setSectionFilter] = useState<string>('All');

  // Success Notification Banner State
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  // Add custom section
  const handleCreateNewSection = (sectionName: string) => {
    const trimmed = sectionName.trim();
    if (!trimmed) return;
    if (!existingSections.includes(trimmed)) {
      setCustomSectionsList((prev) => [...prev, trimmed]);
    }
    setBulkArea(trimmed);
    setSingleArea(trimmed);
    setIsCustomArea(false);
    setCustomArea('');
    showSuccess(`Area "${trimmed}" created!`);
  };

  // STEP 1: Generate Layout Draft (Triggered by "Generate Layout" button)
  const handleGenerateLayout = () => {
    const count = Math.min(Math.max(bulkCount, 1), 50);
    const areaName = bulkArea || 'Main Dining';
    const prefix = areaName
      .split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3);

    const generated = Array.from({ length: count }, (_, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      return {
        id: `draft-${Date.now()}-${idx}`,
        name: `${prefix || 'TBL'}-${num}`,
        area: areaName,
        capacity: bulkCapacity || 4,
      };
    });

    setGeneratedTables(generated);
  };

  // STEP 2: Save All Drafted Tables to Database
  const handleSaveBulkTables = () => {
    if (!generatedTables || generatedTables.length === 0) return;

    onBulkAddTables(
      generatedTables.map((t) => ({
        name: t.name,
        area: t.area,
        capacity: t.capacity,
      }))
    );

    const savedCount = generatedTables.length;
    setGeneratedTables(null);
    showSuccess(`Successfully saved ${savedCount} tables to database!`);
  };

  // Single Table Form Submission
  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleName.trim()) return;

    onAddTable({
      name: singleName.trim(),
      area: singleArea || 'Main Dining',
      capacity: Number(singleCapacity) || 4,
    });

    showSuccess(`Table "${singleName}" registered!`);
    setSingleName('');
  };

  // Multi-select & Bulk Delete
  const toggleSelectTable = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleSelectAll = (filteredTables: TableArea[]) => {
    if (selectedIds.size === filteredTables.length && filteredTables.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredTables.map((t) => t.id)));
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedIds.size} selected table(s)?`)) return;

    if (onBulkDeleteTables) {
      onBulkDeleteTables(Array.from(selectedIds));
    } else {
      selectedIds.forEach((id) => onDeleteTable(id));
    }
    setSelectedIds(new Set());
    showSuccess('Selected tables deleted.');
  };

  // Catalog Table Edit
  const startEditing = (t: TableArea) => {
    setEditingTableId(t.id);
    setEditName(t.name);
    setEditArea(t.area || 'Main Dining');
    setEditCapacity(t.capacity || 4);
  };

  const saveEditing = (id: string) => {
    if (onEditTable) {
      onEditTable(id, {
        name: editName,
        area: editArea,
        capacity: Number(editCapacity) || 4,
      });
    }
    setEditingTableId(null);
    showSuccess(`Table updated successfully.`);
  };

  const filteredCatalog = tables.filter((t) => {
    if (sectionFilter === 'All') return true;
    return (t.area || 'Main Dining') === sectionFilter;
  });

  return (
    <div className="flex-1 p-6 bg-vscode-editor text-vscode-text space-y-4 flex flex-col overflow-hidden min-h-0 select-none w-full">
      {/* Success Notification Banner */}
      {successMsg && (
        <div className="bg-vscode-selection/40 border border-vscode-statusbar text-vscode-text px-4 py-2.5 rounded-xl flex items-center justify-between text-xs font-bold animate-in fade-in duration-200 flex-shrink-0">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-vscode-statusbar" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-vscode-muted hover:text-vscode-text">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 min-h-0 overflow-hidden items-stretch">
        {/* Left Column: Bulk Area & Table Setup (when generatedTables === null) OR Layout Summary (when generatedTables !== null) */}
        <div className="md:col-span-1 space-y-5 overflow-y-auto max-h-full pr-1 flex-shrink-0 min-h-0">
          {!generatedTables ? (
            /* SETUP CARD 1: Bulk Area & Table Setup */
            <div className="bg-vscode-sidebar border border-vscode-border shadow-xl rounded-2xl overflow-hidden">
              <div className="border-b border-vscode-border bg-vscode-input/30 px-5 py-4">
                <h3 className="text-sm font-bold text-vscode-text flex items-center gap-2">
                  <PlusCircle className="h-4 w-4 text-vscode-statusbar animate-pulse" />
                  Bulk Area & Table Setup
                </h3>
                <p className="text-xs text-vscode-muted mt-0.5">
                  Define an area and instantly generate multiple tables.
                </p>
              </div>

              <div className="p-5 space-y-4">
                {/* Section / Area */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-vscode-muted">
                    Section / Area
                  </label>
                  {!isCustomArea ? (
                    <div className="space-y-2">
                      <select
                        value={bulkArea}
                        onChange={(e) => {
                          if (e.target.value === '__new__') {
                            setIsCustomArea(true);
                          } else {
                            setBulkArea(e.target.value);
                            setSingleArea(e.target.value);
                          }
                        }}
                        className="w-full h-10 bg-vscode-input text-vscode-text border border-vscode-border rounded-xl px-3 text-sm font-semibold focus:outline-none focus:border-vscode-statusbar"
                      >
                        {existingSections.map((sec) => (
                          <option key={sec} value={sec}>
                            {sec}
                          </option>
                        ))}
                        <option value="__new__" className="font-bold text-vscode-statusbar">
                          + Create New Area...
                        </option>
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="e.g. Terrace, Main Hall"
                          value={customArea}
                          onChange={(e) => setCustomArea(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleCreateNewSection(customArea);
                            } else if (e.key === 'Escape') {
                              setIsCustomArea(false);
                            }
                          }}
                          autoFocus
                          className="h-10 flex-1 bg-vscode-input text-vscode-text rounded-xl border border-vscode-statusbar px-3 text-sm font-medium focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCreateNewSection(customArea)}
                          className="h-10 px-3 bg-vscode-accent hover:bg-vscode-statusbar text-white rounded-xl text-xs font-bold whitespace-nowrap border border-vscode-statusbar"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomArea(false);
                            setCustomArea('');
                          }}
                          className="h-10 px-3 bg-vscode-input hover:bg-vscode-hover text-vscode-muted hover:text-vscode-text rounded-xl border border-vscode-border text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Total Number of Tables */}
                <div className="space-y-1.5 pt-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-vscode-muted">
                    Total Number of Tables
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    placeholder="e.g. 10"
                    value={bulkCount || ''}
                    onChange={(e) => setBulkCount(parseInt(e.target.value) || 0)}
                    className="w-full h-10 bg-vscode-input text-vscode-text border border-vscode-border rounded-xl px-3 text-sm font-mono font-bold focus:outline-none focus:border-vscode-statusbar"
                  />
                </div>

                {/* Default Seats / Capacity */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between items-center">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-vscode-muted">
                      Default Seats / Capacity
                    </label>
                    <div className="flex items-center gap-1.5 bg-vscode-input px-2 py-0.5 border border-vscode-border rounded-lg">
                      <button
                        type="button"
                        onClick={() => setBulkCapacity(Math.max(1, bulkCapacity - 1))}
                        className="w-5 h-5 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded text-xs font-black text-vscode-muted hover:text-vscode-text"
                        title="Decrease Capacity (-)"
                      >
                        -
                      </button>
                      <span className="font-mono text-xs font-bold text-vscode-statusbar">
                        {bulkCapacity} Seats
                      </span>
                      <button
                        type="button"
                        onClick={() => setBulkCapacity(Math.min(12, bulkCapacity + 1))}
                        className="w-5 h-5 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded text-xs font-black text-vscode-muted hover:text-vscode-text"
                        title="Increase Capacity (+)"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Generate Layout Action Button */}
                <div className="pt-3">
                  <button
                    type="button"
                    onClick={handleGenerateLayout}
                    className="w-full h-10 rounded-xl bg-vscode-accent hover:bg-vscode-statusbar text-white font-bold uppercase tracking-wider text-xs shadow-md transition-all flex items-center justify-center gap-2 border border-vscode-statusbar active:scale-98"
                  >
                    <Sparkles size={15} />
                    Generate Layout
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* SETUP CARD 2: Layout Summary (After clicking "Generate Layout") */
            <div className="bg-vscode-sidebar border border-vscode-border shadow-xl rounded-2xl overflow-hidden animate-in fade-in duration-300">
              <div className="border-b border-vscode-border bg-vscode-input/30 px-5 py-4">
                <h3 className="text-sm font-bold text-vscode-text flex items-center gap-2">
                  <LayoutGrid className="h-4 w-4 text-vscode-statusbar" />
                  Layout Summary
                </h3>
                <p className="text-xs text-vscode-muted mt-0.5">
                  Review and save your generated layout.
                </p>
              </div>

              <div className="p-5 space-y-4">
                <div className="space-y-3.5 text-xs">
                  <div className="flex justify-between border-b border-vscode-border pb-2.5">
                    <span className="font-bold text-vscode-muted uppercase tracking-wider">
                      Area / Section
                    </span>
                    <span className="font-bold text-vscode-text">{bulkArea || 'Main Dining'}</span>
                  </div>
                  <div className="flex justify-between border-b border-vscode-border pb-2.5">
                    <span className="font-bold text-vscode-muted uppercase tracking-wider">
                      Total Tables
                    </span>
                    <span className="font-mono font-bold text-vscode-text">{generatedTables.length}</span>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={handleSaveBulkTables}
                    className="w-full h-11 rounded-xl bg-vscode-accent hover:bg-vscode-statusbar text-white font-bold uppercase tracking-wider text-xs shadow-md flex items-center justify-center gap-2 transition-all border border-vscode-statusbar"
                  >
                    <Save className="h-4 w-4" />
                    Save All Tables
                  </button>
                  <button
                    type="button"
                    onClick={() => setGeneratedTables(null)}
                    className="w-full h-10 rounded-xl border border-vscode-border hover:bg-vscode-hover text-vscode-text font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Back / Reset
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Add Single Table Box */}
          <div className="bg-vscode-sidebar border border-vscode-border shadow-xl rounded-2xl overflow-hidden">
            <div className="border-b border-vscode-border bg-vscode-input/30 px-5 py-4">
              <h3 className="text-sm font-bold text-vscode-text flex items-center gap-2">
                <Utensils className="h-4 w-4 text-vscode-statusbar animate-pulse" />
                Single Table Registration
              </h3>
              <p className="text-xs text-vscode-muted mt-0.5">
                Register an individual table with custom capacity.
              </p>
            </div>
            <form onSubmit={handleAddSingle} className="p-5 space-y-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-vscode-muted block mb-1.5">
                  Table Identifier
                </label>
                <input
                  type="text"
                  placeholder="e.g. VIP-01, Rooftop-A"
                  value={singleName}
                  onChange={(e) => setSingleName(e.target.value)}
                  className="w-full h-10 bg-vscode-input text-vscode-text border border-vscode-border rounded-xl px-3 text-sm font-mono font-bold focus:outline-none focus:border-vscode-statusbar"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-vscode-muted block">
                  Section / Area
                </label>
                {!isCustomArea ? (
                  <select
                    value={singleArea}
                    onChange={(e) => {
                      if (e.target.value === '__new__') {
                        setIsCustomArea(true);
                      } else {
                        setSingleArea(e.target.value);
                        setBulkArea(e.target.value);
                      }
                    }}
                    className="w-full h-10 bg-vscode-input text-vscode-text border border-vscode-border rounded-xl px-3 text-sm font-semibold focus:outline-none focus:border-vscode-statusbar"
                  >
                    {existingSections.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                    <option value="__new__" className="font-bold text-vscode-statusbar">
                      + Create New Area...
                    </option>
                  </select>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. Terrace, Main Hall"
                      value={customArea}
                      onChange={(e) => setCustomArea(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCreateNewSection(customArea);
                        } else if (e.key === 'Escape') {
                          setIsCustomArea(false);
                        }
                      }}
                      autoFocus
                      className="h-10 flex-1 bg-vscode-input text-vscode-text rounded-xl border border-vscode-statusbar px-3 text-sm font-medium focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleCreateNewSection(customArea)}
                      className="h-10 px-3 bg-vscode-accent hover:bg-vscode-statusbar text-white rounded-xl text-xs font-bold whitespace-nowrap border border-vscode-statusbar"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomArea(false);
                        setCustomArea('');
                      }}
                      className="h-10 px-3 bg-vscode-input hover:bg-vscode-hover text-vscode-muted hover:text-vscode-text rounded-xl border border-vscode-border text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-vscode-muted">
                    Seats / Capacity
                  </label>
                  <div className="flex items-center gap-1.5 bg-vscode-input px-2 py-1 border border-vscode-border rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSingleCapacity(Math.max(1, singleCapacity - 1))}
                      className="w-6 h-6 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded-lg text-xs font-black text-vscode-muted hover:text-vscode-text"
                      title="Decrease Seats (-)"
                    >
                      -
                    </button>
                    <span className="font-mono text-xs font-bold text-vscode-text px-1">
                      {singleCapacity} Seats
                    </span>
                    <button
                      type="button"
                      onClick={() => setSingleCapacity(Math.min(12, singleCapacity + 1))}
                      className="w-6 h-6 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded-lg text-xs font-black text-vscode-muted hover:text-vscode-text"
                      title="Increase Seats (+)"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-vscode-accent hover:bg-vscode-statusbar text-white font-bold uppercase tracking-wider text-xs shadow-md transition-all flex items-center justify-center gap-2 border border-vscode-statusbar active:scale-98"
                >
                  <Plus size={15} />
                  Register Single Table
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column: Registered Catalog (when generatedTables === null) OR Interactive Layout Editor (when generatedTables !== null) */}
        <div className="md:col-span-2 space-y-4 flex flex-col flex-1 min-h-0 overflow-hidden">
          {generatedTables ? (
            /* DRAFT INTERACTIVE LAYOUT EDITOR (After clicking "Generate Layout") */
            <div className="space-y-4 flex flex-col flex-1 min-h-0 overflow-hidden animate-in fade-in duration-300">
              <div className="flex items-center justify-between pb-2 border-b border-vscode-border flex-shrink-0">
                <div>
                  <h3 className="text-lg font-extrabold text-vscode-text tracking-tight">
                    Interactive Layout Editor
                  </h3>
                  <p className="text-xs text-vscode-muted mt-0.5">
                    Customize table numbers and capacities below
                  </p>
                </div>
                <span className="text-xs font-bold bg-vscode-selection/40 text-vscode-statusbar px-3 py-1 rounded-xl border border-vscode-statusbar/40 font-mono">
                  {generatedTables.length} Tables Drafted
                </span>
              </div>

              {/* DRAFT CARDS GRID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto flex-1 min-h-0 pr-1.5 pb-8">
                {generatedTables.map((t, idx) => (
                  <div
                    key={t.id}
                    className="relative overflow-hidden bg-vscode-sidebar backdrop-blur-md p-4 rounded-2xl border border-vscode-border hover:border-vscode-statusbar transition-all duration-300 shadow-md flex flex-col items-center justify-between min-h-[230px] h-auto group hover:shadow-lg"
                  >
                    {/* Table Header Label */}
                    <div className="w-full flex justify-between items-center text-[10px] uppercase font-bold tracking-wider text-vscode-muted pb-2 border-b border-vscode-border">
                      <span>Table #{idx + 1}</span>
                      <span className="bg-vscode-selection/40 text-vscode-statusbar px-2 py-0.5 rounded-lg border border-vscode-statusbar/40 font-mono">
                        Cap: {t.capacity}
                      </span>
                    </div>

                    {/* Circular Table Visual */}
                    <div className="my-3 py-1 flex justify-center items-center">
                      {renderTableVisual(t.capacity)}
                    </div>

                    {/* Table Name Identifier Input */}
                    <div className="w-full space-y-1 mt-1">
                      <label className="text-[9px] uppercase font-bold text-vscode-muted tracking-wide">
                        Identifier
                      </label>
                      <input
                        type="text"
                        value={t.name}
                        onChange={(e) => {
                          const updated = [...generatedTables];
                          updated[idx].name = e.target.value;
                          setGeneratedTables(updated);
                        }}
                        className="w-full h-8 rounded-xl text-xs font-bold text-center bg-vscode-input border border-vscode-border text-vscode-text focus:outline-none focus:border-vscode-statusbar font-mono"
                      />
                    </div>

                    {/* Capacity Adjuster (- / + buttons) */}
                    <div className="w-full space-y-1 mt-2 flex-shrink-0">
                      <div className="flex items-center justify-between bg-vscode-input border border-vscode-border p-0.5 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...generatedTables];
                            updated[idx].capacity = Math.max(1, updated[idx].capacity - 1);
                            setGeneratedTables(updated);
                          }}
                          className="w-7 h-7 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded-lg text-xs font-black transition-all text-vscode-muted hover:text-vscode-text"
                          title="Decrease seats (-)"
                        >
                          -
                        </button>
                        <span className="font-mono font-extrabold text-xs text-vscode-text">
                          {t.capacity}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...generatedTables];
                            updated[idx].capacity = Math.min(12, updated[idx].capacity + 1);
                            setGeneratedTables(updated);
                          }}
                          className="w-7 h-7 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded-lg text-xs font-black transition-all text-vscode-muted hover:text-vscode-text"
                          title="Increase seats (+)"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* REGISTERED TABLES CATALOG (Before clicking "Generate Layout") */
            <div className="space-y-4 flex flex-col flex-1 min-h-0 overflow-hidden animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-vscode-border flex-shrink-0">
                <div>
                  <h3 className="text-lg font-extrabold text-vscode-text tracking-tight">
                    Tables Catalog
                  </h3>
                  <p className="text-xs text-vscode-muted mt-0.5">
                    Manage registered tables and floor plans ({filteredCatalog.length} shown)
                  </p>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  {selectedIds.size > 0 && (
                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      className="h-9 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-600 text-rose-400 hover:text-white font-bold text-xs flex items-center gap-1.5 border border-rose-500/30 transition-all shadow-sm"
                    >
                      <Trash2 size={13} />
                      Remove ({selectedIds.size})
                    </button>
                  )}

                  <div className="w-40">
                    <select
                      value={sectionFilter}
                      onChange={(e) => setSectionFilter(e.target.value)}
                      className="w-full h-9 rounded-xl border border-vscode-border text-xs font-semibold bg-vscode-input text-vscode-text px-2.5 focus:outline-none focus:border-vscode-statusbar"
                    >
                      <option value="All">All Areas</option>
                      {existingSections.map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Checkbox Header */}
              {filteredCatalog.length > 0 && (
                <div className="flex items-center justify-between text-xs px-1 text-vscode-muted flex-shrink-0">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={
                        selectedIds.size === filteredCatalog.length && filteredCatalog.length > 0
                      }
                      onChange={() => toggleSelectAll(filteredCatalog)}
                      className="rounded border-vscode-border bg-vscode-input accent-vscode-statusbar cursor-pointer"
                    />
                    <span>
                      Select All in view ({selectedIds.size}/{filteredCatalog.length} selected)
                    </span>
                  </label>
                </div>
              )}

              {/* Registered Tables Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 overflow-y-auto flex-1 min-h-0 pr-1.5 pb-8">
                {filteredCatalog.map((tbl) => {
                  const isEditing = editingTableId === tbl.id;
                  const isSelected = selectedIds.has(tbl.id);

                  if (isEditing) {
                    return (
                      <div
                        key={tbl.id}
                        className="bg-vscode-sidebar p-4 rounded-2xl border-2 border-vscode-statusbar space-y-3 shadow-lg flex flex-col justify-between min-h-[180px] h-auto"
                      >
                        <div className="flex items-center justify-between border-b border-vscode-border pb-2">
                          <span className="text-xs font-bold text-vscode-statusbar">Editing Table</span>
                          <button
                            type="button"
                            onClick={() => setEditingTableId(null)}
                            className="text-vscode-muted hover:text-vscode-text text-xs"
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <div>
                          <label className="text-[10px] uppercase font-bold text-vscode-muted block mb-1">
                            Table Name
                          </label>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] uppercase font-bold text-vscode-muted block mb-1">
                              Area
                            </label>
                            <select
                              value={editArea}
                              onChange={(e) => setEditArea(e.target.value)}
                              className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded-xl px-2 py-1.5 text-xs focus:outline-none"
                            >
                              {existingSections.map((sec) => (
                                <option key={sec} value={sec}>
                                  {sec}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-bold text-vscode-muted block mb-1">
                              Seats / Capacity
                            </label>
                            <div className="flex items-center justify-between bg-vscode-input border border-vscode-border rounded-xl p-0.5">
                              <button
                                type="button"
                                onClick={() => setEditCapacity(Math.max(1, editCapacity - 1))}
                                className="w-7 h-7 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded-lg text-xs font-black text-vscode-muted hover:text-vscode-text"
                                title="Decrease Seats (-)"
                              >
                                -
                              </button>
                              <span className="font-mono font-extrabold text-xs text-vscode-text">
                                {editCapacity}
                              </span>
                              <button
                                type="button"
                                onClick={() => setEditCapacity(Math.min(12, editCapacity + 1))}
                                className="w-7 h-7 flex items-center justify-center bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border rounded-lg text-xs font-black text-vscode-muted hover:text-vscode-text"
                                title="Increase Seats (+)"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2 pt-1 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => saveEditing(tbl.id)}
                            className="flex-1 bg-vscode-accent hover:bg-vscode-statusbar text-white rounded-xl py-1.5 text-xs font-bold"
                          >
                            Save Changes
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTableId(null)}
                            className="px-3 bg-vscode-input hover:bg-vscode-hover text-vscode-muted hover:text-vscode-text rounded-xl py-1.5 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={tbl.id}
                      className={`shadow-md hover:shadow-lg transition-all duration-300 bg-vscode-sidebar border relative overflow-hidden group rounded-2xl flex flex-col justify-between p-4 min-h-[180px] h-auto ${
                        isSelected
                          ? 'border-vscode-statusbar bg-vscode-selection/20'
                          : 'border-vscode-border hover:border-vscode-statusbar/60'
                      }`}
                    >
                      {/* Checkbox Top Right */}
                      <div className="absolute top-3 right-3 z-10">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectTable(tbl.id)}
                          className="rounded border-vscode-border bg-vscode-input accent-vscode-statusbar cursor-pointer"
                        />
                      </div>

                      <div className="flex justify-between items-start gap-4 pr-6 flex-1">
                        <div className="space-y-1">
                          <span
                            className={`text-[9px] uppercase font-bold px-2.5 py-0.5 rounded-full border tracking-wide inline-block ${
                              tbl.status === 'available'
                                ? 'bg-vscode-selection/30 text-vscode-statusbar border-vscode-statusbar/30'
                                : tbl.status === 'occupied'
                                ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            }`}
                          >
                            {tbl.status || 'AVAILABLE'}
                          </span>
                          <h4 className="text-base font-extrabold text-vscode-text group-hover:text-vscode-statusbar transition-colors pt-1.5">
                            Table {tbl.name}
                          </h4>
                          <p className="text-[10px] text-vscode-muted uppercase tracking-wider font-semibold">
                            Area: {tbl.area || 'Main Dining'}
                          </p>
                        </div>

                        {/* Dynamic visual of table seats */}
                        <div className="flex-shrink-0 scale-75 origin-top-right">
                          {renderTableVisual(tbl.capacity || 4)}
                        </div>
                      </div>

                      <div className="flex justify-between items-center pt-3 border-t border-vscode-border mt-3 flex-shrink-0">
                        <span className="text-[10px] bg-vscode-input px-2.5 py-0.5 border border-vscode-border rounded-lg font-bold text-vscode-muted">
                          {tbl.capacity || 4} Seats
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditing(tbl)}
                            title="Edit Table"
                            className="w-7 h-7 flex items-center justify-center rounded-lg border border-vscode-border hover:bg-vscode-hover transition-all text-vscode-text hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Remove table "${tbl.name}"?`)) {
                                onDeleteTable(tbl.id);
                              }
                            }}
                            title="Remove Table"
                            className="w-7 h-7 flex items-center justify-center rounded-lg bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white border border-transparent hover:border-rose-500/20 transition-all"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredCatalog.length === 0 && (
                <div className="py-16 text-center border border-dashed border-vscode-border bg-vscode-sidebar/50 rounded-2xl">
                  <LayoutGrid className="h-8 w-8 text-vscode-muted mx-auto mb-2" />
                  <h3 className="text-xs font-bold text-vscode-text">No Tables Registered</h3>
                  <p className="text-[11px] text-vscode-muted font-medium max-w-xs mx-auto mt-0.5">
                    Use the bulk setup or single table addition form on the left to generate dining tables.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
