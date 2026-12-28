import { useMemo, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { BottomNav } from "../components/ui/BottomNav";
import { BottomSheet } from "../components/ui/BottomSheet";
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
  const navigate = useNavigate();
  const { client, user } = useAuth();
  const {
    stockItems,
    isOnline,
    householdRequiredOpen,
    closeHouseholdRequired,
    removedFavoriteUndo,
    undoRemoveFavorite,
  } = useHousehold();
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
      <BottomSheet
        open={householdRequiredOpen}
        onClose={closeHouseholdRequired}
        title="Foyer requis"
        subtitle="Les favoris sont enregistrés au sein d'un foyer"
        footer={
          <button
            type="button"
            onClick={() => {
              closeHouseholdRequired();
              navigate("/foyer");
            }}
            style={{
              width: "100%",
              minHeight: 46,
              border: "none",
              borderRadius: 999,
              background: "var(--coral)",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: "0.94rem",
              cursor: "pointer",
            }}
          >
            Aller dans Foyer
          </button>
        }
      >
        <p style={{ margin: 0, fontSize: "0.92rem", color: "var(--muted)", lineHeight: 1.5 }}>
          Créez votre propre foyer ou rejoignez un proche avec son code <strong>POP-XXXX</strong>{" "}
          pour enregistrer vos recettes favorites.
        </p>
      </BottomSheet>
    </>
  );
}
