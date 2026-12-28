import type { HabitKey } from "./recipe";

export interface Household {
  id: string;
  slug: string;
  name: string;
  mode: "local" | "cloud";
  createdAt: string;
  role?: "owner" | "member";
  excludedUtensils?: string[];
}

export interface HouseholdMember {
  householdId: string;
  userId: string;
  role: "owner" | "member";
  joinedAt: string;
  email?: string;
  firstName?: string;
  avatarUrl?: string;
  dietHabits?: HabitKey[];
  excludedIngredients?: string[];
}

export interface UserProfile {
  userId: string;
  firstName: string;
  avatarUrl?: string;
  dietHabits?: HabitKey[];
  excludedIngredients?: string[];
}

export function getProfileInitial(firstName?: string | null): string | null {
  if (!firstName) return null;
  const trimmed = firstName.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\p{L}/u);
  return match ? match[0].toLocaleUpperCase("fr-FR") : null;
}

export function formatMemberDisplayName(
  member: Pick<HouseholdMember, "firstName" | "email">
): string {
  const firstName = member.firstName?.trim();
  if (firstName) return firstName;
  const email = member.email?.trim();
  if (email) return email;
  return "Membre";
}

export interface HouseholdInvite {
  code: string;
  householdId: string;
  expiresAt: string | null;
  maxUses: number | null;
  usesCount: number;
  revoked: boolean;
}

export const DEFAULT_LOCAL_HOUSEHOLD: Household = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "ma-popote",
  name: "Ma Popote",
  mode: "local",
  createdAt: "2026-01-01T00:00:00.000Z",
  role: "owner",
};

/** Shared read-only catalog lives under the initial household ID (no 3,310-row duplication). */
export const SHARED_CATALOG_HOUSEHOLD_ID = DEFAULT_LOCAL_HOUSEHOLD.id;

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateInviteCode(): string {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = "";
  for (let i = 0; i < bytes.length; i++) {
    suffix += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return `POP-${suffix}`;
}

export function normalizeInviteCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (/^[A-Z0-9]{4}$/.test(cleaned)) {
    return `POP-${cleaned}`;
  }
  return cleaned;
}

export function isValidInviteCode(raw: string): boolean {
  return /^POP-[A-Z0-9]{4}$/.test(normalizeInviteCode(raw));
}
