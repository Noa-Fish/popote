import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  AppBootSkeleton,
  CarouselSentinelSkeleton,
  HomeFeedSkeleton,
  MembersSkeleton,
  PreferenceTilesSkeleton,
  ProfilePageSkeleton,
  RecipeDetailSkeleton,
  RecipeGridSkeleton,
  StockListSkeleton,
} from "../components/ui/Skeleton";
import { SmartImage } from "../components/ui/SmartImage";

describe("SmartImage shimmer & loading behavior", () => {
  it("sets decoding=async, shows shimmer while loading, and clears it on load", () => {
    render(
      <SmartImage
        src="https://example.com/plate.webp"
        alt="Bol repas"
        skeletonShape="circle"
      />
    );
    const img = screen.getByRole("img", { name: "Bol repas" });
    expect(img).toHaveAttribute("decoding", "async");
    expect(img).not.toHaveAttribute("crossorigin");
    expect(img.className).toMatch(/imgLoading/);
    expect(img.className).toMatch(/imgLoadingCircle/);

    fireEvent.load(img);
    expect(img.className).not.toMatch(/imgLoading/);
    expect(img.className).toMatch(/imgLoaded/);
  });

  it("falls back to fallbackSrc and then placeholder SVG on error", () => {
    const { container } = render(
      <SmartImage
        src="https://example.com/missing.webp"
        fallbackSrc="https://example.com/fallback.webp"
        alt="Recette"
      />
    );
    const img = screen.getByRole("img", { name: "Recette" });
    fireEvent.error(img);
    expect(screen.getByRole("img", { name: "Recette" })).toHaveAttribute(
      "src",
      "https://example.com/fallback.webp"
    );

    fireEvent.error(screen.getByRole("img", { name: "Recette" }));
    expect(screen.queryByRole("img", { name: "Recette" })).not.toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("skips shimmer when skeletonShape is none", () => {
    render(
      <SmartImage
        src="https://example.com/icon.webp"
        alt="Icône"
        skeletonShape="none"
      />
    );
    const img = screen.getByRole("img", { name: "Icône" });
    expect(img.className).not.toMatch(/imgLoading/);
  });
});

describe("Unified loading skeletons", () => {
  it("renders accessible aria-busy regions for all skeleton variants", () => {
    const { rerender } = render(<HomeFeedSkeleton />);
    expect(screen.getByLabelText("Chargement des recettes")).toHaveAttribute("aria-busy", "true");

    rerender(<CarouselSentinelSkeleton />);
    expect(screen.getByLabelText("Chargement des sélections suivantes")).toHaveAttribute(
      "aria-busy",
      "true"
    );

    rerender(<RecipeGridSkeleton count={4} />);
    expect(screen.getByLabelText("Chargement des recettes")).toHaveAttribute("aria-busy", "true");

    rerender(<RecipeDetailSkeleton />);
    expect(screen.getByLabelText("Chargement de la recette")).toHaveAttribute("aria-busy", "true");

    rerender(<StockListSkeleton />);
    expect(screen.getByLabelText("Chargement du stock")).toHaveAttribute("aria-busy", "true");

    rerender(<MembersSkeleton />);
    expect(screen.getByLabelText("Chargement des membres")).toHaveAttribute("aria-busy", "true");

    rerender(<PreferenceTilesSkeleton />);
    expect(screen.getByLabelText("Chargement des préférences")).toHaveAttribute(
      "aria-busy",
      "true"
    );

    rerender(<ProfilePageSkeleton />);
    expect(screen.getByLabelText("Chargement du profil")).toHaveAttribute("aria-busy", "true");

    rerender(<AppBootSkeleton label="Chargement de votre session" />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Chargement de votre session")).toBeInTheDocument();
  });
});
