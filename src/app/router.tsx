import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RecipeCollectionPage } from "../features/recipes/pages/RecipeCollectionPage";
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
const HouseholdEquipmentPage = lazy(() =>
  import("../features/household/pages/HouseholdEquipmentPage").then((m) => ({
    default: m.HouseholdEquipmentPage,
  }))
);
const ProfilePage = lazy(() =>
  import("../features/profile/pages/ProfilePage").then((m) => ({
    default: m.ProfilePage,
  }))
);
const ProfileDietsPage = lazy(() =>
  import("../features/profile/pages/ProfileDietsPage").then((m) => ({
    default: m.ProfileDietsPage,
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
        <Route path="/favoris" element={<RecipeCollectionPage mode="favorites" />} />
        <Route path="/explorer/theme/:themeId" element={<RecipeCollectionPage mode="theme" />} />
        <Route path="/explorer/plat/:dishType" element={<RecipeCollectionPage mode="dishType" />} />
        <Route
          path="/explorer/ingredient/:ingredient"
          element={<RecipeCollectionPage mode="ingredient" />}
        />
        <Route path="/recettes/:slug" element={<RecipeDetailPage />} />
        <Route path="/stock" element={<StockPage />} />
        <Route path="/foyer" element={<HouseholdPage />} />
        <Route path="/foyer/equipements" element={<HouseholdEquipmentPage />} />
        <Route path="/profil" element={<ProfilePage />} />
        <Route path="/profil/regimes" element={<ProfileDietsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
