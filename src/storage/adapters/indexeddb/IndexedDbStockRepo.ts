import type {
  AddStockInput,
  StockItem,
  UpdateStockInput,
} from "../../../domain/models/stock";
import {
  isSameStockMergeKey,
  resolveNextInitialQty,
  sortStockByName,
  toIsoDate,
} from "../../../domain/services/stockService";
import type { StockRepository } from "../../contracts";
import type { PopoteDatabase } from "./db";

function generateUid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export class IndexedDbStockRepo implements StockRepository {
  constructor(private readonly dbPromise: Promise<PopoteDatabase>) {}

  async listStock(householdId: string): Promise<StockItem[]> {
    const db = await this.dbPromise;
    const rows = await db.getAllFromIndex("household_stock", "by_household", householdId);
    return sortStockByName(rows);
  }

  async addStockItem(householdId: string, input: AddStockInput): Promise<StockItem> {
    const db = await this.dbPromise;
    const existing = await db.getAllFromIndex("household_stock", "by_household", householdId);
    const trimmedName = input.name.trim();
    const normalizedUnit = input.unit.trim() || "pièce";
    const normalizedExp = input.expiresAt?.trim() || "";
    const qtyToAdd = Number(input.qty) > 0 ? Number(input.qty) : 1;
    const nowIso = new Date().toISOString();

    const mergeCandidate = existing.find((item) =>
      isSameStockMergeKey(item, {
        name: trimmedName,
        zone: input.zone,
        unit: normalizedUnit,
        expiresAt: normalizedExp,
      })
    );

    if (mergeCandidate) {
      const prevBase =
        mergeCandidate.initialQty != null && mergeCandidate.initialQty > 0
          ? mergeCandidate.initialQty
          : mergeCandidate.qty;
      const updated: StockItem = {
        ...mergeCandidate,
        qty: Number((mergeCandidate.qty + qtyToAdd).toFixed(2)),
        initialQty: Number((prevBase + qtyToAdd).toFixed(2)),
        imageUrl: mergeCandidate.imageUrl || input.imageUrl || "",
        ingredientId: mergeCandidate.ingredientId || input.ingredientId || "",
        updatedAt: nowIso,
      };
      await db.put("household_stock", updated);
      return updated;
    }

    const created: StockItem = {
      uid: generateUid(),
      householdId,
      ingredientId: input.ingredientId || "",
      name: trimmedName,
      qty: Number(qtyToAdd.toFixed(2)),
      initialQty: Number(qtyToAdd.toFixed(2)),
      unit: normalizedUnit,
      zone: input.zone,
      expiresAt: normalizedExp,
      imageUrl: input.imageUrl || "",
      addedAt: toIsoDate(),
      updatedAt: nowIso,
    };

    await db.put("household_stock", created);
    return created;
  }

  async updateStockItem(
    householdId: string,
    uid: string,
    patch: UpdateStockInput
  ): Promise<StockItem | null> {
    const db = await this.dbPromise;
    const current = await db.get("household_stock", [householdId, uid]);
    if (!current) return null;

    const nextQty = patch.qty !== undefined ? Number(patch.qty.toFixed(2)) : current.qty;
    if (nextQty <= 0) {
      await db.delete("household_stock", [householdId, uid]);
      return null;
    }

    const nextUnit = patch.unit !== undefined ? patch.unit.trim() || current.unit : current.unit;
    const updated: StockItem = {
      ...current,
      qty: nextQty,
      initialQty: resolveNextInitialQty(current, nextQty, nextUnit),
      unit: nextUnit,
      zone: patch.zone ?? current.zone,
      expiresAt: patch.expiresAt !== undefined ? patch.expiresAt.trim() : current.expiresAt,
      updatedAt: new Date().toISOString(),
    };

    await db.put("household_stock", updated);
    return updated;
  }

  async removeStockItem(householdId: string, uid: string): Promise<void> {
    const db = await this.dbPromise;
    await db.delete("household_stock", [householdId, uid]);
  }

  async removeManyStockItems(householdId: string, uids: string[]): Promise<void> {
    if (uids.length === 0) return;
    const db = await this.dbPromise;
    const tx = db.transaction("household_stock", "readwrite");
    for (const uid of uids) {
      await tx.store.delete([householdId, uid]);
    }
    await tx.done;
  }

  async upsertStockItems(items: StockItem[]): Promise<void> {
    if (items.length === 0) return;
    const db = await this.dbPromise;
    const tx = db.transaction("household_stock", "readwrite");
    for (const item of items) {
      await tx.store.put(item);
    }
    await tx.done;
  }
}
