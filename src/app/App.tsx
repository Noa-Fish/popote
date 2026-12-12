import { BrowserRouter } from "react-router-dom";
import { HouseholdProvider } from "../features/household/HouseholdContext";
import { RecipeFiltersProvider } from "../features/recipes/context/RecipeFiltersContext";
import { StorageProvider } from "../storage/StorageContext";
import { AppShell, useCatalogModalState } from "./AppShell";
import { AppRouter } from "./router";

export function App() {
  const modal = useCatalogModalState();

  return (
    <StorageProvider>
      <HouseholdProvider>
        <RecipeFiltersProvider>
          <BrowserRouter>
            <AppShell
              catalogModalOpen={modal.open}
              onOpenCatalogModal={modal.openModal}
              onCloseCatalogModal={modal.closeModal}
            >
              <AppRouter onOpenCatalogModal={modal.openModal} />
            </AppShell>
          </BrowserRouter>
        </RecipeFiltersProvider>
      </HouseholdProvider>
    </StorageProvider>
  );
}
