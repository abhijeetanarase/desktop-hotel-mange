import React, { useState } from 'react';
import { KeyRound, ShieldCheck, Cpu, Calendar, Building2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { LicenseStatus } from '../../types/electron';

interface LicenseViewProps {
  licenseStatus: LicenseStatus;
  onActivateKey: (key: string) => Promise<{ success: boolean; message: string; license?: LicenseStatus }>;
}

export const LicenseView: React.FC<LicenseViewProps> = ({
  licenseStatus,
  onActivateKey,
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [message, setMessage] = useState<{ text: string; success: boolean } | null>(null);

  const handleActivate = async () => {
    if (!keyInput.trim()) return;
    const res = await onActivateKey(keyInput);
    setMessage({ text: res.message, success: res.success });
    if (res.success) setKeyInput('');
  };

  return (
    <div className="flex-1 p-4 bg-vscode-editor text-vscode-text overflow-y-auto w-full space-y-4">
      <div className="border-b border-vscode-border pb-2.5">
        <h2 className="text-base font-bold text-vscode-text flex items-center gap-2">
          <KeyRound size={18} className="text-amber-500" />
          Software Subscription & Machine Licensing Manager
        </h2>
      </div>

      {message && (
        <div
          className={`p-3 rounded text-xs flex items-center gap-2 border font-bold ${
            message.success
              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-600'
              : 'bg-red-500/20 border-red-500 text-red-600'
          }`}
        >
          {message.success ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Active License Details Card */}
      <div className="bg-vscode-sidebar border border-vscode-border rounded-lg p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between border-b border-vscode-border pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={24} className="text-emerald-600" />
            <div>
              <h3 className="font-bold text-vscode-text text-sm">{licenseStatus.tenantName}</h3>
              <p className="text-xs text-vscode-muted">License Type: {licenseStatus.licenseType}</p>
            </div>
          </div>
          <span className="bg-emerald-500/20 border border-emerald-500 text-emerald-600 px-3 py-1 rounded text-xs font-bold font-mono">
            STATUS: ACTIVE & VERIFIED
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono">
          <div className="bg-vscode-editor p-3 rounded border border-vscode-border">
            <span className="text-vscode-muted block text-[10px] uppercase">Hardware Machine ID</span>
            <span className="text-vscode-text font-bold text-[11px] block mt-1 line-clamp-1">
              {licenseStatus.machineId}
            </span>
          </div>

          <div className="bg-vscode-editor p-3 rounded border border-vscode-border">
            <span className="text-vscode-muted block text-[10px] uppercase">Days Remaining</span>
            <span className="text-emerald-600 font-bold text-base block mt-0.5">
              {licenseStatus.daysRemaining} Days
            </span>
          </div>

          <div className="bg-vscode-editor p-3 rounded border border-vscode-border">
            <span className="text-vscode-muted block text-[10px] uppercase">Offline Grace Period</span>
            <span className="text-sky-600 font-bold text-base block mt-0.5">
              {licenseStatus.offlineGracePeriodDays} Days
            </span>
          </div>

          <div className="bg-vscode-editor p-3 rounded border border-vscode-border">
            <span className="text-vscode-muted block text-[10px] uppercase">Expiration Date</span>
            <span className="text-amber-600 font-bold text-xs block mt-1">
              {new Date(licenseStatus.expiresAt).toLocaleDateString()}
            </span>
          </div>
        </div>
      </div>

      {/* Activate New License Key */}
      <div className="bg-vscode-sidebar border border-vscode-border rounded-lg p-5 space-y-4 shadow-sm">
        <h3 className="text-xs font-bold text-vscode-text uppercase tracking-wider text-[11px]">
          ACTIVATE NEW PRODUCT KEY / RENEW SUBSCRIPTION
        </h3>

        <div className="flex gap-3">
          <input
            type="text"
            placeholder="Enter Product License Key (e.g. POS-8821-XXXX)..."
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            className="flex-1 bg-vscode-input border border-vscode-border rounded px-3 py-2 text-vscode-text font-mono text-xs focus:outline-none focus:border-vscode-statusbar"
          />
          <button
            onClick={handleActivate}
            className="bg-vscode-accent hover:bg-vscode-statusbar text-white px-5 py-2 rounded text-xs font-bold shadow-md transition-colors"
          >
            Activate Key
          </button>
        </div>
      </div>
    </div>
  );
};
