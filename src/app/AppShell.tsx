import { useState, type ReactNode } from "react";
import { Topbar } from "../components/ui/Topbar";
import { useHousehold } from "../features/household/HouseholdContext";
import { DataPackModal } from "../features/recipes/components/DataPackModal";
import { useSyncStatus } from "../storage/StorageContext";

interface AppShellProps {
  catalogModalOpen: boolean;
  onOpenCatalogModal: () => void;
  onCloseCatalogModal: () => void;
  children: ReactNode;
}

export function AppShell({
  catalogModalOpen,
  onOpenCatalogModal,
  onCloseCatalogModal,
  children,
}: AppShellProps) {
  const { recipes, stockItems } = useHousehold();
  const { syncStatus, syncNow } = useSyncStatus();

  return (
    <>
      <Topbar
        recipeCount={recipes.length}
        stockCount={stockItems.length}
        syncStatus={syncStatus}
        onSyncNow={syncNow}
        onOpenCatalogModal={onOpenCatalogModal}
      />
      {children}
      <DataPackModal open={catalogModalOpen} onClose={onCloseCatalogModal} />
    </>
  );
}

export function useCatalogModalState() {
  const [open, setOpen] = useState(false);
  return {
    open,
    openModal: () => setOpen(true),
    closeModal: () => setOpen(false),
  };
}
