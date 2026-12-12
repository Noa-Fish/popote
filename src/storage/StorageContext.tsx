import { createContext, useContext, useMemo, type ReactNode } from "react";
import { createIndexedDbStorageAdapter } from "./adapters/indexeddb/IndexedDbStorageAdapter";
import type { StorageAdapter } from "./contracts";

const StorageContext = createContext<StorageAdapter | null>(null);

interface StorageProviderProps {
  adapter?: StorageAdapter;
  children: ReactNode;
}

export function StorageProvider({ adapter, children }: StorageProviderProps) {
  const value = useMemo(() => adapter ?? createIndexedDbStorageAdapter(), [adapter]);

  return <StorageContext.Provider value={value}>{children}</StorageContext.Provider>;
}

export function useStorage(): StorageAdapter {
  const ctx = useContext(StorageContext);
  if (!ctx) {
    throw new Error("useStorage doit être utilisé à l'intérieur de StorageProvider");
  }
  return ctx;
}
