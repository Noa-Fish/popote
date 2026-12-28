import type { ReactNode } from "react";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider, useAuth } from "../features/auth/AuthContext";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { HouseholdProvider } from "../features/household/HouseholdContext";
import { ProfileProvider } from "../features/profile/ProfileContext";
import { PwaProvider } from "../features/pwa/PwaContext";
import { RecipeFiltersProvider } from "../features/recipes/context/RecipeFiltersContext";
import { StorageProvider } from "../storage/StorageContext";
import { AppShell } from "./AppShell";
import { AppRouter } from "./router";

function AuthGate({ children }: { children: ReactNode }) {
  const { isAuthRequired, isLoading, isAuthenticated } = useAuth();

  if (isAuthRequired && isLoading) {
    return (
      <main
        className="container"
        style={{ padding: "48px 16px", textAlign: "center", color: "var(--muted)" }}
      >
        Chargement de votre session…
      </main>
    );
  }

  if (isAuthRequired && !isAuthenticated) {
    return <LoginPage />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <StorageProvider>
      <PwaProvider>
        <AuthProvider>
          <AuthGate>
            <ProfileProvider>
              <HouseholdProvider>
                <BrowserRouter>
                  <RecipeFiltersProvider>
                    <AppShell>
                      <AppRouter />
                    </AppShell>
                  </RecipeFiltersProvider>
                </BrowserRouter>
              </HouseholdProvider>
            </ProfileProvider>
          </AuthGate>
        </AuthProvider>
      </PwaProvider>
    </StorageProvider>
  );
}
