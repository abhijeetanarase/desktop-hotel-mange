import React, { useState } from 'react';
import { 
  Printer, 
  X, 
  QrCode, 
  Banknote, 
  CreditCard, 
  CheckCircle2, 
  Receipt,
  Utensils,
  ShieldCheck,
  Smartphone
} from 'lucide-react';
import { OrderItem } from '../../types/electron';

interface PaymentReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmPrint: () => void;
  tableNumber: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  discountAmount: number;
  grandTotal: number;
  paymentMethod: 'cash' | 'card' | 'upi';
  onPaymentMethodChange: (method: 'cash' | 'card' | 'upi') => void;
  isProcessing: boolean;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  isOpen,
  onClose,
  onConfirmPrint,
  tableNumber,
  customerName,
  customerPhone,
  items,
  subtotal,
  tax,
  discountAmount,
  grandTotal,
  paymentMethod,
  onPaymentMethodChange,
  isProcessing,
}) => {
  const [cashTendered, setCashTendered] = useState<string>(grandTotal.toString());

  if (!isOpen) return null;

  const tenderedNum = parseFloat(cashTendered) || 0;
  const changeDue = Math.max(0, tenderedNum - grandTotal);
  const orderId = `INV-${Date.now().toString().slice(-6)}`;
  const dateString = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // Dynamic QR Code SVG matrix generator for UPI Payment
  const upiString = `upi://pay?pa=royalpalace@upi&pn=Royal%20Palace%20Hotel&am=${grandTotal}&cu=INR`;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 select-none">
      <div className="bg-vscode-sidebar border border-vscode-border rounded-xl shadow-2xl w-full max-w-3xl flex flex-col md:flex-row overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[90vh]">
        
        {/* LEFT COLUMN: TAX INVOICE RECEIPT SLIP PREVIEW */}
        <div className="flex-1 p-4 bg-gray-100 text-black flex flex-col overflow-y-auto max-h-[75vh] border-b md:border-b-0 md:border-r border-gray-300">
          <div className="bg-white text-black p-5 rounded-lg border border-gray-300 shadow-sm font-mono text-xs space-y-3 relative">
            
            {/* Stamp Badge */}
            <div className="absolute top-4 right-4 border-2 border-emerald-600 text-emerald-700 px-2 py-0.5 rounded font-black text-[10px] uppercase tracking-wider rotate-6 opacity-80">
              PENDING PAYMENT
            </div>

            {/* Header */}
            <div className="text-center border-b border-black pb-3 space-y-0.5">
              <h2 className="font-extrabold text-base tracking-wider uppercase text-gray-900">
                ROYAL PALACE HOTEL & RESTAURANT
              </h2>
              <p className="text-[10px] text-gray-600">GSTIN: 27AAAAA0000A1Z5 | FSSAI: 11521000001234</p>
              <p className="text-[10px] text-gray-600">Grand Highway Road, City Center</p>
              <p className="text-[10px] text-gray-500 font-bold mt-1">TAX INVOICE & PAYMENT SLIP</p>
            </div>

            {/* Meta Info */}
            <div className="grid grid-cols-2 gap-2 text-[11px] py-1 border-b border-dashed border-gray-400">
              <div>
                <span className="text-gray-500 block">INVOICE NO:</span>
                <span className="font-bold text-black">{orderId}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 block">DATE & TIME:</span>
                <span className="font-semibold text-black">{dateString}</span>
              </div>
              <div>
                <span className="text-gray-500 block">TABLE / TYPE:</span>
                <span className="font-extrabold text-sm text-emerald-800">{tableNumber || 'Takeaway'}</span>
              </div>
              <div className="text-right">
                <span className="text-gray-500 block">GUEST NAME:</span>
                <span className="font-semibold text-black">{customerName || 'Walk-in Guest'}</span>
              </div>
            </div>

            {/* Order Items Table */}
            <div className="space-y-1.5 py-1">
              <div className="flex justify-between text-[10px] font-bold border-b border-black pb-1 text-gray-700">
                <span className="w-1/2">ITEM DESCRIPTION</span>
                <span className="w-1/6 text-center">QTY</span>
                <span className="w-1/6 text-right">RATE</span>
                <span className="w-1/6 text-right">AMOUNT</span>
              </div>

              {items.map((item, idx) => (
                <div key={item.id || idx} className="flex justify-between text-xs py-0.5 border-b border-gray-100">
                  <span className="w-1/2 font-semibold text-gray-900 truncate pr-1">{item.name}</span>
                  <span className="w-1/6 text-center font-bold">{item.quantity}</span>
                  <span className="w-1/6 text-right text-gray-600">₹{item.price}</span>
                  <span className="w-1/6 text-right font-bold">₹{item.price * item.quantity}</span>
                </div>
              ))}
            </div>

            {/* Calculations Breakdown */}
            <div className="border-t border-black pt-2 space-y-1 text-xs font-mono">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal ({items.reduce((acc, i) => acc + i.quantity, 0)} Items)</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>-₹{discountAmount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-gray-600">
                <span>CGST (2.5%) + SGST (2.5%)</span>
                <span>₹{tax.toFixed(2)}</span>
              </div>

              <div className="flex justify-between text-black font-black text-sm pt-2 border-t-2 border-black">
                <span>GRAND TOTAL</span>
                <span className="text-emerald-700 text-base">₹{grandTotal}</span>
              </div>
            </div>

            {/* Payment Method Badge */}
            <div className="pt-2 border-t border-dashed border-gray-400 flex items-center justify-between text-[11px]">
              <span className="text-gray-600">SELECTED PAYMENT:</span>
              <span className="font-extrabold uppercase px-2 py-0.5 bg-gray-200 text-black rounded border border-gray-400">
                {paymentMethod === 'upi' ? 'UPI (QR SCAN)' : paymentMethod.toUpperCase()}
              </span>
            </div>

            <div className="text-center text-[10px] text-gray-500 pt-1 italic">
              Thank you for dining with us! Have a great day!
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: PAYMENT SELECTOR, QR CODE DISPLAY & PRINT BUTTON */}
        <div className="w-full md:w-96 p-4 bg-vscode-sidebar text-vscode-text flex flex-col justify-between space-y-4">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between border-b border-vscode-border pb-3">
              <div className="flex items-center gap-2">
                <Receipt size={20} className="text-vscode-statusbar" />
                <div>
                  <h3 className="font-bold text-sm text-white">Payment & Print Receipt</h3>
                  <p className="text-[10px] text-vscode-muted">Scan QR or select payment mode</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1 rounded hover:bg-vscode-hover text-vscode-muted hover:text-vscode-text transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Grand Total Highlight */}
            <div className="my-3 p-3 bg-vscode-editor border border-vscode-border rounded-lg text-center">
              <span className="text-[10px] uppercase font-bold text-vscode-muted tracking-wider block">AMOUNT TO PAY</span>
              <span className="text-2xl font-extrabold text-emerald-500 font-mono">₹{grandTotal}</span>
            </div>

            {/* Payment Mode Selector Tabs */}
            <div className="space-y-1.5 mb-3">
              <label className="text-[11px] font-semibold text-vscode-muted block">Select Payment Mode:</label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onPaymentMethodChange('upi')}
                  className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-bold transition-all ${
                    paymentMethod === 'upi'
                      ? 'bg-vscode-accent border-vscode-statusbar text-white shadow-md ring-1 ring-vscode-statusbar'
                      : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
                  }`}
                >
                  <QrCode size={18} />
                  <span>UPI / QR</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPaymentMethodChange('cash')}
                  className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-bold transition-all ${
                    paymentMethod === 'cash'
                      ? 'bg-vscode-accent border-vscode-statusbar text-white shadow-md ring-1 ring-vscode-statusbar'
                      : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
                  }`}
                >
                  <Banknote size={18} />
                  <span>Cash</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPaymentMethodChange('card')}
                  className={`py-2 px-2 rounded-lg border flex flex-col items-center gap-1 text-xs font-bold transition-all ${
                    paymentMethod === 'card'
                      ? 'bg-vscode-accent border-vscode-statusbar text-white shadow-md ring-1 ring-vscode-statusbar'
                      : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
                  }`}
                >
                  <CreditCard size={18} />
                  <span>Card / POS</span>
                </button>
              </div>
            </div>

            {/* PAYMENT DETAILS PANEL ACCORDING TO MODE */}
            {paymentMethod === 'upi' && (
              <div className="bg-white p-4 rounded-xl border border-gray-300 text-center space-y-2 shadow-inner">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-gray-800">
                  <Smartphone size={15} className="text-emerald-600" />
                  <span>SCAN & PAY VIA ANY UPI APP</span>
                </div>

                {/* High Contrast Scan-Ready QR Code */}
                <div className="bg-white p-2 border-2 border-dashed border-gray-400 rounded-lg inline-block shadow-sm">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(upiString)}`}
                    alt="UPI Payment QR Code"
                    className="w-36 h-36 mx-auto rounded"
                    onError={(e) => {
                      // Fallback SVG QR pattern if offline
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>

                <div className="text-[11px] font-mono text-gray-700">
                  <span className="font-bold">UPI ID: </span>
                  <span className="bg-gray-100 px-1.5 py-0.5 rounded border border-gray-300">royalpalace@upi</span>
                </div>
                <p className="text-[10px] text-gray-500">Supports GPay, PhonePe, Paytm, BHIM & All Banks</p>
              </div>
            )}

            {paymentMethod === 'cash' && (
              <div className="bg-vscode-editor p-3 rounded-lg border border-vscode-border space-y-2 text-xs">
                <div className="flex items-center justify-between text-vscode-muted">
                  <span>Cash Received from Guest:</span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-emerald-500">₹</span>
                  <input
                    type="number"
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    className="w-full bg-vscode-input text-white font-mono font-bold text-sm pl-7 pr-3 py-1.5 rounded border border-vscode-border focus:outline-none focus:border-vscode-statusbar"
                  />
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-vscode-border font-mono">
                  <span className="text-vscode-muted">Change to Return:</span>
                  <span className="text-emerald-400 font-bold text-sm">₹{changeDue.toFixed(2)}</span>
                </div>
              </div>
            )}

            {paymentMethod === 'card' && (
              <div className="bg-vscode-editor p-3 rounded-lg border border-vscode-border space-y-2 text-xs text-vscode-muted text-center">
                <CreditCard size={28} className="mx-auto text-purple-400 opacity-80" />
                <p className="text-vscode-text font-semibold">Swipe / Dip Card on EDC Machine</p>
                <p className="text-[11px]">Click Print Receipt once transaction is approved on card machine.</p>
              </div>
            )}
          </div>

          {/* ACTION BUTTONS */}
          <div className="pt-3 border-t border-vscode-border space-y-2">
            <button
              type="button"
              onClick={onConfirmPrint}
              disabled={isProcessing}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white py-3 rounded-lg font-extrabold text-xs flex items-center justify-center gap-2 shadow-xl transition-all"
            >
              <Printer size={18} />
              <span>{isProcessing ? 'PRINTING RECEIPT...' : 'CONFIRM PAYMENT & PRINT RECEIPT'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full bg-vscode-input hover:bg-vscode-hover text-vscode-text py-2 rounded text-xs border border-vscode-border font-medium"
            >
              Back to Order / Edit Cart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
