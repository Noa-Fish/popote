import { parsePopoteDataPack } from "../domain/models/dataPack";
import type { StorageAdapter } from "./contracts";

export function hasLocalDataPackFlag(): boolean {
  if (typeof document === "undefined") return false;
  const meta = document.querySelector('meta[name="popote-local-pack"]');
  return meta?.getAttribute("content") === "true";
}

export async function bootstrapLocalDataPackIfNeeded(
  storage: StorageAdapter,
  householdId: string
): Promise<boolean> {
  if (!hasLocalDataPackFlag()) return false;

  const existing = await storage.recipes.listRecipes(householdId);
  if (existing.length > 0) return false;

  const res = await fetch("/data/local/popote-pack.json");
  if (!res.ok) return false;

  const json: unknown = await res.json();
  const pack = parsePopoteDataPack(json);
  await storage.recipes.importDataPack(householdId, pack);
  return true;
}
