/**
 * Bi-Directional MongoDB Sync Engine
 * Manages Outbox queue flushing and Cloud pull synchronizations.
 */

import { offlineDb } from '../db/database';

export interface SyncStatus {
  isOnline: boolean;
  pendingQueueCount: number;
  lastSyncedAt: string;
  mongoDbConnectionStatus: 'connected' | 'offline' | 'syncing';
  serverUrl: string;
}

export class SyncEngine {
  private isOnline = true;
  private lastSyncedAt = new Date().toISOString();
  private mongoServerUrl = 'http://localhost:3000/api/sync/desktop';

  public getStatus(): SyncStatus {
    const outbox = offlineDb.getSyncOutbox();
    const pendingCount = outbox.filter((x) => x.status === 'pending').length;

    return {
      isOnline: this.isOnline,
      pendingQueueCount: pendingCount,
      lastSyncedAt: this.lastSyncedAt,
      mongoDbConnectionStatus: this.isOnline ? (pendingCount > 0 ? 'syncing' : 'connected') : 'offline',
      serverUrl: this.mongoServerUrl,
    };
  }

  public setOnlineStatus(online: boolean): SyncStatus {
    this.isOnline = online;
    if (online) {
      this.triggerSync();
    }
    return this.getStatus();
  }

  public async triggerSync(): Promise<{ success: boolean; syncedCount: number; message: string }> {
    if (!this.isOnline) {
      return { success: false, syncedCount: 0, message: 'App is currently in offline mode.' };
    }

    const outbox = offlineDb.getSyncOutbox();
    const pending = outbox.filter((x) => x.status === 'pending');

    const ordersToSync = pending
      .filter((x) => x.action === 'CREATE_ORDER')
      .map((x) => typeof x.payload === 'string' ? JSON.parse(x.payload) : x.payload);

    const tablesToSync = pending
      .filter((x) => x.action === 'UPDATE_TABLE')
      .map((x) => typeof x.payload === 'string' ? JSON.parse(x.payload) : x.payload);

    try {
      // Send real HTTP POST request to Next.js API route
      const response = await fetch(this.mongoServerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orders: ordersToSync,
          tables: tablesToSync,
        }),
      });
      console.log(response)

      if (!response.ok) {
        throw new Error(`Sync HTTP error! status: ${response.status}`);
      }

      let result;
      const rawText = await response.text();
      console.log(rawText)

      try {
        result = JSON.parse(rawText);
        console.log(result)
      } catch (e) {
        console.error('[SyncEngine] Failed to parse JSON. Server returned:', rawText.substring(0, 500));
        throw new Error('Sync endpoint returned invalid JSON.');
      }

      // Mark outbox items as synced in local SQLite
      let syncedCount = 0;
      for (const item of pending) {
        offlineDb.markOutboxSynced(item.id);
        syncedCount++;
      }

      // Pull latest state from cloud API
      try {
        const pullRes = await fetch(this.mongoServerUrl, { cache: 'no-store' });
        if (pullRes.ok) {
          const pullData = await pullRes.json();
          if (pullData && Array.isArray(pullData.tables) && pullData.tables.length > 0) {
            offlineDb.setTables(pullData.tables);
          }
        }
      } catch (pullErr) {
        // Ignore pull warning
      }

      this.lastSyncedAt = new Date().toISOString();
      return {
        success: true,
        syncedCount,
        message: result.message || `Successfully synchronized ${syncedCount} transaction(s) to MongoDB Cloud.`,
      };
    } catch (err: any) {
      console.warn('[SyncEngine Cloud Fetch Warning]: Cloud API sync postponed:', err.message);

      return {
        success: false,
        syncedCount: 0,
        message: `Offline mode: ${pending.length} pending transaction(s) queued for cloud sync.`,
      };
    }
  }
}

export const syncEngine = new SyncEngine();
