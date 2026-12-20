import { BrowserRouter } from "react-router-dom";
import { HouseholdProvider } from "../features/household/HouseholdContext";
import { RecipeFiltersProvider } from "../features/recipes/context/RecipeFiltersContext";
import { StorageProvider } from "../storage/StorageContext";
import { AppShell } from "./AppShell";
import { AppRouter } from "./router";

export function App() {
  return (
    <StorageProvider>
      <HouseholdProvider>
        <RecipeFiltersProvider>
          <BrowserRouter>
            <AppShell>
              <AppRouter />
            </AppShell>
          </BrowserRouter>
        </RecipeFiltersProvider>
      </HouseholdProvider>
    </StorageProvider>
  );
}
