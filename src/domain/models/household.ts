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

export type AppInviteAccountStatus = "created" | "already_exists";
export type AppInviteHouseholdStatus = "none" | "added" | "already_member";

export interface AppInviteLink {
  code: string;
  label?: string;
  expiresAt: string | null;
  maxUses: number | null;
  usesCount: number;
  redeemedEmails: string[];
  householdId: string | null;
  revoked?: boolean;
  createdAt?: string;
  createdByEmail?: string;
  createdByName?: string;
  canRename?: boolean;
  isAdmin?: boolean;
}

export function formatAppInviteLimits(
  invite: Pick<AppInviteLink, "maxUses" | "usesCount" | "expiresAt">,
  nowMs = Date.now()
): string {
  const usesLabel =
    invite.maxUses === null
      ? invite.usesCount > 0
        ? `${invite.usesCount} / ∞`
        : "Illimité"
      : invite.usesCount > 0
        ? `${invite.usesCount}/${invite.maxUses} util.`
        : invite.maxUses === 1
          ? "1 utilisation"
          : `${invite.maxUses} utilisations`;

  let durationLabel = "Sans expiration";
  if (invite.expiresAt) {
    const diffMs = new Date(invite.expiresAt).getTime() - nowMs;
    if (diffMs <= 0) {
      durationLabel = "Expiré";
    } else {
      const hours = diffMs / 3_600_000;
      if (hours < 47.5) {
        const roundedH = Math.max(1, Math.round(hours));
        durationLabel = `${roundedH} h`;
      } else {
        const roundedD = Math.max(1, Math.round(hours / 24));
        durationLabel = `${roundedD} j`;
      }
    }
  }

  return `${usesLabel} · ${durationLabel}`;
}

export interface AppInviteRedeemResult {
  status: AppInviteAccountStatus;
  email: string;
  householdStatus: AppInviteHouseholdStatus;
}

export const POPOTE_APP_URL = "https://popote-eight-pied.vercel.app";

export function normalizeAppInviteCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (/^[A-Z0-9]{6}$/.test(cleaned)) {
    return `INV-${cleaned}`;
  }
  return cleaned;
}

export function isValidAppInviteCode(raw: string): boolean {
  return /^INV-[A-Z0-9]{6}$/.test(normalizeAppInviteCode(raw));
}

export function normalizeInviteEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidInviteEmail(raw: string): boolean {
  const email = normalizeInviteEmail(raw);
  if (!email || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function buildAppInviteUrl(code: string, appUrl?: string): string {
  const base = ((appUrl ?? POPOTE_APP_URL).trim() || POPOTE_APP_URL).replace(/\/+$/, "");
  return `${base}/?invite=${encodeURIComponent(normalizeAppInviteCode(code))}`;
}

export function buildAppInviteShareText(options: {
  code: string;
  householdName?: string | null;
  appUrl?: string;
}): string {
  const code = normalizeAppInviteCode(options.code);
  const url = buildAppInviteUrl(code, options.appUrl);
  const householdName = options.householdName?.trim();
  const intro = householdName
    ? `Je t'invite dans le foyer « ${householdName} » sur Popote !`
    : "Je t'invite à rejoindre Popote !";
  return `${intro}\nOuvre ce lien ou installe l'app : ${url}\nCode d'invitation : ${code} (connexion ensuite avec ton email et un code à 6 chiffres).`;
}
