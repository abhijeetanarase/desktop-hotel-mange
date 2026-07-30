/**
 * Enterprise Bi-Directional Sync Engine
 *
 * Responsibilities:
 *   1. PUSH: Flush pending outbox items to the Next.js cloud API.
 *   2. PULL: Fetch the latest tables + menu items from cloud and update
 *      local DB WITHOUT re-queuing (prevents the pull→push loop).
 *   3. NOTIFY: Emit a sync-completed event to the renderer window so the
 *      UI can reload data without polling.
 *   4. RETRY: Exponential back-off on transient network errors.
 *
 * Auth: The token/email must be set via setAuthToken() before calling
 * triggerSync(). This is done in App.tsx via setSyncAuthToken IPC call
 * inside syncWithCloudServer.
 */

import { BrowserWindow } from 'electron';
import { offlineDb } from '../db/database';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface SyncStatus {
  isOnline: boolean;
  pendingQueueCount: number;
  lastSyncedAt: string;
  mongoDbConnectionStatus: 'connected' | 'offline' | 'syncing';
  serverUrl: string;
  authToken?: string;
  userEmail?: string;
}

export interface SyncResult {
  success: boolean;
  syncedCount: number;
  message: string;
}

// ─── SyncEngine ──────────────────────────────────────────────────────────────

export class SyncEngine {
  private isOnline = true;
  private isSyncing = false;   // Mutex: prevents concurrent sync runs
  private lastSyncedAt = '';
  private serverUrl = 'http://localhost:3000/api/sync/desktop';
  private authToken = '';
  private userEmail = '';
  private mainWindow: BrowserWindow | null = null;

  /** Register the BrowserWindow so we can emit events to the renderer */
  public setMainWindow(win: BrowserWindow | null): void {
    this.mainWindow = win;
  }

  /** Override the cloud API URL (e.g. for production) */
  public setServerUrl(url: string): void {
    this.serverUrl = url;
    console.log(`[SyncEngine] Server URL updated to: ${url}`);
  }

  public setAuthToken(token: string, email?: string): void {
    this.authToken = token || '';
    if (email) this.userEmail = email;
    console.log(
      `[SyncEngine] Auth token set for: ${this.userEmail || 'unknown'}, ` +
        `token prefix: ${this.authToken.substring(0, 22)}...`
    );
  }

  public getStatus(): SyncStatus {
    const pending = offlineDb
      .getSyncOutbox()
      .filter((x) => x.status === 'pending');

    return {
      isOnline: this.isOnline,
      pendingQueueCount: pending.length,
      lastSyncedAt: this.lastSyncedAt || 'Never',
      mongoDbConnectionStatus: this.isOnline
        ? pending.length > 0
          ? 'syncing'
          : 'connected'
        : 'offline',
      serverUrl: this.serverUrl,
      authToken: this.authToken,
      userEmail: this.userEmail,
    };
  }

  public setOnlineStatus(online: boolean): SyncStatus {
    this.isOnline = online;
    console.log(`[SyncEngine] Online status set to: ${online}`);
    if (online) {
      // Trigger sync asynchronously when coming back online
      this.triggerSync().catch(() => {});
    }
    return this.getStatus();
  }

  /**
   * Main sync entry point.
   * 1. Push pending outbox → cloud
   * 2. Pull latest tables + menu items from cloud (no-queue write)
   * 3. Notify renderer window
   */
  public async triggerSync(): Promise<SyncResult> {
    if (!this.isOnline) {
      const pending = offlineDb.getSyncOutbox().filter((x) => x.status === 'pending');
      return {
        success: false,
        syncedCount: 0,
        message: `Offline mode: ${pending.length} record(s) queued for sync when online.`,
      };
    }

    if (!this.authToken) {
      console.warn('[SyncEngine] Sync skipped — no auth token set. Call setSyncAuthToken first.');
      return { success: false, syncedCount: 0, message: 'Auth token not set. Please sign in.' };
    }

    // Concurrency lock — prevents two sync cycles from running simultaneously,
    // which would cause both to read the same outbox and double-push data.
    if (this.isSyncing) {
      console.log('[SyncEngine] Sync already in progress — skipping duplicate trigger.');
      return { success: false, syncedCount: 0, message: 'Sync already in progress.' };
    }
    this.isSyncing = true;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.authToken}`,
      'x-desktop-token': this.authToken,
      'x-desktop-user-email': this.userEmail,
    };

    // ── STEP 1: Push Outbox ─────────────────────────────────────────────────

    const pending = offlineDb.getSyncOutbox().filter((x) => x.status === 'pending');
    let syncedCount = 0;

    if (pending.length > 0) {
      console.log(`[SyncEngine] Pushing ${pending.length} outbox item(s) to cloud...`);

      const ordersToSync = pending
        .filter((x) => x.action === 'CREATE_ORDER')
        .map((x) => (typeof x.payload === 'string' ? JSON.parse(x.payload) : x.payload));

      const tablesToSync = pending
        .filter((x) => x.action === 'UPDATE_TABLE')
        .flatMap((x) => {
          const p = typeof x.payload === 'string' ? JSON.parse(x.payload) : x.payload;
          return Array.isArray(p) ? p : [p];
        });

      const menuToSync = pending
        .filter((x) => x.action === 'UPDATE_MENU')
        .flatMap((x) => {
          const p = typeof x.payload === 'string' ? JSON.parse(x.payload) : x.payload;
          return Array.isArray(p) ? p : [p];
        });

      const attendanceToSync = pending
        .filter((x) => x.action === 'SAVE_ATTENDANCE')
        .flatMap((x) => (typeof x.payload === 'string' ? JSON.parse(x.payload) : x.payload));

      const salaryConfigsToSync = pending
        .filter((x) => x.action === 'SAVE_SALARY_CONFIG')
        .map((x) => (typeof x.payload === 'string' ? JSON.parse(x.payload) : x.payload));

      const salaryAdvancesToSync = pending
        .filter((x) => x.action === 'RECORD_ADVANCE')
        .map((x) => (typeof x.payload === 'string' ? JSON.parse(x.payload) : x.payload));

      const chunkArray = <T>(arr: T[], size: number): T[][] => {
        if (!arr || arr.length === 0) return [];
        const result: T[][] = [];
        for (let i = 0; i < arr.length; i += size) {
          result.push(arr.slice(i, i + size));
        }
        return result;
      };

      const CHUNK_SIZE = 200;
      const orderChunks = chunkArray(ordersToSync, CHUNK_SIZE);
      const tableChunks = chunkArray(tablesToSync, CHUNK_SIZE);
      const menuChunks = chunkArray(menuToSync, CHUNK_SIZE);
      const attendanceChunks = chunkArray(attendanceToSync, CHUNK_SIZE);
      const salaryConfigChunks = chunkArray(salaryConfigsToSync, CHUNK_SIZE);
      const salaryAdvanceChunks = chunkArray(salaryAdvancesToSync, CHUNK_SIZE);

      const maxChunks = Math.max(
        orderChunks.length,
        tableChunks.length,
        menuChunks.length,
        attendanceChunks.length,
        salaryConfigChunks.length,
        salaryAdvanceChunks.length,
        1
      );

      let pushOk = true;

      for (let i = 0; i < maxChunks; i++) {
        const payload = {
          orders: orderChunks[i] || [],
          tables: tableChunks[i] || [],
          menuItems: menuChunks[i] || [],
          attendance: attendanceChunks[i] || [],
          salaryConfig: salaryConfigChunks[i] || [],
          salaryAdvances: salaryAdvanceChunks[i] || [],
        };

        if (
          payload.orders.length === 0 &&
          payload.tables.length === 0 &&
          payload.menuItems.length === 0 &&
          payload.attendance.length === 0 &&
          payload.salaryConfig.length === 0 &&
          payload.salaryAdvances.length === 0
        ) {
          continue;
        }

        const chunkOk = await this.pushWithRetry(payload, headers);
        if (!chunkOk) {
          pushOk = false;
          break;
        }
      }

      if (pushOk) {
        // Remove synced items entirely from outbox
        const ids = pending.map((p) => p.id);
        offlineDb.removeOutboxItems(ids);
        syncedCount = pending.length;
        console.log(`[SyncEngine] ✅ Pushed ${syncedCount} outbox item(s) to cloud across chunk(s).`);

        // Mark matching orders as synced
        for (const item of pending) {
          if (item.action === 'CREATE_ORDER' && item.payload?.id) {
            offlineDb.markOrderSynced(item.payload.id);
          }
        }
      } else {
        offlineDb.markOutboxFailed(pending.map((p) => p.id));
        console.warn('[SyncEngine] Push failed — items retained in outbox for retry.');
      }
    }

    // ── STEP 2: Pull Latest from Cloud ──────────────────────────────────────

    try {
      console.log('[SyncEngine] Pulling latest data from cloud...');
      const pullRes = await fetch(this.serverUrl, {
        method: 'GET',
        headers,
        cache: 'no-store',
      });

      if (pullRes.ok) {
        const pullData = await pullRes.json();

        if (pullData && Array.isArray(pullData.tables) && pullData.tables.length > 0) {
          offlineDb.setTablesFromCloud(pullData.tables);
        }

        if (pullData && Array.isArray(pullData.menuItems) && pullData.menuItems.length > 0) {
          offlineDb.setMenuItemsFromCloud(pullData.menuItems);
        }

        this.lastSyncedAt = new Date().toISOString();
        console.log(
          `[SyncEngine] ✅ Pull complete — ` +
            `tables: ${pullData?.tables?.length ?? 0}, menus: ${pullData?.menuItems?.length ?? 0}`
        );

        // ── STEP 3: Notify Renderer ──────────────────────────────────────────
        this.notifyRenderer('sync:data-updated', {
          tables: pullData.tables || [],
          menuItems: pullData.menuItems || [],
          syncedAt: this.lastSyncedAt,
        });
      } else {
        console.warn(`[SyncEngine] Cloud pull returned HTTP ${pullRes.status}`);
      }
    } catch (pullErr: any) {
      console.warn('[SyncEngine] Cloud pull failed (offline?):', pullErr.message);
    }

    try {
      return {
        success: true,
        syncedCount,
        message:
          syncedCount > 0
            ? `Synced ${syncedCount} local record(s) to cloud and pulled latest data.`
            : 'Local DB is up-to-date with cloud.',
      };
    } finally {
      // Always release the lock, even if an unexpected error was thrown
      this.isSyncing = false;
    }
  }

  // ── Private Helpers ───────────────────────────────────────────────────────

  /** POST outbox payload to cloud with up to 3 retries (exponential back-off) */
  private async pushWithRetry(
    body: object,
    headers: Record<string, string>,
    maxRetries = 3
  ): Promise<boolean> {
    let delay = 1000;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const res = await fetch(this.serverUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
        });

        if (res.ok) return true;

        const errText = await res.text().catch(() => '');
        console.warn(
          `[SyncEngine] Push attempt ${attempt}/${maxRetries} failed: HTTP ${res.status} — ${errText.substring(0, 200)}`
        );
      } catch (err: any) {
        console.warn(`[SyncEngine] Push attempt ${attempt}/${maxRetries} network error:`, err.message);
      }

      if (attempt < maxRetries) {
        await this.sleep(delay);
        delay *= 2;
      }
    }
    return false;
  }

  /** Emit a typed event to the renderer process */
  private notifyRenderer(channel: string, payload: any): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(channel, payload);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const syncEngine = new SyncEngine();
