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
  PauseCircle, 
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
  onHoldBill: (items: OrderItem[], table?: string, customer?: string, notes?: string) => void;
  onOpenAddMenuItemModal?: () => void;
  activeTableOrders?: Record<string, { items: OrderItem[]; customerName?: string; customerPhone?: string; sentKotItems?: Record<string, number>; kotCount?: number }>;
  onSaveTableOrder?: (tableNumber: string, items: OrderItem[], customerName?: string, customerPhone?: string, sentKotItems?: Record<string, number>, kotCount?: number) => void;
  onOrderCompleted?: (tableNumber?: string) => void;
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
  onOpenAddMenuItemModal,
  activeTableOrders,
  onSaveTableOrder,
  onOrderCompleted,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [cartItems, setCartItems] = useState<OrderItem[]>([]);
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

  // Load previous/active order when selectedTable or activeTableOrders change
  useEffect(() => {
    if (selectedTable && activeTableOrders && activeTableOrders[selectedTable]) {
      const activeOrd = activeTableOrders[selectedTable];
      if (activeOrd.items && activeOrd.items.length > 0) {
        setCartItems(activeOrd.items);
      } else {
        setCartItems([]);
      }
      if (activeOrd.customerName) setCustomerName(activeOrd.customerName);
      if (activeOrd.customerPhone) setCustomerPhone(activeOrd.customerPhone);
    } else {
      setCartItems([]);
      setCustomerName('');
      setCustomerPhone('');
    }
  }, [selectedTable]);

  // Sync cart edits with activeTableOrders
  const updateCartState = (newCart: OrderItem[]) => {
    setCartItems(newCart);
    if (selectedTable && onSaveTableOrder) {
      const currentTableRecord = activeTableOrders?.[selectedTable];
      onSaveTableOrder(
        selectedTable,
        newCart,
        customerName,
        customerPhone,
        currentTableRecord?.sentKotItems,
        currentTableRecord?.kotCount
      );
    }
  };

  // Filter Menu Items by Category and Search Query
  const filteredMenuItems = menuItems.filter((item) => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.code.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const addToCart = (item: MenuItem) => {
    const existing = cartItems.find((x) => x.productId === item.id);
    let newCart: OrderItem[];
    if (existing) {
      newCart = cartItems.map((x) =>
        x.productId === item.id ? { ...x, quantity: x.quantity + 1 } : x
      );
    } else {
      newCart = [
        ...cartItems,
        {
          id: `cart-item-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
          productId: item.id,
          name: item.name,
          quantity: 1,
          price: item.price,
        },
      ];
    }
    updateCartState(newCart);
  };

  const updateQuantity = (id: string, delta: number) => {
    const newCart = cartItems
      .map((x) => (x.id === id ? { ...x, quantity: x.quantity + delta } : x))
      .filter((x) => x.quantity > 0);
    updateCartState(newCart);
  };

  const removeFromCart = (id: string) => {
    const newCart = cartItems.filter((x) => x.id !== id);
    updateCartState(newCart);
  };

  // Calculations
  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const discountAmount = (subtotal * discountPercent) / 100;
  const taxableAmount = subtotal - discountAmount;
  const tax = taxableAmount * 0.05; // 5% GST
  const grandTotal = Math.round(taxableAmount + tax);

  // KOT Delta Item Calculations (Task 1: Print ONLY updated/new items for 2nd+ KOT)
  const currentTableRecord = selectedTable ? activeTableOrders?.[selectedTable] : null;
  const prevSentKotMap = currentTableRecord?.sentKotItems || {};
  const currentKotCount = (currentTableRecord?.kotCount || 0) + 1;

  // Calculate delta items for kitchen
  const kotDeltaItems = cartItems
    .map((item) => {
      const prevQty = prevSentKotMap[item.productId] || 0;
      const deltaQty = item.quantity - prevQty;
      return {
        ...item,
        quantity: deltaQty,
      };
    })
    .filter((item) => item.quantity > 0);

  const handleConfirmSendKot = () => {
    const itemsToPrint = kotDeltaItems.length > 0 ? kotDeltaItems : cartItems;

    // Send KOT ticket
    onHoldBill(itemsToPrint, selectedTable, customerName, kotNotes);

    // Build updated sent map: item.productId -> total quantity currently in cart
    const updatedSentMap: Record<string, number> = {};
    cartItems.forEach((i) => {
      updatedSentMap[i.productId] = i.quantity;
    });

    // Save updated sent KOT state
    if (selectedTable && onSaveTableOrder) {
      onSaveTableOrder(
        selectedTable,
        cartItems,
        customerName,
        customerPhone,
        updatedSentMap,
        currentKotCount
      );
    }

    setNotification(
      `KOT #${currentKotCount} (${itemsToPrint.length} item${itemsToPrint.length > 1 ? 's' : ''}) Printed & Sent to Kitchen!`
    );
    setShowKotModal(false);
    setTimeout(() => setNotification(null), 4000);
  };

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
        completedOrder = await window.electronAPI.createOrder(orderPayload);
      } else {
        completedOrder = {
          ...orderPayload,
          id: `ORD-${Date.now()}`,
          createdAt: new Date().toISOString(),
          synced: false,
        };
      }

      setNotification(`Order #${completedOrder.id} Completed & Printed!`);
      onPrintReceipt(completedOrder);
      
      // Free up table & clear active order
      if (onOrderCompleted) {
        onOrderCompleted(selectedTable);
      }

      setCartItems([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscountPercent(0);
      setShowPaymentModal(false);
    } catch (err) {
      console.error(err);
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
        <div className="p-3 border-b border-vscode-border flex flex-col gap-2 bg-vscode-sidebar">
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

            {onOpenAddMenuItemModal && (
              <button
                onClick={onOpenAddMenuItemModal}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-3 py-1.5 rounded font-bold flex items-center gap-1.5 shadow-md transition-all whitespace-nowrap"
                title="Add New Menu Item"
              >
                <Plus size={14} />
                <span>+ Add Menu Item</span>
              </button>
            )}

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
            <div className="flex items-center gap-1 overflow-x-auto pt-1 pb-0.5 border-t border-vscode-border/50 text-[11px]">
              {['All', ...Array.from(new Set(menuItems.map((i) => i.category)))].map((cat) => (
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
        <div className="flex-1 overflow-y-auto p-4">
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
              {onOpenAddMenuItemModal && (
                <button
                  onClick={onOpenAddMenuItemModal}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-4 py-2 rounded-lg font-bold flex items-center gap-1.5 shadow-md transition-all"
                >
                  <Plus size={15} />
                  <span>Create First Menu Item</span>
                </button>
              )}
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

        {/* Customer Details */}
        <div className="p-3 border-b border-vscode-border bg-vscode-editor space-y-2">
          <input
            type="text"
            placeholder="Customer Name (Optional)"
            value={customerName}
            onChange={(e) => {
              setCustomerName(e.target.value);
              if (selectedTable && onSaveTableOrder) {
                onSaveTableOrder(
                  selectedTable,
                  cartItems,
                  e.target.value,
                  customerPhone,
                  currentTableRecord?.sentKotItems,
                  currentTableRecord?.kotCount
                );
              }
            }}
            className="w-full bg-vscode-input text-vscode-text text-xs px-2.5 py-1 rounded border border-vscode-border focus:outline-none focus:border-vscode-statusbar"
          />
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {cartItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-vscode-muted text-xs space-y-2">
              <Utensils size={32} className="opacity-40" />
              <p>No items added to bill for {selectedTable || 'Takeaway'}</p>
              <p className="text-[10px] text-vscode-muted">Click any menu item on left to add</p>
            </div>
          ) : (
            cartItems.map((item) => (
              <div
                key={item.id}
                className="bg-vscode-editor border border-vscode-border rounded p-2.5 flex items-center justify-between text-xs shadow-sm"
              >
                <div className="flex-1 mr-2">
                  <h5 className="font-semibold text-vscode-text line-clamp-1">{item.name}</h5>
                  <span className="text-[11px] text-emerald-600 font-mono font-medium">
                    ₹{item.price} × {item.quantity} = ₹{item.price * item.quantity}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 bg-vscode-input rounded p-0.5 border border-vscode-border">
                  <button
                    onClick={() => updateQuantity(item.id, -1)}
                    className="p-1 hover:bg-vscode-hover text-vscode-text rounded"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="w-5 text-center font-mono font-bold text-vscode-text text-xs">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateQuantity(item.id, 1)}
                    className="p-1 hover:bg-vscode-hover text-vscode-text rounded"
                  >
                    <Plus size={12} />
                  </button>
                </div>

                <button
                  onClick={() => removeFromCart(item.id)}
                  className="ml-2 text-vscode-muted hover:text-red-500 p-1 transition-colors"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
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
              disabled={cartItems.length === 0}
              className="flex-1 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white py-2 rounded font-medium text-xs flex items-center justify-center gap-1.5 shadow-md transition-colors relative"
            >
              <ChefHat size={15} /> KITCHEN (KOT)
              {kotDeltaItems.length > 0 && currentKotCount > 1 && (
                <span className="bg-emerald-500 text-black text-[9px] font-black px-1.5 py-0.2 rounded-full absolute -top-1.5 -right-1 shadow">
                  +{kotDeltaItems.length} New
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
          <div className="bg-vscode-sidebar border border-vscode-border rounded-xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-amber-600 text-white px-4 py-3 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2">
                <ChefHat size={20} className="animate-bounce" />
                <div>
                  <h3 className="font-bold text-sm">
                    KITCHEN RECEIPT (KOT #{currentKotCount})
                  </h3>
                  <p className="text-[10px] text-amber-100 font-mono">
                    {currentKotCount > 1
                      ? 'Printing New / Updated Items Only'
                      : 'Initial Kitchen Order Ticket Preview'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowKotModal(false)}
                className="p-1 rounded hover:bg-amber-700/80 text-amber-100 hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Thermal Slip Content Preview */}
            <div className="p-4 overflow-y-auto max-h-[65vh]">
              {kotDeltaItems.length === 0 && currentKotCount > 1 ? (
                <div className="bg-amber-950/60 border border-amber-500/60 p-4 rounded-lg text-amber-200 text-xs space-y-2 text-center my-2">
                  <AlertCircle size={24} className="mx-auto text-amber-400" />
                  <p className="font-bold">No New Items Added to Table {selectedTable}</p>
                  <p className="text-[11px] text-amber-300/80">
                    All items in current bill were already sent to kitchen in KOT #{currentKotCount - 1}.
                  </p>
                </div>
              ) : (
                <div className="bg-white text-black p-5 rounded-lg border-2 border-dashed border-gray-300 font-mono text-xs shadow-inner space-y-3">
                  {/* Receipt Title & Info */}
                  <div className="text-center border-b border-black pb-2 space-y-0.5">
                    <div className="font-black text-xs tracking-wider uppercase text-red-600">
                      {currentKotCount > 1
                        ? `*** KITCHEN COPY (KOT #${currentKotCount} - NEW ITEMS ONLY) ***`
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
                      <div className="font-bold text-black font-mono">{`KOT-${currentKotCount}-${Date.now().toString().slice(-4)}`}</div>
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

                    {(kotDeltaItems.length > 0 ? kotDeltaItems : cartItems).map((item, idx) => (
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
                      {(kotDeltaItems.length > 0 ? kotDeltaItems : cartItems).reduce((acc, i) => acc + i.quantity, 0)}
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
                onClick={handleConfirmSendKot}
                className="flex-1 bg-amber-600 hover:bg-amber-500 text-white py-2 px-3 rounded text-xs font-bold flex items-center justify-center gap-1.5 shadow-md transition-colors"
              >
                <Printer size={15} /> PRINT KOT #{currentKotCount} & SEND TO KITCHEN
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
