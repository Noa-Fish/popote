import { DEFAULT_LOCAL_HOUSEHOLD, type Household } from "../../../domain/models/household";
import type { HouseholdRepository } from "../../contracts";
import type { PopoteDatabase } from "./db";

export class IndexedDbHouseholdRepo implements HouseholdRepository {
  constructor(private readonly dbPromise: Promise<PopoteDatabase>) {}

  async ensureDefaultHousehold(): Promise<Household> {
    const db = await this.dbPromise;
    const existing = await db.get("households", DEFAULT_LOCAL_HOUSEHOLD.id);
    if (existing) return existing;

    await db.put("households", DEFAULT_LOCAL_HOUSEHOLD);
    return DEFAULT_LOCAL_HOUSEHOLD;
  }

  async listHouseholds(): Promise<Household[]> {
    const db = await this.dbPromise;
    return db.getAll("households");
  }

  async getHousehold(householdId: string): Promise<Household | null> {
    const db = await this.dbPromise;
    return (await db.get("households", householdId)) ?? null;
  }
}
