import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RELEASES, UPCOMING_ITEMS } from "../data/whatsNew";
import {
  PWA_BANNER_DISMISSED_KEY,
  WHATS_NEW_SEEN_KEY,
} from "../domain/services/pwaService";
import { PwaInstallBanner } from "../features/pwa/components/PwaInstallBanner";
import { WhatsNewSheet } from "../features/pwa/components/WhatsNewSheet";
import { PwaProvider, usePwa } from "../features/pwa/PwaContext";

function mockMatchMedia(matchesStandalone: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(display-mode: standalone)" ? matchesStandalone : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

function WhatsNewLauncher() {
  const { openWhatsNew, hasUnreadWhatsNew } = usePwa();
  return (
    <button type="button" onClick={openWhatsNew}>
      Ouvrir nouveautés {hasUnreadWhatsNew ? "(non lu)" : "(lu)"}
    </button>
  );
}

describe("PWA UI components", () => {
  beforeEach(() => {
    localStorage.clear();
    mockMatchMedia(false);
  });

  it("shows PwaInstallBanner, opens the 3-step desktop Chrome guide, and persists dismiss", () => {
    render(
      <PwaProvider>
        <PwaInstallBanner />
      </PwaProvider>
    );

    expect(screen.getByText(/Installer Popote sur votre écran d'accueil/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Voir" }));
    expect(screen.getByRole("heading", { name: "Installer Popote" })).toBeInTheDocument();
    expect(
      screen.getByText(/Ouvrez l'option d'installation dans Chrome/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "J'ai compris" }));
    expect(screen.queryByRole("heading", { name: "Installer Popote" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Masquer la suggestion d'installation" }));
    expect(
      screen.queryByText(/Installer Popote sur votre écran d'accueil/i)
    ).not.toBeInTheDocument();
    expect(localStorage.getItem(PWA_BANNER_DISMISSED_KEY)).toBe("1");
  });

  it("hides PwaInstallBanner when running in standalone mode", () => {
    mockMatchMedia(true);
    render(
      <PwaProvider>
        <PwaInstallBanner />
      </PwaProvider>
    );

    expect(
      screen.queryByText(/Installer Popote sur votre écran d'accueil/i)
    ).not.toBeInTheDocument();
  });

  it("keeps sheet closed on new release (Choix B), renders reactions and proposer button, and clears unread dot on close", () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, "old-release-id");
    render(
      <PwaProvider>
        <WhatsNewLauncher />
        <WhatsNewSheet />
      </PwaProvider>
    );

    // Choix B: unread dot/state active without auto-opening the dialog.
    expect(screen.getByRole("button", { name: /Ouvrir nouveautés \(non lu\)/i })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Nouveautés & À venir" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Ouvrir nouveautés/i }));
    expect(screen.getByRole("heading", { name: "Nouveautés & À venir" })).toBeInTheDocument();
    expect(screen.getByText(RELEASES[0].title)).toBeInTheDocument();
    // Reactions are visible on Nouveautés cards and propose CTA sits in the sheet footer.
    expect(screen.getAllByRole("button", { name: "J'ai hâte" }).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("button", { name: /Proposer une idée ou un bug/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "À venir" }));
    expect(screen.getByText(UPCOMING_ITEMS[0].title)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "J'ai hâte" }).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("button", { name: /Proposer une idée ou un bug/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe(RELEASES[0].id);
    expect(screen.getByRole("button", { name: /Ouvrir nouveautés \(lu\)/i })).toBeInTheDocument();
  });
});
