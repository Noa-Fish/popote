import { Navigate, Route, Routes } from "react-router-dom";
import { useHousehold } from "../features/household/HouseholdContext";
import { HouseholdPage } from "../features/household/pages/HouseholdPage";
import { RecipeDetailPage } from "../features/recipes/pages/RecipeDetailPage";
import { RecipesCatalogPage } from "../features/recipes/pages/RecipesCatalogPage";
import { StockPage } from "../features/stock/pages/StockPage";

export function AppRouter() {
  const { needsHousehold, isLoading } = useHousehold();

  if (!isLoading && needsHousehold) {
    return (
      <Routes>
        <Route path="/foyer" element={<HouseholdPage />} />
        <Route path="*" element={<Navigate to="/foyer" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<RecipesCatalogPage />} />
      <Route path="/recettes/:slug" element={<RecipeDetailPage />} />
      <Route path="/stock" element={<StockPage />} />
      <Route path="/foyer" element={<HouseholdPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
