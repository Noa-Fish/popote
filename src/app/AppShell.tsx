import type { ReactNode } from "react";
import { BottomNav } from "../components/ui/BottomNav";
import { Topbar } from "../components/ui/Topbar";
import { useHousehold } from "../features/household/HouseholdContext";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { stockItems } = useHousehold();

  return (
    <>
      <a href="#main-content" className="skip-link">
        Aller au contenu
      </a>
      <Topbar stockCount={stockItems.length} />
      {children}
      <BottomNav stockCount={stockItems.length} />
    </>
  );
}
