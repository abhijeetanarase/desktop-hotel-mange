import React from 'react';
import { 
  Wifi, 
  WifiOff, 
  Printer, 
  RefreshCw, 
  KeyRound, 
  CheckCircle2,
  HardDrive,
  User
} from 'lucide-react';
import { PrinterConfig, LicenseStatus, SyncStatus } from '../../types/electron';

interface StatusBarProps {
  syncStatus: SyncStatus;
  printerConfig: PrinterConfig;
  licenseStatus: LicenseStatus;
  onToggleOnline: () => void;
  onOpenSyncView: () => void;
  onOpenPrinterView: () => void;
  onOpenLicenseView: () => void;
  authUser?: { email: string; name: string; role: string; restaurantName: string } | null;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  syncStatus,
  printerConfig,
  licenseStatus,
  onToggleOnline,
  onOpenSyncView,
  onOpenPrinterView,
  onOpenLicenseView,
  authUser,
}) => {
  return (
    <div className="h-6 bg-vscode-statusbar text-white flex items-center justify-between px-3 text-[11px] select-none border-t border-[#0066b8] z-30 font-sans">
      {/* Left Items */}
      <div className="flex items-center gap-4">
        {/* Connection Mode Toggle Button */}
        <button
          onClick={onToggleOnline}
          className="flex items-center gap-1.5 hover:bg-[#005fb8] px-1.5 py-0.5 rounded transition-colors"
          title="Click to toggle Online MongoDB / Offline Local SQLite Mode"
        >
          {syncStatus.isOnline ? (
            <>
              <Wifi size={12} className="text-emerald-300" />
              <span>ONLINE MODE (MongoDB Atlas)</span>
            </>
          ) : (
            <>
              <WifiOff size={12} className="text-amber-300" />
              <span>OFFLINE MODE (Local SQLite)</span>
            </>
          )}
        </button>

        {/* Sync Outbox Pending Queue Badge */}
        <button
          onClick={onOpenSyncView}
          className="flex items-center gap-1.5 hover:bg-[#005fb8] px-1.5 py-0.5 rounded transition-colors"
        >
          <RefreshCw size={12} />
          <span>Outbox: {syncStatus.pendingQueueCount} pending</span>
        </button>

        {/* Printer Connection Badge */}
        <button
          onClick={onOpenPrinterView}
          className="flex items-center gap-1.5 hover:bg-[#005fb8] px-1.5 py-0.5 rounded transition-colors"
        >
          <Printer size={12} />
          <span>
            Printer: {printerConfig.printerName} ({printerConfig.connectionType.toUpperCase()})
          </span>
        </button>
      </div>

      {/* Right Items */}
      <div className="flex items-center gap-3">
        {/* Logged in User Account & Offline Access Badge */}
        {authUser && (
          <div className="flex items-center gap-1.5 bg-black/30 px-2 py-0.5 rounded font-mono text-[10px] border border-white/10">
            <User size={12} className="text-emerald-300" />
            <span className="font-bold text-white">{authUser.name}</span>
            <span className="opacity-70 text-white">({authUser.restaurantName})</span>
            <span className="bg-emerald-500/30 text-emerald-300 text-[9px] px-1 rounded font-bold">OFFLINE SYNCED</span>
          </div>
        )}

        {/* Local Storage Engine */}
        <div className="flex items-center gap-1 text-sky-200">
          <HardDrive size={12} />
          <span>SQLite</span>
        </div>

        {/* License Verification Status */}
        <button
          onClick={onOpenLicenseView}
          className="flex items-center gap-1.5 hover:bg-[#005fb8] px-1.5 py-0.5 rounded transition-colors"
        >
          <KeyRound size={12} className="text-amber-300" />
          <span>{licenseStatus.licenseType}</span>
        </button>
      </div>
    </div>
  );
};
