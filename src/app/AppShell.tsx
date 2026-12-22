import { useMemo, type ReactNode } from "react";
import { BottomNav } from "../components/ui/BottomNav";
import { OfflineBanner } from "../components/ui/OfflineBanner";
import { Topbar } from "../components/ui/Topbar";
import { UndoToast } from "../components/ui/UndoToast";
import { isUrgentStockItem } from "../domain/services/stockService";
import { useHousehold } from "../features/household/HouseholdContext";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { stockItems, isOnline, removedFavoriteUndo, undoRemoveFavorite } = useHousehold();

  const urgentStockCount = useMemo(
    () => stockItems.filter((item) => isUrgentStockItem(item)).length,
    [stockItems]
  );

  return (
    <>
      <a href="#main-content" className="skip-link">
        Aller au contenu
      </a>
      <Topbar urgentStockCount={urgentStockCount} />
      <OfflineBanner isOnline={isOnline} />
      {children}
      <BottomNav urgentStockCount={urgentStockCount} />
      {removedFavoriteUndo ? (
        <UndoToast
          message={
            <>
              <strong>{removedFavoriteUndo.title}</strong> retirée des favoris.
            </>
          }
          disabled={!isOnline}
          onUndo={() => void undoRemoveFavorite().catch(() => {})}
        />
      ) : null}
    </>
  );
}
