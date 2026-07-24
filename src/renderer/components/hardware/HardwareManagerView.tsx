import React, { useState } from 'react';
import { Printer, Wifi, Usb, Bluetooth, CheckCircle2, RefreshCw, Send } from 'lucide-react';
import { PrinterConfig, Order } from '../../types/electron';

interface HardwareManagerViewProps {
  printerConfig: PrinterConfig;
  onUpdateConfig: (config: Partial<PrinterConfig>) => void;
  onPrintTestReceipt: (order: Order) => void;
}

export const HardwareManagerView: React.FC<HardwareManagerViewProps> = ({
  printerConfig,
  onUpdateConfig,
  onPrintTestReceipt,
}) => {
  const [config, setConfig] = useState<PrinterConfig>(printerConfig);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSave = async () => {
    onUpdateConfig(config);
    setStatusMessage('Printer hardware settings updated successfully!');
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleTestPrint = () => {
    const dummyOrder: Order = {
      id: 'TEST-PRINT-001',
      tableNumber: 'TEST-01',
      customerName: 'Test Customer',
      items: [
        { id: '1', productId: 'm1', name: 'Test Dish Item', quantity: 2, price: 150 },
        { id: '2', productId: 'm2', name: 'Fresh Cold Drink', quantity: 1, price: 60 },
      ],
      subtotal: 360,
      tax: 18,
      discount: 0,
      total: 378,
      paymentMethod: 'cash',
      status: 'completed',
      createdAt: new Date().toISOString(),
      synced: true,
    };
    onPrintTestReceipt(dummyOrder);
    setStatusMessage('Test receipt command sent to thermal printer socket!');
    setTimeout(() => setStatusMessage(null), 3000);
  };

  return (
    <div className="flex-1 p-4 bg-vscode-editor text-vscode-text overflow-y-auto w-full space-y-4">
      <div className="border-b border-vscode-border pb-2.5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-vscode-text flex items-center gap-2">
            <Printer size={18} className="text-vscode-statusbar" />
            Hardware & Thermal Receipt Printers Manager
          </h2>
        </div>
        <button
          onClick={handleTestPrint}
          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-3 py-2 rounded font-bold flex items-center gap-2 shadow-md transition-colors"
        >
          <Send size={14} /> Send Test ESC/POS Print
        </button>
      </div>

      {statusMessage && (
        <div className="bg-emerald-500/20 border border-emerald-500 text-emerald-600 px-4 py-2 rounded text-xs flex items-center gap-2 font-bold">
          <CheckCircle2 size={16} />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Connection Type Selector */}
      <div className="bg-vscode-sidebar border border-vscode-border rounded-lg p-4 space-y-4 shadow-sm">
        <h3 className="text-xs font-bold text-vscode-text uppercase tracking-wider text-[11px]">
          1. SELECT PRINTER CONNECTION TRANSPORT
        </h3>

        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={() => setConfig({ ...config, connectionType: 'wifi' })}
            className={`p-4 rounded-lg border flex flex-col items-center gap-2 text-xs font-semibold transition-all ${
              config.connectionType === 'wifi'
                ? 'bg-vscode-accent border-vscode-statusbar text-white shadow-lg'
                : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
            }`}
          >
            <Wifi size={24} />
            <span>Wi-Fi / LAN (TCP 9100)</span>
          </button>

          <button
            onClick={() => setConfig({ ...config, connectionType: 'usb' })}
            className={`p-4 rounded-lg border flex flex-col items-center gap-2 text-xs font-semibold transition-all ${
              config.connectionType === 'usb'
                ? 'bg-vscode-accent border-vscode-statusbar text-white shadow-lg'
                : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
            }`}
          >
            <Usb size={24} />
            <span>Direct USB Raw</span>
          </button>

          <button
            onClick={() => setConfig({ ...config, connectionType: 'bluetooth' })}
            className={`p-4 rounded-lg border flex flex-col items-center gap-2 text-xs font-semibold transition-all ${
              config.connectionType === 'bluetooth'
                ? 'bg-vscode-accent border-vscode-statusbar text-white shadow-lg'
                : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
            }`}
          >
            <Bluetooth size={24} />
            <span>Bluetooth SPP / LE</span>
          </button>
        </div>
      </div>

      {/* Connection Parameters */}
      <div className="bg-vscode-sidebar border border-vscode-border rounded-lg p-4 space-y-4 shadow-sm">
        <h3 className="text-xs font-bold text-vscode-text uppercase tracking-wider text-[11px]">
          2. PRINTER CONFIGURATION PARAMETERS
        </h3>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-vscode-muted mb-1 font-medium">Printer Display Name</label>
            <input
              type="text"
              value={config.printerName}
              onChange={(e) => setConfig({ ...config, printerName: e.target.value })}
              className="w-full bg-vscode-input border border-vscode-border rounded px-3 py-2 text-vscode-text focus:outline-none focus:border-vscode-statusbar"
            />
          </div>

          {config.connectionType === 'wifi' && (
            <>
              <div>
                <label className="block text-vscode-muted mb-1 font-medium">Printer Static IP Address</label>
                <input
                  type="text"
                  value={config.wifiIp || '192.168.1.200'}
                  onChange={(e) => setConfig({ ...config, wifiIp: e.target.value })}
                  className="w-full bg-vscode-input border border-vscode-border rounded px-3 py-2 text-vscode-text font-mono focus:outline-none focus:border-vscode-statusbar"
                />
              </div>

              <div>
                <label className="block text-vscode-muted mb-1 font-medium">TCP Socket Port (Standard 9100)</label>
                <input
                  type="number"
                  value={config.wifiPort || 9100}
                  onChange={(e) => setConfig({ ...config, wifiPort: Number(e.target.value) })}
                  className="w-full bg-vscode-input border border-vscode-border rounded px-3 py-2 text-vscode-text font-mono focus:outline-none focus:border-vscode-statusbar"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-vscode-muted mb-1 font-medium">Receipt Paper Roll Width</label>
            <select
              value={config.paperWidth}
              onChange={(e) => setConfig({ ...config, paperWidth: e.target.value as any })}
              className="w-full bg-vscode-input border border-vscode-border rounded px-3 py-2 text-vscode-text focus:outline-none focus:border-vscode-statusbar"
            >
              <option value="80mm">80mm Standard Thermal Paper (3 Inch)</option>
              <option value="58mm">58mm Compact Thermal Paper (2 Inch)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-6 pt-2 border-t border-vscode-border text-xs">
          <label className="flex items-center gap-2 cursor-pointer text-vscode-text font-medium">
            <input
              type="checkbox"
              checked={config.autoCut}
              onChange={(e) => setConfig({ ...config, autoCut: e.target.checked })}
              className="accent-vscode-statusbar"
            />
            <span>Enable Auto-Cutter (GS V 66 Command)</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-vscode-text font-medium">
            <input
              type="checkbox"
              checked={config.openCashDrawer}
              onChange={(e) => setConfig({ ...config, openCashDrawer: e.target.checked })}
              className="accent-vscode-statusbar"
            />
            <span>Auto-Kick Cash Drawer on Print (ESC p 0 Command)</span>
          </label>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={handleSave}
          className="bg-vscode-accent hover:bg-vscode-statusbar text-white px-6 py-2 rounded font-bold text-xs shadow-md transition-colors"
        >
          Save Hardware Settings
        </button>
      </div>
    </div>
  );
};
