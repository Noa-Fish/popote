import type { SupabaseClient } from "@supabase/supabase-js";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { BottomNav } from "../components/ui/BottomNav";
import { ProfileAvatar } from "../components/ui/ProfileAvatar";
import { Topbar } from "../components/ui/Topbar";
import { getProfileInitial } from "../domain/models/household";
import { validateAvatarFile } from "../domain/services/avatarService";
import {
  listHouseholdMembers,
  listUserHouseholds,
  upsertUserProfile,
} from "../storage/adapters/supabase/householdCloudService";

describe("getProfileInitial", () => {
  it("extracts uppercase initial for standard and accented names", () => {
    expect(getProfileInitial("camille")).toBe("C");
    expect(getProfileInitial("  Élodie  ")).toBe("É");
    expect(getProfileInitial("çetin")).toBe("Ç");
  });

  it("returns null for empty, whitespace, null, undefined, or non-letter inputs", () => {
    expect(getProfileInitial("")).toBeNull();
    expect(getProfileInitial("   ")).toBeNull();
    expect(getProfileInitial(null)).toBeNull();
    expect(getProfileInitial(undefined)).toBeNull();
    expect(getProfileInitial("1234")).toBeNull();
  });
});

describe("validateAvatarFile", () => {
  it("accepts valid WebP, JPEG, and PNG files within size limits", () => {
    expect(validateAvatarFile({ type: "image/webp", size: 40_000 })).toBeNull();
    expect(validateAvatarFile({ type: "image/jpeg", size: 120_000 })).toBeNull();
    expect(validateAvatarFile({ type: "image/png", size: 200_000 })).toBeNull();
  });

  it("rejects unsupported mime types, empty files, and oversized files", () => {
    expect(validateAvatarFile({ type: "image/gif", size: 10_000 })).toMatch(/Format non supporté/);
    expect(validateAvatarFile({ type: "image/png", size: 0 })).toMatch(/vide/);
    expect(validateAvatarFile({ type: "image/jpeg", size: 11 * 1024 * 1024 })).toMatch(
      /volumineuse/
    );
  });
});

describe("ProfileAvatar", () => {
  it("renders photo first, falls back to initial on image error, then to silhouette when no name", () => {
    const { container, rerender } = render(
      <ProfileAvatar
        avatarUrl="https://example.supabase.co/storage/v1/object/public/popote-avatars/u1/avatar.webp"
        firstName="Élodie"
      />
    );

    const img = container.querySelector("img");
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute(
      "src",
      "https://example.supabase.co/storage/v1/object/public/popote-avatars/u1/avatar.webp"
    );

    fireEvent.error(img!);
    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(screen.getByText("É")).toBeInTheDocument();

    rerender(<ProfileAvatar avatarUrl="" firstName="" />);
    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("shows unread dot only when hasUnreadDot is true", () => {
    const { rerender } = render(<ProfileAvatar firstName="Camille" hasUnreadDot={false} />);
    expect(screen.queryByLabelText("Nouveautés non lues")).not.toBeInTheDocument();

    rerender(<ProfileAvatar firstName="Camille" hasUnreadDot />);
    expect(screen.getByLabelText("Nouveautés non lues")).toBeInTheDocument();
  });
});

describe("Topbar & BottomNav separation (E3-S5)", () => {
  it("renders Profil button with unread dot exclusively on Profil and removes Stock tab", () => {
    render(
      <MemoryRouter initialEntries={["/profil"]}>
        <Topbar profile={{ firstName: "Camille", avatarUrl: "" }} hasUnreadWhatsNew />
      </MemoryRouter>
    );

    const profileLink = screen.getByRole("link", { name: "Mon profil" });
    expect(profileLink).toHaveAttribute("href", "/profil");
    expect(profileLink).toHaveAttribute("aria-current", "page");
    expect(profileLink).toContainElement(screen.getByLabelText("Nouveautés non lues"));

    const foyerLink = screen.getByRole("link", { name: "Foyer" });
    expect(foyerLink).toHaveAttribute("href", "/foyer");
    expect(foyerLink).not.toContainElement(screen.getByLabelText("Nouveautés non lues"));

    expect(screen.queryByRole("link", { name: /stock/i })).not.toBeInTheDocument();
  });

  it("renders exactly 2 tabs in BottomNav and highlights Foyer visually on /stock", () => {
    render(
      <MemoryRouter initialEntries={["/stock"]}>
        <BottomNav />
      </MemoryRouter>
    );

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Recettes" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("link", { name: /stock/i })).not.toBeInTheDocument();

    const foyerTab = screen.getByRole("link", { name: "Foyer" });
    expect(foyerTab).toHaveAttribute("href", "/foyer");
    expect(foyerTab).not.toHaveAttribute("aria-current", "page");
    expect(foyerTab.className).toMatch(/tabActive/);
  });

  it("sets aria-current=page on Foyer tab when on /foyer", () => {
    render(
      <MemoryRouter initialEntries={["/foyer"]}>
        <BottomNav />
      </MemoryRouter>
    );

    const foyerTab = screen.getByRole("link", { name: "Foyer" });
    expect(foyerTab).toHaveAttribute("aria-current", "page");
  });

  it("highlights Recettes on /explorer/* and Mon profil on /favoris", () => {
    const first = render(
      <MemoryRouter initialEntries={["/explorer/theme/quick"]}>
        <Topbar profile={{ firstName: "Camille", avatarUrl: "" }} />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: "Recettes" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Mon profil" })).not.toHaveAttribute("aria-current");
    first.unmount();

    const second = render(
      <MemoryRouter initialEntries={["/favoris"]}>
        <Topbar profile={{ firstName: "Camille", avatarUrl: "" }} />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: "Mon profil" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Recettes" })).not.toHaveAttribute("aria-current");
    second.unmount();

    render(
      <MemoryRouter initialEntries={["/explorer/ingredient/poireau"]}>
        <BottomNav />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: "Recettes" })).toHaveAttribute("aria-current", "page");
  });

  it("scrolls to top when clicking Recettes or brand link on Home", () => {
    const scrollToSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const navRender = render(
      <MemoryRouter initialEntries={["/"]}>
        <BottomNav />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("link", { name: "Recettes" }));
    expect(scrollToSpy).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    navRender.unmount();

    scrollToSpy.mockClear();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Topbar profile={{ firstName: "Camille", avatarUrl: "" }} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("link", { name: "Recettes" }));
    expect(scrollToSpy).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    scrollToSpy.mockClear();
    fireEvent.click(screen.getByRole("link", { name: "Accueil Popote" }));
    expect(scrollToSpy).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    scrollToSpy.mockRestore();
  });
});

describe("householdCloudService shared contract (E3-S5 / E4-S1)", () => {
  it("calls list_household_members_details and maps avatarUrl, dietHabits, excludedIngredients", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        {
          household_id: "hh-1",
          user_id: "u-1",
          role: "owner",
          joined_at: "2026-12-28T10:00:00Z",
          email: "camille@example.com",
          first_name: "Camille",
          avatar_url: "https://cdn.example/u-1/avatar.webp",
          diet_habits: ["vegetarian"],
          excluded_ingredients: ["coriandre"],
        },
      ],
      error: null,
    });
    const client = { rpc } as unknown as SupabaseClient;

    const members = await listHouseholdMembers(client, "hh-1");

    expect(rpc).toHaveBeenCalledWith("list_household_members_details", {
      target_household_id: "hh-1",
    });
    expect(members[0]).toMatchObject({
      userId: "u-1",
      firstName: "Camille",
      avatarUrl: "https://cdn.example/u-1/avatar.webp",
      dietHabits: ["vegetarian"],
      excludedIngredients: ["coriandre"],
    });
  });

  it("maps excluded_utensils in listUserHouseholds and preserves profile columns in upsertUserProfile", async () => {
    const eq = vi.fn().mockResolvedValue({
      data: [
        {
          role: "owner",
          households: {
            id: "hh-1",
            slug: "maison",
            name: "Maison",
            created_at: "2026-12-01T00:00:00Z",
            excluded_utensils: ["Four", "Mixeur"],
          },
        },
      ],
      error: null,
    });
    const select = vi.fn().mockReturnValue({ eq });

    const single = vi.fn().mockResolvedValue({
      data: {
        user_id: "u-1",
        first_name: "Camille",
        avatar_url: "https://cdn.example/avatar.webp",
        diet_habits: ["porkless"],
        excluded_ingredients: ["champignon"],
      },
      error: null,
    });
    const upsertSelect = vi.fn().mockReturnValue({ single });
    const upsert = vi.fn().mockReturnValue({ select: upsertSelect });

    const client = {
      from: vi.fn((table: string) => {
        if (table === "household_members") return { select };
        return { upsert };
      }),
    } as unknown as SupabaseClient;

    const households = await listUserHouseholds(client, "u-1");
    expect(households[0].excludedUtensils).toEqual(["Four", "Mixeur"]);

    const saved = await upsertUserProfile(client, { userId: "u-1", firstName: "  Camille  " });
    const [payload] = upsert.mock.calls[0];
    expect(payload).toMatchObject({ user_id: "u-1", first_name: "Camille" });
    expect(payload).not.toHaveProperty("avatar_url");
    expect(payload).not.toHaveProperty("diet_habits");
    expect(payload).not.toHaveProperty("excluded_ingredients");
    expect(saved).toMatchObject({
      userId: "u-1",
      firstName: "Camille",
      avatarUrl: "https://cdn.example/avatar.webp",
      dietHabits: ["porkless"],
      excludedIngredients: ["champignon"],
    });
  });
});
