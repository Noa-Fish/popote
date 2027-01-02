import { describe, expect, it } from "vitest";
import {
  getRecipeThumbUrl,
  isPopoteMediaUrl,
  resolveCardRecipeImage,
  USE_RECIPE_THUMBS,
} from "../domain/services/recipeMedia";

const SAMPLE_URL =
  "https://nnuinqwpztoarstpwltk.supabase.co/storage/v1/object/public/popote-media/recipes/dahl-de-lentilles-corail.webp";

describe("recipeMedia", () => {
  it("maps recipe storage URLs to recipes-thumb URLs", () => {
    expect(getRecipeThumbUrl(SAMPLE_URL)).toBe(
      "https://nnuinqwpztoarstpwltk.supabase.co/storage/v1/object/public/popote-media/recipes-thumb/dahl-de-lentilles-corail.webp"
    );
  });

  it("leaves non-recipe URLs and empty values untouched", () => {
    const ingUrl =
      "https://nnuinqwpztoarstpwltk.supabase.co/storage/v1/object/public/popote-media/ingredients/ail.webp";
    expect(getRecipeThumbUrl(ingUrl)).toBe(ingUrl);
    expect(getRecipeThumbUrl("")).toBe("");
    expect(getRecipeThumbUrl(null)).toBe("");
    expect(getRecipeThumbUrl(undefined)).toBe("");
  });

  it("keeps full recipe URLs until USE_RECIPE_THUMBS is enabled", () => {
    expect(USE_RECIPE_THUMBS).toBe(false);
    expect(resolveCardRecipeImage(SAMPLE_URL, "https://fallback.example/a.webp")).toEqual({
      src: SAMPLE_URL,
      fallbackSrc: "https://fallback.example/a.webp",
    });
  });

  it("detects popote-media Supabase Storage URLs", () => {
    expect(isPopoteMediaUrl(SAMPLE_URL)).toBe(true);
    expect(isPopoteMediaUrl("https://cdn.example.com/other.webp")).toBe(false);
    expect(isPopoteMediaUrl(null)).toBe(false);
  });
});
