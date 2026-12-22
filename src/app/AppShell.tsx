import { useMemo, type ReactNode } from "react";
import { BottomNav } from "../components/ui/BottomNav";
import { OfflineBanner } from "../components/ui/OfflineBanner";
import { Topbar } from "../components/ui/Topbar";
import { UndoToast } from "../components/ui/UndoToast";
import { isUrgentStockItem } from "../domain/services/stockService";
import { useAuth } from "../features/auth/AuthContext";
import { useHousehold } from "../features/household/HouseholdContext";
import { WhatsNewSheet } from "../features/pwa/components/WhatsNewSheet";
import { usePwa } from "../features/pwa/PwaContext";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { client, user } = useAuth();
  const { stockItems, isOnline, removedFavoriteUndo, undoRemoveFavorite } = useHousehold();
  const { hasUnreadWhatsNew } = usePwa();

  const urgentStockCount = useMemo(
    () => stockItems.filter((item) => isUrgentStockItem(item)).length,
    [stockItems]
  );

  return (
    <>
      <a href="#main-content" className="skip-link">
        Aller au contenu
      </a>
      <Topbar urgentStockCount={urgentStockCount} hasUnreadWhatsNew={hasUnreadWhatsNew} />
      <OfflineBanner isOnline={isOnline} />
      {children}
      <BottomNav urgentStockCount={urgentStockCount} hasUnreadWhatsNew={hasUnreadWhatsNew} />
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
      <WhatsNewSheet client={client} userId={user?.id ?? null} isOnline={isOnline} />
    </>
  );
}
