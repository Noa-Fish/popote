import { Navigate, Route, Routes } from "react-router-dom";
import { RecipeDetailPage } from "../features/recipes/pages/RecipeDetailPage";
import { RecipesCatalogPage } from "../features/recipes/pages/RecipesCatalogPage";

interface AppRouterProps {
  onOpenCatalogModal: () => void;
}

export function AppRouter({ onOpenCatalogModal }: AppRouterProps) {
  return (
    <Routes>
      <Route path="/" element={<RecipesCatalogPage onOpenCatalogModal={onOpenCatalogModal} />} />
      <Route path="/recettes/:slug" element={<RecipeDetailPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
