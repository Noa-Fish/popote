import { useState } from "react";
import { BrowserRouter } from "react-router-dom";
import { HouseholdProvider } from "../features/household/HouseholdContext";
import { RecipeFiltersProvider } from "../features/recipes/context/RecipeFiltersContext";
import { StorageProvider } from "../storage/StorageContext";
import { AppShell } from "./AppShell";
import { AppRouter } from "./router";

export function App() {
  const [catalogModalOpen, setCatalogModalOpen] = useState(false);

  return (
    <StorageProvider>
      <HouseholdProvider>
        <RecipeFiltersProvider>
          <BrowserRouter>
            <AppShell
              catalogModalOpen={catalogModalOpen}
              onOpenCatalogModal={() => setCatalogModalOpen(true)}
              onCloseCatalogModal={() => setCatalogModalOpen(false)}
            >
              <AppRouter onOpenCatalogModal={() => setCatalogModalOpen(true)} />
            </AppShell>
          </BrowserRouter>
        </RecipeFiltersProvider>
      </HouseholdProvider>
    </StorageProvider>
  );
}
