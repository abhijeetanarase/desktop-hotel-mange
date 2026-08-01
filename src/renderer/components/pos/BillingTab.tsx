import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  Printer, 
  CreditCard, 
  Banknote, 
  QrCode, 
  CheckCircle2, 
  Utensils,
  ChefHat,
  X,
  FileText,
  Send,
  AlertCircle
} from 'lucide-react';
import { MenuItem, OrderItem, Order } from '../../types/electron';
import { PaymentReceiptModal } from './PaymentReceiptModal';

interface BillingTabProps {
  tabId: string;
  tabTitle: string;
  menuItems: MenuItem[];
  selectedCategory: string;
  onSelectCategory?: (cat: string) => void;
  selectedTable?: string;
  autoOpenPayment?: boolean;
  onPrintReceipt: (order: Order) => void;
  onHoldBill: (items: OrderItem[], table?: string, customer?: string, notes?: string, orderId?: string) => void;
  // Lifted cart state – managed by TabbedWorkbench so items persist across tab switches
  cartItems: OrderItem[];
  onCartChange: (items: OrderItem[]) => void;
  /** Active pending order for the current table if occupied */
  pendingOrder?: Order;
  tableStatus?: 'available' | 'occupied' | 'reserved' | 'dirty';
  onUpdateTableStatus?: (identifier: string, status: 'available' | 'occupied' | 'reserved' | 'dirty') => void;
}

export const BillingTab: React.FC<BillingTabProps> = ({
  tabId,
  tabTitle,
  menuItems,
  selectedCategory,
  onSelectCategory,
  selectedTable,
  autoOpenPayment = false,
  onPrintReceipt,
  onHoldBill,
  cartItems,
  onCartChange,
  pendingOrder,
  tableStatus,
  onUpdateTableStatus,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'upi'>('upi');
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Modal States
  const [showKotModal, setShowKotModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [kotNotes, setKotNotes] = useState('');

  // Auto Open Payment Modal if requested from Occupied Table Modal
  useEffect(() => {
    if (autoOpenPayment) {
      setShowPaymentModal(true);
    }
  }, [autoOpenPayment]);

  // Load customer name and phone if pending order changes
  useEffect(() => {
    if (pendingOrder) {
      if (pendingOrder.customerName && pendingOrder.customerName !== 'Walk-in' && pendingOrder.customerName !== 'Walk-in Guest') {
        setCustomerName(pendingOrder.customerName);
      } else {
        setCustomerName('');
      }
      setCustomerPhone(pendingOrder.customerPhone || '');
    } else {
      setCustomerName('');
      setCustomerPhone('');
    }
  }, [pendingOrder]);

  // Filter Menu Items by Category and Search Query
  const filteredMenuItems = menuItems.filter((item) => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.code.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const addToCart = (item: MenuItem) => {
    if (tableStatus === 'dirty') {
      setNotification('⚠️ Table is dirty! Mark as clean first.');
      setTimeout(() => setNotification(null), 3000);
      return;
    }
    // Only merge with an existing item if it hasn't been sent to the kitchen yet.
    // If it has been sent, clicking it again creates a new unsent line item.
    const existing = cartItems.find((x) => x.productId === item.id && !x.sentToKitchen);
    if (existing) {
      onCartChange(
        cartItems.map((x) =>
          x.id === existing.id ? { ...x, quantity: x.quantity + 1 } : x
        )
      );
    } else {
      onCartChange([
        ...cartItems,
        {
          id: `cart-item-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
          productId: item.id,
          name: item.name,
          quantity: 1,
          price: item.price,
          sentToKitchen: false,
        },
      ]);
    }
  };

  const updateQuantity = (id: string, delta: number) => {
    onCartChange(
      cartItems
        .map((x) => (x.id === id ? { ...x, quantity: x.quantity + delta } : x))
        .filter((x) => x.quantity > 0)
    );
  };

  const removeFromCart = (id: string) => {
    onCartChange(cartItems.filter((x) => x.id !== id));
  };

  // Calculations
  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const discountAmount = (subtotal * discountPercent) / 100;
  const taxableAmount = subtotal - discountAmount;
  const tax = taxableAmount * 0.05; // 5% GST
  const grandTotal = Math.round(taxableAmount + tax);

  // KOT calculations using HEAD state
  const hasSentItems = cartItems.some((i) => i.sentToKitchen);
  const unsentItems = cartItems.filter((i) => !i.sentToKitchen);
  const kotNumber = hasSentItems ? 2 : 1;

  const handleCheckout = async () => {
    if (cartItems.length === 0) return;

    setIsProcessing(true);
    try {
      const orderPayload = {
        tableNumber: selectedTable || 'Quick Counter',
        customerName: customerName || 'Walk-in Guest',
        customerPhone,
        items: cartItems,
        subtotal,
        tax,
        discount: discountAmount,
        total: grandTotal,
        paymentMethod,
        status: 'completed' as const,
      };

      let completedOrder: Order;
      if (window.electronAPI) {
        if (pendingOrder && pendingOrder.id && /^[0-9a-fA-F]{24}$/.test(pendingOrder.id)) {
          // Process checkout for the existing pending order
          const raw: any = await window.electronAPI.settleOrder(pendingOrder.id, {
            paymentMethod,
            discount: discountAmount,
          });
          completedOrder = {
            ...orderPayload,
            createdAt: raw?.createdAt || raw?.order?.createdAt || pendingOrder.createdAt || new Date().toISOString(),
            synced: raw?.synced ?? raw?.order?.synced ?? false,
            id: pendingOrder.id,
          };
        } else {
          // Create new completed order
          const raw: any = await window.electronAPI.createOrder(orderPayload);
          completedOrder = {
            ...orderPayload,
            createdAt: raw?.createdAt || new Date().toISOString(),
            synced: raw?.synced ?? false,
            id: raw?._id || raw?.id || `ORD-${Date.now()}`,
          };
        }
      } else {
        completedOrder = {
          ...orderPayload,
          id: `ORD-${Date.now()}`,
          createdAt: new Date().toISOString(),
          synced: false,
        };
      }

      // Shorten order ID for display (last 6 chars)
      const shortId = completedOrder.id.slice(-6).toUpperCase();
      setNotification(`✅ Bill #${shortId} settled & sent to printer!`);
      onPrintReceipt(completedOrder);
      onCartChange([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscountPercent(0);
      setShowPaymentModal(false);
    } catch (err) {
      console.error(err);
      setNotification('❌ Failed to process bill. Please try again.');
    } finally {
      setIsProcessing(false);
      setTimeout(() => setNotification(null), 4000);
    }
  };

  return (
    <div className="flex-1 flex bg-vscode-editor text-vscode-text overflow-hidden">
      {/* LEFT: MENU ITEMS GRID & SEARCH */}
      <div className="flex-1 flex flex-col border-r border-vscode-border">
        {/* Search & Filter Header */}
        <div className="pt-3 px-3 pb-1 flex flex-col gap-2 bg-vscode-sidebar">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-vscode-muted" />
              <input
                type="text"
                placeholder="Search items by name or code (e.g. 'PBM', 'Biryani')..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-vscode-input text-vscode-text pl-9 pr-4 py-1.5 rounded border border-vscode-border focus:outline-none focus:border-vscode-statusbar text-xs"
              />
            </div>

            <div className="text-xs text-vscode-muted flex items-center gap-1.5">
              <span>Table:</span>
              <span className="bg-vscode-accent text-white px-2.5 py-0.5 rounded font-mono font-bold flex items-center gap-1">
                <Utensils size={12} />
                {selectedTable || 'Takeaway'}
              </span>
            </div>
          </div>

          {/* Category Quick Selector Pills inside Billing Tab */}
          {onSelectCategory && (
            <div className="flex items-center gap-1 overflow-x-auto pt-1 pb-0.5 text-[11px]">
              {Array.from(new Set(menuItems.map((i) => i.category))).map((cat) => (
                <button
                  key={cat}
                  onClick={() => onSelectCategory(cat)}
                  className={`px-2.5 py-0.5 rounded-full whitespace-nowrap font-medium transition-colors ${
                    selectedCategory === cat
                      ? 'bg-vscode-statusbar text-white font-bold shadow-sm'
                      : 'bg-vscode-input text-vscode-muted hover:text-vscode-text border border-vscode-border'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Menu Grid */}
        <div className="flex-1 overflow-y-auto pt-2 px-4 pb-4">
          {filteredMenuItems.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center space-y-3 text-vscode-muted">
              <Utensils size={40} className="opacity-30" />
              <div>
                <h4 className="font-semibold text-vscode-text text-sm">No Menu Items Found</h4>
                <p className="text-xs text-vscode-muted">
                  {searchQuery
                    ? `No menu items matching "${searchQuery}"`
                    : `No items registered under category "${selectedCategory}"`}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {filteredMenuItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => addToCart(item)}
                  className="bg-vscode-sidebar hover:bg-vscode-hover border border-vscode-border hover:border-vscode-statusbar rounded-lg p-3 flex flex-col justify-between cursor-pointer transition-all hover:scale-[1.02] shadow-sm group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-vscode-input text-vscode-muted border border-vscode-border">
                        {item.code}
                      </span>
                      <span
                        className={`w-2.5 h-2.5 rounded-full border ${
                          item.isVegetarian ? 'border-emerald-500 bg-emerald-500/20' : 'border-red-500 bg-red-500/20'
                        }`}
                      />
                    </div>
                    <h4 className="font-semibold text-xs text-vscode-text group-hover:text-vscode-statusbar transition-colors line-clamp-1">
                      {item.name}
                    </h4>
                    <p className="text-[11px] text-vscode-muted mt-0.5">{item.category}</p>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-vscode-border">
                    <span className="text-sm font-bold text-emerald-600 font-mono">₹{item.price}</span>
                    <button className="bg-vscode-accent group-hover:bg-vscode-statusbar text-white p-1 rounded transition-colors shadow-sm">
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: ORDER CART & CHECKOUT PANEL */}
      <div className="w-80 md:w-96 bg-vscode-sidebar flex flex-col border-l border-vscode-border select-none">
        {/* Cart Header */}
        <div className="h-11 px-4 border-b border-vscode-border flex items-center justify-between font-semibold text-xs text-vscode-text">
          <div className="flex items-center gap-2">
            <Utensils size={15} className="text-vscode-statusbar" />
            <span>CURRENT BILL ORDER: <strong className="text-emerald-400 font-mono">{selectedTable || 'Takeaway'}</strong></span>
          </div>
          <span className="bg-vscode-input text-vscode-text border border-vscode-border px-2 py-0.5 rounded text-[11px]">
            {cartItems.reduce((acc, i) => acc + i.quantity, 0)} Items
          </span>
        </div>

        {/* Clean Table Banner */}
        {tableStatus === 'dirty' && (
          <div className="bg-rose-950/60 border-b border-rose-800 p-3 space-y-2 text-center animate-in fade-in duration-200">
            <p className="text-xs text-rose-300 font-medium">
              🧹 Table <span className="font-bold text-white">{selectedTable}</span> needs cleaning. Clean it to allow new orders.
            </p>
            {onUpdateTableStatus && (
              <button
                onClick={() => onUpdateTableStatus(selectedTable || '', 'available')}
                className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded text-xs transition-colors shadow-sm"
              >
                Mark Table as Clean
              </button>
            )}
          </div>
        )}

        {/* Customer Details */}
        <div className="p-3 border-b border-vscode-border bg-vscode-editor space-y-2">
          <input
            type="text"
            placeholder="Customer Name (Optional)"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="w-full bg-vscode-input text-vscode-text text-xs px-2.5 py-1 rounded border border-vscode-border focus:outline-none focus:border-vscode-statusbar"
          />
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {cartItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-vscode-muted text-xs space-y-2">
              <Utensils size={32} className="opacity-40" />
              <p>No items added to bill for {selectedTable || 'Takeaway'}</p>
              <p className="text-[10px] text-vscode-muted">Click any menu item on left to add</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* SECTION 1: New Items (Not Sent to Kitchen yet) */}
              {cartItems.some((i) => !i.sentToKitchen) && (
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase font-bold text-amber-500 tracking-wider flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    <span>New Items (Not Sent to Kitchen)</span>
                  </div>
                  {cartItems
                    .filter((i) => !i.sentToKitchen)
                    .map((item) => (
                      <div
                        key={item.id}
                        className="bg-vscode-editor border border-vscode-border rounded p-2 flex items-center justify-between text-xs shadow-sm border-l-2 border-l-amber-500"
                      >
                        <div className="flex-1 mr-2">
                          <h5 className="font-semibold text-vscode-text line-clamp-1">{item.name}</h5>
                          <span className="text-[11px] text-emerald-600 font-mono font-medium">
                            ₹{item.price} × {item.quantity} = ₹{item.price * item.quantity}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 bg-vscode-input rounded p-0.5 border border-vscode-border">
                          <button
                            onClick={() => updateQuantity(item.id, -1)}
                            className="p-1 hover:bg-vscode-hover text-vscode-text rounded"
                          >
                            <Minus size={11} />
                          </button>
                          <span className="w-4 text-center font-mono font-bold text-vscode-text text-[11px]">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.id, 1)}
                            className="p-1 hover:bg-vscode-hover text-vscode-text rounded"
                          >
                            <Plus size={11} />
                          </button>
                        </div>

                        <button
                          onClick={() => removeFromCart(item.id)}
                          className="ml-2 text-vscode-muted hover:text-red-500 p-1 transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                </div>
              )}

              {/* SECTION 2: Sent to Kitchen (Locked) */}
              {cartItems.some((i) => i.sentToKitchen) && (
                <div className="space-y-1.5 pt-1 border-t border-vscode-border/50">
                  <div className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>Sent to Kitchen (Locked)</span>
                  </div>
                  {cartItems
                    .filter((i) => i.sentToKitchen)
                    .map((item) => (
                      <div
                        key={item.id}
                        className="bg-vscode-editor/40 border border-vscode-border/60 rounded p-2 flex items-center justify-between text-xs opacity-75 border-l-2 border-l-emerald-500"
                      >
                        <div className="flex-1 mr-2">
                          <h5 className="font-semibold text-vscode-text/90 line-clamp-1">{item.name}</h5>
                          <span className="text-[11px] text-emerald-600/80 font-mono">
                            ₹{item.price} × {item.quantity} = ₹{item.price * item.quantity}
                          </span>
                        </div>

                        <div className="text-[11px] font-semibold bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded border border-emerald-800 font-mono">
                          x{item.quantity} Locked
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notification Toast */}
        {notification && (
          <div className="mx-3 my-1 bg-emerald-950 border border-emerald-600 text-emerald-300 px-3 py-1.5 rounded text-xs flex items-center gap-2 animate-bounce">
            <CheckCircle2 size={14} />
            <span>{notification}</span>
          </div>
        )}

        {/* Totals & Payment Section */}
        <div className="p-3 border-t border-vscode-border bg-vscode-editor space-y-2.5">
          <div className="space-y-1 text-xs font-mono">
            <div className="flex justify-between text-vscode-muted">
              <span>Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-vscode-muted">
              <span>GST (5%)</span>
              <span>₹{tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-vscode-text font-bold text-base pt-1 border-t border-vscode-border">
              <span>GRAND TOTAL</span>
              <span className="text-emerald-600">₹{grandTotal}</span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              onClick={() => setPaymentMethod('upi')}
              className={`py-1.5 px-2 rounded border flex items-center justify-center gap-1 text-xs font-medium transition-colors ${
                paymentMethod === 'upi'
                  ? 'bg-vscode-accent border-vscode-statusbar text-white shadow-sm'
                  : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
              }`}
            >
              <QrCode size={13} /> UPI QR
            </button>
            <button
              onClick={() => setPaymentMethod('cash')}
              className={`py-1.5 px-2 rounded border flex items-center justify-center gap-1 text-xs font-medium transition-colors ${
                paymentMethod === 'cash'
                  ? 'bg-vscode-accent border-vscode-statusbar text-white shadow-sm'
                  : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
              }`}
            >
              <Banknote size={13} /> Cash
            </button>
            <button
              onClick={() => setPaymentMethod('card')}
              className={`py-1.5 px-2 rounded border flex items-center justify-center gap-1 text-xs font-medium transition-colors ${
                paymentMethod === 'card'
                  ? 'bg-vscode-accent border-vscode-statusbar text-white shadow-sm'
                  : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
              }`}
            >
              <CreditCard size={13} /> Card
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => setShowKotModal(true)}
              disabled={!cartItems.some((i) => !i.sentToKitchen)}
              className="flex-1 bg-amber-600 hover:bg-amber-500 disabled:opacity-40 disabled:cursor-not-allowed text-white py-2 rounded font-medium text-xs flex items-center justify-center gap-1.5 shadow-md transition-colors relative"
              title={cartItems.some((i) => !i.sentToKitchen) ? "Send new items to kitchen" : "No unsent items in cart"}
            >
              <ChefHat size={15} /> KITCHEN (KOT)
              {cartItems.some((i) => i.sentToKitchen) && cartItems.filter((i) => !i.sentToKitchen).length > 0 && (
                <span className="bg-emerald-500 text-black text-[9px] font-black px-1.5 py-0.2 rounded-full absolute -top-1.5 -right-1 shadow">
                  +{cartItems.filter((i) => !i.sentToKitchen).length} New
                </span>
              )}
            </button>
            <button
              onClick={() => setShowPaymentModal(true)}
              disabled={cartItems.length === 0 || isProcessing}
              className="flex-[2] bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white py-2 rounded font-bold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all"
            >
              <Printer size={15} /> {isProcessing ? 'Printing...' : 'PAY & PRINT RECEIPT'}
            </button>
          </div>
        </div>
      </div>

      {/* PAYMENT & PRINT RECEIPT SLIP MODAL WITH QR CODE */}
      <PaymentReceiptModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        onConfirmPrint={handleCheckout}
        tableNumber={selectedTable || 'Takeaway'}
        customerName={customerName}
        customerPhone={customerPhone}
        items={cartItems}
        subtotal={subtotal}
        tax={tax}
        discountAmount={discountAmount}
        grandTotal={grandTotal}
        paymentMethod={paymentMethod}
        onPaymentMethodChange={setPaymentMethod}
        isProcessing={isProcessing}
      />

      {/* KITCHEN ORDER TICKET (KOT) DETAILED RECEIPT MODAL */}
      {showKotModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 select-none">
          <div className="bg-vscode-sidebar border border-vscode-border rounded-xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-vscode-text">
            {/* Modal Header */}
            <div className="bg-amber-600 text-white px-4 py-3 flex items-center justify-between shadow-md">
              <div className="flex items-center gap-2">
                <ChefHat size={20} className="animate-bounce" />
                <div>
                  <h3 className="font-bold text-sm">
                    KITCHEN RECEIPT (KOT #{kotNumber})
                  </h3>
                  <p className="text-[10px] text-amber-100 font-mono">
                    {hasSentItems
                      ? 'Printing New / Updated Items Only'
                      : 'Initial Kitchen Order Ticket Preview'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowKotModal(false)}
                className="text-white/80 hover:text-white hover:bg-amber-700 p-1 rounded transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Thermal Slip Content Preview */}
            <div className="p-4 overflow-y-auto max-h-[65vh]">
              {unsentItems.length === 0 && hasSentItems ? (
                <div className="bg-amber-950/60 border border-amber-500/60 p-4 rounded-lg text-amber-200 text-xs space-y-2 text-center my-2">
                  <AlertCircle size={24} className="mx-auto text-amber-400" />
                  <p className="font-bold">No New Items Added to Table {selectedTable}</p>
                  <p className="text-[11px] text-amber-300/80">
                    All items in current bill were already sent to kitchen in KOT #{kotNumber - 1}.
                  </p>
                </div>
              ) : (
                <div className="bg-white text-black p-5 rounded-lg border-2 border-dashed border-gray-300 font-mono text-xs shadow-inner space-y-3">
                  {/* Receipt Title & Info */}
                  <div className="text-center border-b border-black pb-2 space-y-0.5">
                    <div className="font-black text-xs tracking-wider uppercase text-red-600">
                      {hasSentItems
                        ? `*** KITCHEN COPY (KOT #${kotNumber} - NEW ITEMS ONLY) ***`
                        : `*** KITCHEN COPY (KOT #1 - INITIAL ORDER) ***`}
                    </div>
                    <div className="text-[11px] font-bold text-gray-700">ROYAL PALACE RESTAURANT</div>
                    <div className="text-[10px] text-gray-500">{new Date().toLocaleString()}</div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] py-1 border-b border-dashed border-gray-300">
                    <div>
                      <span className="text-gray-500">TABLE/TYPE:</span>
                      <div className="font-black text-sm text-black">{selectedTable || 'Takeaway'}</div>
                    </div>
                    <div className="text-right">
                      <span className="text-gray-500">KOT TICKET #:</span>
                      <div className="font-bold text-black font-mono">{`KOT-${kotNumber}-${Date.now().toString().slice(-4)}`}</div>
                    </div>
                    {customerName && (
                      <div className="col-span-2">
                        <span className="text-gray-500">GUEST NAME: </span>
                        <span className="font-semibold text-black">{customerName}</span>
                      </div>
                    )}
                  </div>

                  {/* Items & Quantity Detailed Table */}
                  <div className="space-y-2 py-1">
                    <div className="flex justify-between text-[11px] font-bold border-b border-black pb-1">
                      <span>NEW MENU ITEM(S) TO PREPARE</span>
                      <span>QTY</span>
                    </div>

                    {unsentItems.map((item, idx) => (
                      <div key={item.id || idx} className="flex justify-between items-center py-1 border-b border-gray-200">
                        <div className="pr-2">
                          <div className="font-extrabold text-sm text-black leading-tight">{item.name}</div>
                          <div className="text-[10px] text-emerald-700 font-bold">NEW ITEM ADDITION</div>
                        </div>
                        <div className="bg-black text-white px-2.5 py-1 rounded font-black text-sm tracking-widest whitespace-nowrap">
                          x{item.quantity}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Total Item Count */}
                  <div className="flex justify-between font-bold border-t border-black pt-2 text-xs">
                    <span>ITEMS IN THIS KOT TICKET:</span>
                    <span className="font-black text-sm">
                      {unsentItems.reduce((acc, i) => acc + i.quantity, 0)}
                    </span>
                  </div>

                  {/* Special Instructions Note Display */}
                  {kotNotes && (
                    <div className="bg-amber-50 border border-amber-300 p-2 rounded text-amber-900 text-[11px] mt-2">
                      <span className="font-bold">INSTRUCTIONS: </span>
                      <span>{kotNotes}</span>
                    </div>
                  )}

                  <div className="text-center text-[10px] text-gray-500 border-t border-dashed border-gray-300 pt-2 italic">
                    DO NOT COLLECT PAYMENT WITH THIS SLIP
                  </div>
                </div>
              )}

              {/* Kitchen Special Notes Input */}
              <div className="mt-4 space-y-1.5">
                <label className="text-xs font-semibold text-vscode-text flex items-center gap-1.5">
                  <FileText size={13} className="text-amber-500" />
                  <span>Kitchen Special Notes / Instructions:</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Extra spicy, no garlic, serve soup first..."
                  value={kotNotes}
                  onChange={(e) => setKotNotes(e.target.value)}
                  className="w-full bg-vscode-input text-vscode-text text-xs px-3 py-2 rounded border border-vscode-border focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-3 border-t border-vscode-border bg-vscode-editor flex gap-2">
              <button
                onClick={() => {
                  onHoldBill(cartItems, selectedTable, customerName, kotNotes, pendingOrder?.id);
                  
                  // Instantly mark newly sent items as sent to kitchen in local cart state
                  const updatedCart = cartItems.map((item) => ({
                    ...item,
                    sentToKitchen: true,
                  }));
                  onCartChange(updatedCart);

                  setNotification('KOT Printed & Sent to Kitchen!');
                  setShowKotModal(false);
                  setTimeout(() => setNotification(null), 4000);
                }}
                className="flex-1 bg-amber-600 hover:bg-amber-500 text-white py-2 px-3 rounded text-xs font-bold flex items-center justify-center gap-1.5 shadow-md transition-colors"
              >
                <Printer size={15} /> PRINT KOT #{kotNumber} & SEND TO KITCHEN
              </button>
              <button
                onClick={() => setShowKotModal(false)}
                className="px-3 py-2 bg-vscode-input hover:bg-vscode-hover text-vscode-text text-xs rounded border border-vscode-border font-medium"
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
