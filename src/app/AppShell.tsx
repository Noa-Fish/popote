import type { ReactNode } from "react";
import { BottomNav } from "../components/ui/BottomNav";
import { OfflineBanner } from "../components/ui/OfflineBanner";
import { Topbar } from "../components/ui/Topbar";
import { UndoToast } from "../components/ui/UndoToast";
import { useHousehold } from "../features/household/HouseholdContext";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { stockItems, isOnline, removedFavoriteUndo, undoRemoveFavorite } = useHousehold();

  return (
    <>
      <a href="#main-content" className="skip-link">
        Aller au contenu
      </a>
      <Topbar stockCount={stockItems.length} />
      <OfflineBanner isOnline={isOnline} />
      {children}
      <BottomNav stockCount={stockItems.length} />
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
