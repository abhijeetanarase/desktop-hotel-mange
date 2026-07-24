import React, { useState } from 'react';
import { History, Search, Printer, CheckCircle2, Clock } from 'lucide-react';
import { Order } from '../../types/electron';

interface OrdersHistoryViewProps {
  orders: Order[];
  onReprintReceipt: (order: Order) => void;
}

export const OrdersHistoryView: React.FC<OrdersHistoryViewProps> = ({
  orders,
  onReprintReceipt,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredOrders = orders.filter(
    (o) =>
      o.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (o.customerName && o.customerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (o.tableNumber && o.tableNumber.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="flex-1 p-4 bg-vscode-editor text-vscode-text overflow-y-auto w-full space-y-4 select-none">
      <div className="border-b border-vscode-border pb-2.5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-vscode-text flex items-center gap-2">
            <History size={18} className="text-vscode-statusbar" />
            Invoices & Sales Transactions History
          </h2>
        </div>

        <div className="relative w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-vscode-muted" />
          <input
            type="text"
            placeholder="Search invoice #, table, customer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-vscode-input text-xs pl-8 pr-3 py-1.5 rounded border border-vscode-border focus:outline-none focus:border-vscode-statusbar text-vscode-text"
          />
        </div>
      </div>

      <div className="bg-vscode-sidebar border border-vscode-border rounded-lg overflow-hidden shadow-xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-vscode-editor text-vscode-muted uppercase tracking-wider text-[10px] border-b border-vscode-border">
            <tr>
              <th className="p-3 font-semibold">Invoice No</th>
              <th className="p-3 font-semibold">Date & Time</th>
              <th className="p-3 font-semibold">Table / Area</th>
              <th className="p-3 font-semibold">Customer</th>
              <th className="p-3 font-semibold">Payment Mode</th>
              <th className="p-3 font-semibold text-right">Amount</th>
              <th className="p-3 font-semibold text-center">Sync Status</th>
              <th className="p-3 font-semibold text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-vscode-border">
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-vscode-muted">
                  No invoices found matching search filter.
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-vscode-hover transition-colors">
                  <td className="p-3 font-mono font-bold text-vscode-text">{order.id}</td>
                  <td className="p-3 text-vscode-muted font-mono text-[11px]">
                    {new Date(order.createdAt).toLocaleString()}
                  </td>
                  <td className="p-3 font-medium text-vscode-text">{order.tableNumber || 'Takeaway'}</td>
                  <td className="p-3 text-vscode-text">{order.customerName || 'Walk-in'}</td>
                  <td className="p-3 font-mono uppercase text-sky-600 font-semibold">
                    {order.paymentMethod}
                  </td>
                  <td className="p-3 font-mono font-bold text-emerald-600 text-right">
                    ₹{order.total.toFixed(2)}
                  </td>
                  <td className="p-3 text-center">
                    {order.synced ? (
                      <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-500/20 text-emerald-600 border border-emerald-500 px-2 py-0.5 rounded font-mono font-bold">
                        <CheckCircle2 size={11} /> Synced
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] bg-amber-500/20 text-amber-600 border border-amber-500 px-2 py-0.5 rounded font-mono font-bold">
                        <Clock size={11} /> Pending Sync
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    <button
                      onClick={() => onReprintReceipt(order)}
                      className="p-1.5 bg-vscode-input hover:bg-vscode-accent hover:text-white text-vscode-text rounded transition-colors border border-vscode-border shadow-sm"
                      title="Reprint Thermal Receipt"
                    >
                      <Printer size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
