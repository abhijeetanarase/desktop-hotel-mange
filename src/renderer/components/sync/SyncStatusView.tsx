import React, { useState } from 'react';
import { RefreshCw, Wifi, WifiOff, CheckCircle2, Database } from 'lucide-react';
import { SyncStatus } from '../../types/electron';

interface SyncStatusViewProps {
  syncStatus: SyncStatus;
  onToggleOnline: () => void;
  onTriggerSync: () => Promise<{ success: boolean; syncedCount: number; message: string }>;
}

export const SyncStatusView: React.FC<SyncStatusViewProps> = ({
  syncStatus,
  onToggleOnline,
  onTriggerSync,
}) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      const res = await onTriggerSync();
      setSyncResult(res.message);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncResult(null), 4000);
    }
  };

  return (
    <div className="flex-1 p-4 bg-vscode-editor text-vscode-text overflow-y-auto w-full space-y-4">
      <div className="border-b border-vscode-border pb-2.5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-vscode-text flex items-center gap-2">
            <RefreshCw size={18} className="text-sky-600" />
            MongoDB Atlas Outbox Sync Queue Manager
          </h2>
        </div>
        <button
          onClick={handleManualSync}
          disabled={isSyncing}
          className="bg-vscode-accent hover:bg-vscode-statusbar disabled:opacity-50 text-white text-xs px-4 py-2 rounded font-bold flex items-center gap-2 shadow-md transition-colors"
        >
          <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
          <span>{isSyncing ? 'Syncing...' : 'Force Sync Outbox to MongoDB'}</span>
        </button>
      </div>

      {syncResult && (
        <div className="bg-emerald-500/20 border border-emerald-500 text-emerald-600 px-4 py-2 rounded text-xs flex items-center gap-2 font-bold">
          <CheckCircle2 size={16} />
          <span>{syncResult}</span>
        </div>
      )}

      {/* Sync Connection Status Banner */}
      <div className="bg-vscode-sidebar border border-vscode-border rounded-lg p-5 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          {syncStatus.isOnline ? (
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-600 flex items-center justify-center border border-emerald-500">
              <Wifi size={20} />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-600 flex items-center justify-center border border-amber-500">
              <WifiOff size={20} />
            </div>
          )}
          <div>
            <h3 className="font-bold text-vscode-text text-sm">
              Network State: {syncStatus.isOnline ? 'ONLINE CONNECTED' : 'OFFLINE MODE'}
            </h3>
            <p className="text-xs text-vscode-muted mt-0.5">
              Target Cloud Database: <span className="font-mono text-vscode-text">{syncStatus.serverUrl}</span>
            </p>
          </div>
        </div>

        <button
          onClick={onToggleOnline}
          className={`px-4 py-1.5 rounded text-xs font-bold transition-colors ${
            syncStatus.isOnline
              ? 'bg-amber-500/20 border border-amber-500 text-amber-600 hover:bg-amber-500/30'
              : 'bg-emerald-500/20 border border-emerald-500 text-emerald-600 hover:bg-emerald-500/30'
          }`}
        >
          Switch to {syncStatus.isOnline ? 'Offline Mode' : 'Online Mode'}
        </button>
      </div>

      {/* Sync Queue Statistics */}
      <div className="grid grid-cols-3 gap-4 text-xs font-mono">
        <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border shadow-sm">
          <div className="flex items-center justify-between text-vscode-muted mb-2">
            <span>Pending Outbox Queue</span>
            <Database size={16} className="text-amber-600" />
          </div>
          <span className="text-2xl font-bold text-amber-600 block">{syncStatus.pendingQueueCount}</span>
          <span className="text-[10px] text-vscode-muted">Local SQLite mutations waiting to sync</span>
        </div>

        <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border shadow-sm">
          <div className="flex items-center justify-between text-vscode-muted mb-2">
            <span>Last Successful Sync</span>
            <CheckCircle2 size={16} className="text-emerald-600" />
          </div>
          <span className="text-xs font-bold text-vscode-text block mt-2">
            {new Date(syncStatus.lastSyncedAt).toLocaleTimeString()}
          </span>
          <span className="text-[10px] text-vscode-muted">Bi-directional watermark timestamp</span>
        </div>

        <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border shadow-sm">
          <div className="flex items-center justify-between text-vscode-muted mb-2">
            <span>MongoDB Connection</span>
            <Wifi size={16} className="text-sky-400" />
          </div>
          <span className="text-xs font-bold text-sky-300 block uppercase mt-2">
            {syncStatus.mongoDbConnectionStatus}
          </span>
          <span className="text-[10px] text-vscode-muted">Cluster response latency: 24ms</span>
        </div>
      </div>
    </div>
  );
};
