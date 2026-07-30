import React, { useState } from 'react';
import { 
  X, 
  Plus, 
  Eye, 
  Printer, 
  Trash2, 
  Utensils, 
  Users, 
  Receipt, 
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { TableArea, OrderItem } from '../../types/electron';

interface OccupiedTableModalProps {
  isOpen: boolean;
  onClose: () => void;
  table: TableArea | null;
  activeOrder?: { items: OrderItem[]; customerName?: string; customerPhone?: string } | null;
  onAddOrders: () => void;
  onReviewOrders: () => void;
  onPrintFinalBill: () => void;
  onCleanTable: () => void;
}

export const OccupiedTableModal: React.FC<OccupiedTableModalProps> = ({
  isOpen,
  onClose,
  table,
  activeOrder,
  onAddOrders,
  onReviewOrders,
  onPrintFinalBill,
  onCleanTable,
}) => {
  const [showConfirmClean, setShowConfirmClean] = useState(false);
  const [showReviewItems, setShowReviewItems] = useState(false);

  if (!isOpen || !table) return null;

  const items = activeOrder?.items || [];
  const itemCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const tax = subtotal * 0.05;
  const grandTotal = Math.round(subtotal + tax);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-vscode-sidebar border border-vscode-border rounded-xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-amber-600 text-white px-5 py-3.5 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-700/80 border border-amber-400/40 flex items-center justify-center font-mono font-black text-sm">
              {table.name}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base tracking-wide">TABLE {table.name}</h3>
                <span className="bg-amber-950 text-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border border-amber-500/40">
                  OCCUPIED
                </span>
              </div>
              <p className="text-[11px] text-amber-100 font-medium">
                {table.area} Section | {table.capacity} Seats | Guest: {activeOrder?.customerName || 'Walk-in Guest'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-amber-700 text-amber-100 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body / Active Running Bill Summary */}
        <div className="p-5 space-y-4 bg-vscode-editor">
          {/* Running Order Status Box */}
          <div className="bg-vscode-sidebar border border-vscode-border rounded-xl p-4 space-y-3 shadow-inner">
            <div className="flex items-center justify-between text-xs border-b border-vscode-border pb-2">
              <span className="text-vscode-muted font-medium flex items-center gap-1.5">
                <Utensils size={14} className="text-amber-500" />
                Active Running Bill:
              </span>
              <span className="font-mono text-emerald-400 font-bold">
                {itemCount} Items Ordered
              </span>
            </div>

            {/* Quick Preview of items */}
            {items.length === 0 ? (
              <div className="py-2 text-center text-vscode-muted text-xs italic">
                No items currently added to this table's order.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {items.slice(0, 4).map((item) => (
                  <div key={item.id} className="flex justify-between text-xs font-mono py-0.5">
                    <span className="text-vscode-text truncate max-w-[200px]">{item.name} x{item.quantity}</span>
                    <span className="text-emerald-500 font-semibold">₹{item.price * item.quantity}</span>
                  </div>
                ))}
                {items.length > 4 && (
                  <div className="text-[11px] text-vscode-muted text-center pt-1 italic">
                    + {items.length - 4} more items...
                  </div>
                )}
              </div>
            )}

            {/* Running Total Highlight */}
            <div className="flex items-center justify-between pt-2.5 border-t border-vscode-border text-xs font-mono">
              <span className="text-vscode-muted">Current Grand Total (incl 5% GST):</span>
              <span className="text-lg font-extrabold text-emerald-400">₹{grandTotal}</span>
            </div>
          </div>

          {/* Action Options Grid */}
          {!showConfirmClean && !showReviewItems && (
            <div className="grid grid-cols-2 gap-3 text-xs">
              {/* Option 1: Add Orders / Edit Cart */}
              <button
                onClick={onAddOrders}
                className="p-3.5 bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border hover:border-vscode-statusbar rounded-xl flex flex-col items-start gap-2 group transition-all shadow-md text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-vscode-accent text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Plus size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-vscode-text group-hover:text-vscode-statusbar">Add Orders / Edit Cart</h4>
                  <p className="text-[10px] text-vscode-muted mt-0.5">Add more food items or modify quantities</p>
                </div>
              </button>

              {/* Option 2: Review Orders */}
              <button
                onClick={() => setShowReviewItems(true)}
                className="p-3.5 bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border hover:border-vscode-statusbar rounded-xl flex flex-col items-start gap-2 group transition-all shadow-md text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Eye size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-vscode-text group-hover:text-sky-400">Review Full Order</h4>
                  <p className="text-[10px] text-vscode-muted mt-0.5">Inspect full order list & item details</p>
                </div>
              </button>

              {/* Option 3: Print Final Bill & Pay */}
              <button
                onClick={onPrintFinalBill}
                disabled={items.length === 0}
                className="p-3.5 bg-emerald-950/60 hover:bg-emerald-600 border border-emerald-600/60 hover:border-emerald-500 rounded-xl flex flex-col items-start gap-2 group transition-all shadow-md text-left disabled:opacity-50"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Printer size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-emerald-300 group-hover:text-white">Print Final Bill & Pay</h4>
                  <p className="text-[10px] text-emerald-400/80 group-hover:text-emerald-100 mt-0.5">Show UPI QR, receipt slip & collect payment</p>
                </div>
              </button>

              {/* Option 4: Clean / Release Table */}
              <button
                onClick={() => setShowConfirmClean(true)}
                className="p-3.5 bg-red-950/40 hover:bg-red-600 border border-red-800/50 hover:border-red-500 rounded-xl flex flex-col items-start gap-2 group transition-all shadow-md text-left"
              >
                <div className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-red-400 group-hover:text-white">Clean & Release Table</h4>
                  <p className="text-[10px] text-red-300/80 group-hover:text-red-100 mt-0.5">Clear active bill and set table to Available</p>
                </div>
              </button>
            </div>
          )}

          {/* Detailed Item Review Screen */}
          {showReviewItems && (
            <div className="space-y-3 text-xs bg-vscode-sidebar p-4 rounded-xl border border-vscode-border animate-in fade-in duration-150">
              <div className="flex items-center justify-between border-b border-vscode-border pb-2 font-bold text-vscode-text">
                <span className="flex items-center gap-1.5">
                  <Eye size={15} className="text-sky-400" /> Review Order Items ({items.length})
                </span>
                <button
                  onClick={() => setShowReviewItems(false)}
                  className="text-vscode-muted hover:text-white text-[11px] underline"
                >
                  ← Back to Options
                </button>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 font-mono">
                {items.map((item, idx) => (
                  <div key={item.id || idx} className="flex justify-between items-center bg-vscode-editor p-2 rounded border border-vscode-border">
                    <div>
                      <span className="font-bold text-vscode-text block">{item.name}</span>
                      <span className="text-[10px] text-vscode-muted">₹{item.price} each</span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-emerald-400 block">x{item.quantity} = ₹{item.price * item.quantity}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-vscode-border flex justify-between gap-2">
                <button
                  onClick={onAddOrders}
                  className="flex-1 bg-vscode-accent hover:bg-vscode-statusbar text-white py-2 rounded font-bold text-xs flex items-center justify-center gap-1"
                >
                  <Plus size={14} /> Add Items to Order
                </button>
                <button
                  onClick={onPrintFinalBill}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded font-bold text-xs flex items-center justify-center gap-1"
                >
                  <Printer size={14} /> Proceed to Billing
                </button>
              </div>
            </div>
          )}

          {/* Confirm Clean / Release Table View */}
          {showConfirmClean && (
            <div className="bg-red-950/60 border border-red-500/60 p-4 rounded-xl space-y-3 text-xs text-red-200 animate-in fade-in duration-150">
              <div className="flex items-center gap-2 font-bold text-red-300 text-sm">
                <AlertTriangle size={18} className="text-red-400" />
                <span>Clean & Release Table {table.name}?</span>
              </div>
              <p className="text-[11px] text-red-200/90 leading-relaxed">
                Are you sure you want to clear the active order for <strong className="text-white">Table {table.name}</strong>? This will clear all items and mark the table as <strong className="text-emerald-400">Available</strong>.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => {
                    onCleanTable();
                    setShowConfirmClean(false);
                    onClose();
                  }}
                  className="flex-1 bg-red-600 hover:bg-red-500 text-white py-2 rounded-lg font-bold text-xs shadow-md transition-colors"
                >
                  Yes, Clear & Release Table
                </button>
                <button
                  onClick={() => setShowConfirmClean(false)}
                  className="px-4 py-2 bg-vscode-input hover:bg-vscode-hover text-vscode-text rounded-lg border border-vscode-border text-xs font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-vscode-border bg-vscode-sidebar flex justify-between items-center text-xs text-vscode-muted">
          <span>Table Status: <strong className="text-amber-400 uppercase">{table.status}</strong></span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 bg-vscode-input hover:bg-vscode-hover text-vscode-text rounded-md border border-vscode-border text-xs font-medium"
          >
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
};
