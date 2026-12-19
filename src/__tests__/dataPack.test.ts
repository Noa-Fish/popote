import { describe, expect, it } from "vitest";
import { parsePopoteDataPack } from "../domain/models/dataPack";

describe("parsePopoteDataPack", () => {
  it("rejects invalid inputs with exact error messages", () => {
    expect(() => parsePopoteDataPack(null)).toThrow(
      "Format JSON invalide : objet ou tableau de recettes attendu."
    );
    expect(() => parsePopoteDataPack("invalid")).toThrow(
      "Format JSON invalide : objet ou tableau de recettes attendu."
    );
    expect(() => parsePopoteDataPack([null, { id: "r1" }])).toThrow(
      "Aucune recette valide trouvée dans le fichier JSON."
    );
    expect(() => parsePopoteDataPack({})).toThrow(
      "Champ 'recipes' manquant dans le fichier PopoteDataPack."
    );
    expect(() => parsePopoteDataPack({ recipes: [] })).toThrow(
      "Le catalogue ne contient aucune recette valide."
    );
  });

  it("supports raw Recipe[] input and rejects arrays for author and eatingHabits", () => {
    const pack = parsePopoteDataPack([
      {
        id: "r1",
        title: "Pâtes au pesto",
        author: ["invalid"],
        eatingHabits: ["vegetarian"],
      },
    ]);

    expect(pack.format).toBe("popote-data-pack");
    expect(pack.ingredients).toEqual([]);
    expect(pack.recipes).toHaveLength(1);
    expect(pack.recipes[0]).toMatchObject({
      id: "r1",
      slug: "r1",
      title: "Pâtes au pesto",
      author: null,
      eatingHabits: {},
      backgroundColor: "#14532d",
      difficulty: 1,
      covers: 2,
      priceLevel: 1,
    });
  });

  it("filters null and primitive entries from recipe sub-arrays", () => {
    const pack = parsePopoteDataPack({
      version: 2,
      exportedAt: "2026-12-19T10:00:00.000Z",
      recipes: [
        {
          id: "r2",
          title: "Soupe",
          nutritionalFacts: [null, "bad", [], { label: "Énergie", amount: 200, unit: "kcal" }],
          scores: [null, 42, { id: "eco", label: "Éco", score: "A", description: "Bon" }],
          constituents: [null, "sel", { id: "c1", name: "Carotte", quantityPerCover: 100 }],
          directions: [null, true, { label: "Cuire", videoTimecodeStart: null, involvedIngredients: [] }],
          utensils: ["casserole", 123, null],
        },
      ],
      ingredients: [null, [], { id: "i1", name: "Carotte" }],
    });

    const recipe = pack.recipes[0];
    expect(pack.version).toBe(2);
    expect(pack.exportedAt).toBe("2026-12-19T10:00:00.000Z");
    expect(recipe.nutritionalFacts).toHaveLength(1);
    expect(recipe.scores).toHaveLength(1);
    expect(recipe.constituents).toHaveLength(1);
    expect(recipe.directions).toHaveLength(1);
    expect(recipe.utensils).toEqual(["casserole"]);
    expect(pack.ingredients).toEqual([
      { id: "i1", name: "Carotte", imageUrl: "", isBasicIngredient: false },
    ]);
  });
});
