// Flip to true after populating popote-media/recipes-thumb/ via the private thumbs script.
export const USE_RECIPE_THUMBS = false;

const RECIPES_PATH_SEGMENT = "/popote-media/recipes/";
const RECIPES_THUMB_SEGMENT = "/popote-media/recipes-thumb/";

export function getRecipeThumbUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (!url.includes(RECIPES_PATH_SEGMENT)) return url;
  return url.replace(RECIPES_PATH_SEGMENT, RECIPES_THUMB_SEGMENT);
}

export function isPopoteMediaUrl(url: string | null | undefined): boolean {
  return Boolean(url && url.includes(".supabase.co/storage/v1/object/public/popote-media/"));
}

export function resolveCardRecipeImage(
  url: string | null | undefined,
  fallback?: string | null
): { src: string; fallbackSrc: string | undefined } {
  if (USE_RECIPE_THUMBS && url && url.includes(RECIPES_PATH_SEGMENT)) {
    return { src: getRecipeThumbUrl(url), fallbackSrc: url };
  }
  return { src: url ?? "", fallbackSrc: fallback ?? undefined };
}
