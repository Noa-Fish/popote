import type { ReactNode } from "react";
import { Topbar } from "../components/ui/Topbar";
import { useHousehold } from "../features/household/HouseholdContext";
import { useSyncStatus } from "../storage/StorageContext";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { stockItems } = useHousehold();
  const { syncStatus, syncNow } = useSyncStatus();

  return (
    <>
      <a href="#main-content" className="skip-link">
        Aller au contenu
      </a>
      <Topbar
        stockCount={stockItems.length}
        syncStatus={syncStatus}
        onSyncNow={syncNow}
      />
      {children}
    </>
  );
}
