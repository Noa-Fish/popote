import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createIndexedDbStorageAdapter } from "./adapters/indexeddb/IndexedDbStorageAdapter";
import { createHybridSupabaseStorageAdapter } from "./adapters/supabase/HybridSupabaseStorageAdapter";
import { getSupabaseClient } from "./adapters/supabase/supabaseClient";
import type { StorageAdapter, SyncStatus } from "./contracts";

const DEFAULT_LOCAL_SYNC_STATUS: SyncStatus = {
  mode: "local",
  state: "local",
  pendingCount: 0,
  lastSyncedAt: null,
  lastError: null,
};

const StorageContext = createContext<StorageAdapter | null>(null);

interface StorageProviderProps {
  adapter?: StorageAdapter;
  children: ReactNode;
}

export function StorageProvider({ adapter, children }: StorageProviderProps) {
  const value = useMemo(() => {
    if (adapter) return adapter;
    const client = getSupabaseClient();
    if (client) {
      return createHybridSupabaseStorageAdapter({ client });
    }
    return createIndexedDbStorageAdapter();
  }, [adapter]);

  return <StorageContext.Provider value={value}>{children}</StorageContext.Provider>;
}

export function useStorage(): StorageAdapter {
  const ctx = useContext(StorageContext);
  if (!ctx) {
    throw new Error("useStorage doit être utilisé à l'intérieur de StorageProvider");
  }
  return ctx;
}

export function useSyncStatus(): { syncStatus: SyncStatus; syncNow: () => Promise<void> } {
  const storage = useStorage();
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    () => storage.getSyncStatus?.() ?? DEFAULT_LOCAL_SYNC_STATUS
  );

  useEffect(() => {
    if (!storage.subscribeSyncStatus) {
      setSyncStatus(DEFAULT_LOCAL_SYNC_STATUS);
      return;
    }
    return storage.subscribeSyncStatus(setSyncStatus);
  }, [storage]);

  const syncNow = useCallback(async () => {
    if (storage.syncNow) {
      await storage.syncNow();
    }
  }, [storage]);

  return { syncStatus, syncNow };
}
