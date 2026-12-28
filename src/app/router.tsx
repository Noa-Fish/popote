import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RecipesCatalogPage } from "../features/recipes/pages/RecipesCatalogPage";

const RecipeDetailPage = lazy(() =>
  import("../features/recipes/pages/RecipeDetailPage").then((m) => ({
    default: m.RecipeDetailPage,
  }))
);
const StockPage = lazy(() =>
  import("../features/stock/pages/StockPage").then((m) => ({
    default: m.StockPage,
  }))
);
const HouseholdPage = lazy(() =>
  import("../features/household/pages/HouseholdPage").then((m) => ({
    default: m.HouseholdPage,
  }))
);
const ProfilePage = lazy(() =>
  import("../features/profile/pages/ProfilePage").then((m) => ({
    default: m.ProfilePage,
  }))
);

function RouteFallback() {
  return (
    <main
      id="main-content"
      className="container"
      style={{ padding: "48px 16px", textAlign: "center", color: "var(--muted)" }}
    >
      Chargement…
    </main>
  );
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<RecipesCatalogPage />} />
        <Route path="/recettes/:slug" element={<RecipeDetailPage />} />
        <Route path="/stock" element={<StockPage />} />
        <Route path="/foyer" element={<HouseholdPage />} />
        <Route path="/profil" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
