import { DEFAULT_STOCK_ZONES, type StorageZone } from "../../../domain/models/stock";
import { sortZonesByOrder } from "../../../domain/services/stockService";
import { normalizeText } from "../../../domain/services/textNormalizer";
import type { ZoneRepository } from "../../contracts";
import type { PopoteDatabase } from "./db";

function slugifyZoneId(label: string): string {
  const base = normalizeText(label)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix = Math.random().toString(36).slice(2, 6);
  return base ? `${base}-${suffix}` : `zone-${suffix}`;
}

export class IndexedDbZoneRepo implements ZoneRepository {
  constructor(private readonly dbPromise: Promise<PopoteDatabase>) {}

  async ensureDefaultZones(householdId: string): Promise<StorageZone[]> {
    const db = await this.dbPromise;
    const existing = await db.getAllFromIndex("household_zones", "by_household", householdId);
    if (existing.length > 0) {
      return sortZonesByOrder(existing);
    }

    const nowIso = new Date().toISOString();
    const defaults: StorageZone[] = DEFAULT_STOCK_ZONES.map((z, idx) => ({
      id: z.id,
      householdId,
      label: z.label,
      order: idx,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    const tx = db.transaction("household_zones", "readwrite");
    for (const zone of defaults) {
      await tx.store.put(zone);
    }
    await tx.done;

    return defaults;
  }

  async listZones(householdId: string): Promise<StorageZone[]> {
    const db = await this.dbPromise;
    const rows = await db.getAllFromIndex("household_zones", "by_household", householdId);
    return sortZonesByOrder(rows);
  }

  async createZone(householdId: string, label: string): Promise<StorageZone> {
    const trimmed = label.trim();
    if (!trimmed) {
      throw new Error("Le nom de la zone ne peut pas être vide.");
    }

    const db = await this.dbPromise;
    const existing = await this.listZones(householdId);
    const maxOrder = existing.reduce((max, z) => Math.max(max, z.order), -1);
    const nowIso = new Date().toISOString();

    const created: StorageZone = {
      id: slugifyZoneId(trimmed),
      householdId,
      label: trimmed,
      order: maxOrder + 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await db.put("household_zones", created);
    return created;
  }

  async renameZone(
    householdId: string,
    zoneId: string,
    label: string
  ): Promise<StorageZone | null> {
    const trimmed = label.trim();
    if (!trimmed) {
      throw new Error("Le nom de la zone ne peut pas être vide.");
    }

    const db = await this.dbPromise;
    const current = await db.get("household_zones", [householdId, zoneId]);
    if (!current) return null;

    const updated: StorageZone = {
      ...current,
      label: trimmed,
      updatedAt: new Date().toISOString(),
    };
    await db.put("household_zones", updated);
    return updated;
  }

  async reorderZones(householdId: string, orderedZoneIds: string[]): Promise<StorageZone[]> {
    const db = await this.dbPromise;
    const existing = await this.listZones(householdId);
    const byId = new Map(existing.map((z) => [z.id, z]));
    const nowIso = new Date().toISOString();

    const reordered: StorageZone[] = [];
    const seen = new Set<string>();

    orderedZoneIds.forEach((id) => {
      const zone = byId.get(id);
      if (zone && !seen.has(id)) {
        seen.add(id);
        reordered.push({ ...zone, order: reordered.length, updatedAt: nowIso });
      }
    });

    for (const zone of existing) {
      if (!seen.has(zone.id)) {
        reordered.push({ ...zone, order: reordered.length, updatedAt: nowIso });
      }
    }

    const tx = db.transaction("household_zones", "readwrite");
    for (const zone of reordered) {
      await tx.store.put(zone);
    }
    await tx.done;

    return reordered;
  }

  async deleteZone(
    householdId: string,
    zoneId: string,
    reassignToZoneId?: string
  ): Promise<void> {
    const db = await this.dbPromise;
    const zones = await this.listZones(householdId);
    if (zones.length <= 1) {
      throw new Error("Vous devez conserver au moins une zone de rangement.");
    }

    const stockRows = await db.getAllFromIndex("household_stock", "by_household", householdId);
    const affected = stockRows.filter((item) => item.zone === zoneId);

    if (affected.length > 0 && !reassignToZoneId) {
      throw new Error("Choisissez une zone de destination pour les articles de cette zone.");
    }

    const nowIso = new Date().toISOString();
    const tx = db.transaction(["household_zones", "household_stock"], "readwrite");

    if (affected.length > 0 && reassignToZoneId) {
      const stockStore = tx.objectStore("household_stock");
      for (const item of affected) {
        await stockStore.put({ ...item, zone: reassignToZoneId, updatedAt: nowIso });
      }
    }

    await tx.objectStore("household_zones").delete([householdId, zoneId]);
    await tx.done;
  }
}
