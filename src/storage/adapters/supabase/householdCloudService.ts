import type { SupabaseClient } from "@supabase/supabase-js";
import {
  generateInviteCode,
  normalizeInviteCode,
  type Household,
  type HouseholdInvite,
  type HouseholdMember,
  type UserProfile,
} from "../../../domain/models/household";
import type { HabitKey } from "../../../domain/models/recipe";

const AVATAR_BUCKET = "popote-avatars";
const USER_PROFILE_COLUMNS =
  "user_id, first_name, avatar_url, diet_habits, excluded_ingredients";

interface RawHouseholdRow {
  id: string;
  slug: string;
  name: string;
  created_at: string;
  excluded_utensils?: string[] | null;
}

interface RawMembershipWithHousehold {
  role: "owner" | "member";
  households: RawHouseholdRow | RawHouseholdRow[] | null;
}

interface RawMemberRow {
  household_id: string;
  user_id: string;
  role: "owner" | "member";
  joined_at: string;
  email?: string | null;
  first_name?: string | null;
  avatar_url?: string | null;
  diet_habits?: string[] | null;
  excluded_ingredients?: string[] | null;
}

interface RawUserProfileRow {
  user_id: string;
  first_name: string | null;
  avatar_url?: string | null;
  diet_habits?: string[] | null;
  excluded_ingredients?: string[] | null;
}

interface RawInviteRow {
  code: string;
  household_id: string;
  expires_at: string | null;
  max_uses: number | null;
  uses_count: number;
  revoked: boolean;
}

export function isExpiredSessionError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("not authenticated") ||
    lower.includes("unauthorized") ||
    lower.includes("jwt") ||
    lower.includes("permission denied for function")
  );
}

export function translateHouseholdError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid or expired invite code")) {
    return "Ce code d'invitation est invalide ou a été révoqué.";
  }
  if (isExpiredSessionError(message)) {
    return "Votre session a expiré. Veuillez vous reconnecter.";
  }
  if (
    lower.includes("permission") ||
    lower.includes("row-level security") ||
    lower.includes("policy")
  ) {
    return "Vous n'avez pas l'autorisation d'effectuer cette action.";
  }
  if (lower.includes("household name") || lower.includes("too short")) {
    return "Le nom du foyer doit contenir au moins 2 caractères.";
  }
  if (lower.includes("network") || lower.includes("failed to fetch")) {
    return "Connexion réseau indisponible. Réessayez dès que possible.";
  }
  return message;
}

async function ensureActiveSession(client: SupabaseClient): Promise<void> {
  const { data } = await client.auth.getSession();
  if (!data.session) {
    await client.auth.signOut({ scope: "local" }).catch(() => {});
    throw new Error("Votre session a expiré. Veuillez vous reconnecter.");
  }
}

export async function listUserHouseholds(
  client: SupabaseClient,
  userId: string
): Promise<Household[]> {
  const { data, error } = await client
    .from("household_members")
    .select("role, households ( id, slug, name, created_at, excluded_utensils )")
    .eq("user_id", userId);
  if (error) throw new Error(translateHouseholdError(error.message));

  const rows = (data ?? []) as unknown as RawMembershipWithHousehold[];
  const result: Household[] = [];
  for (const row of rows) {
    const h = Array.isArray(row.households) ? row.households[0] : row.households;
    if (!h) continue;
    result.push({
      id: h.id,
      slug: h.slug,
      name: h.name,
      mode: "cloud",
      createdAt: h.created_at,
      role: row.role,
      excludedUtensils: h.excluded_utensils ?? [],
    });
  }
  result.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return result;
}

export async function createCloudHousehold(
  client: SupabaseClient,
  name: string
): Promise<Household> {
  await ensureActiveSession(client);
  const { data, error } = await client.rpc("create_household", { household_name: name.trim() });
  if (error) {
    if (isExpiredSessionError(error.message)) {
      void client.auth.signOut({ scope: "local" }).catch(() => {});
    }
    throw new Error(translateHouseholdError(error.message));
  }
  const row = data as RawHouseholdRow;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    mode: "cloud",
    createdAt: row.created_at,
    role: "owner",
    excludedUtensils: row.excluded_utensils ?? [],
  };
}

export async function renameCloudHousehold(
  client: SupabaseClient,
  householdId: string,
  name: string
): Promise<void> {
  const { error } = await client
    .from("households")
    .update({ name: name.trim() })
    .eq("id", householdId);
  if (error) throw new Error(translateHouseholdError(error.message));
}

export async function deleteCloudHousehold(
  client: SupabaseClient,
  householdId: string
): Promise<void> {
  const { error } = await client.from("households").delete().eq("id", householdId);
  if (error) throw new Error(translateHouseholdError(error.message));
}

export async function leaveCloudHousehold(
  client: SupabaseClient,
  householdId: string,
  userId: string
): Promise<void> {
  const { error } = await client
    .from("household_members")
    .delete()
    .eq("household_id", householdId)
    .eq("user_id", userId);
  if (error) throw new Error(translateHouseholdError(error.message));
}

export async function joinCloudHouseholdByCode(
  client: SupabaseClient,
  rawCode: string
): Promise<string> {
  await ensureActiveSession(client);
  const code = normalizeInviteCode(rawCode);
  const { data, error } = await client.rpc("join_household_by_code", { invite_code: code });
  if (error) {
    if (isExpiredSessionError(error.message)) {
      void client.auth.signOut({ scope: "local" }).catch(() => {});
    }
    throw new Error(translateHouseholdError(error.message));
  }
  return String(data);
}

function mapUserProfileRow(userId: string, row: RawUserProfileRow | null): UserProfile {
  return {
    userId: row?.user_id ?? userId,
    firstName: row?.first_name ?? "",
    avatarUrl: row?.avatar_url ?? "",
    dietHabits: (row?.diet_habits ?? []) as HabitKey[],
    excludedIngredients: row?.excluded_ingredients ?? [],
  };
}

function extractAvatarStoragePath(url?: string | null): string | null {
  if (!url) return null;
  const marker = `/object/public/${AVATAR_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const raw = url.slice(idx + marker.length).split(/[?#]/)[0];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function listHouseholdMembers(
  client: SupabaseClient,
  householdId: string
): Promise<HouseholdMember[]> {
  const { data, error } = await client.rpc("list_household_members_details", {
    target_household_id: householdId,
  });
  if (error) throw new Error(translateHouseholdError(error.message));
  return ((data ?? []) as RawMemberRow[]).map((r) => ({
    householdId: r.household_id,
    userId: r.user_id,
    role: r.role,
    joinedAt: r.joined_at,
    email: r.email ?? "",
    firstName: r.first_name ?? "",
    avatarUrl: r.avatar_url ?? "",
    dietHabits: (r.diet_habits ?? []) as HabitKey[],
    excludedIngredients: r.excluded_ingredients ?? [],
  }));
}

export async function getUserProfile(
  client: SupabaseClient,
  userId: string
): Promise<UserProfile> {
  const { data, error } = await client
    .from("user_profiles")
    .select(USER_PROFILE_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(translateHouseholdError(error.message));
  return mapUserProfileRow(userId, (data as RawUserProfileRow | null) ?? null);
}

export async function upsertUserProfile(
  client: SupabaseClient,
  profile: Pick<UserProfile, "userId" | "firstName">
): Promise<UserProfile> {
  const firstName = profile.firstName.trim();
  const { data, error } = await client
    .from("user_profiles")
    .upsert(
      {
        user_id: profile.userId,
        first_name: firstName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select(USER_PROFILE_COLUMNS)
    .single();
  if (error) throw new Error(translateHouseholdError(error.message));
  return mapUserProfileRow(profile.userId, data as RawUserProfileRow);
}

export async function uploadUserAvatar(
  client: SupabaseClient,
  userId: string,
  blob: Blob,
  contentType: string,
  previousUrl?: string
): Promise<string> {
  let oldUrl = previousUrl;
  if (oldUrl === undefined) {
    try {
      const current = await getUserProfile(client, userId);
      oldUrl = current.avatarUrl;
    } catch {
      oldUrl = undefined;
    }
  }

  const ext =
    contentType === "image/webp" ? "webp" : contentType === "image/png" ? "png" : "jpg";
  const path = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await client.storage.from(AVATAR_BUCKET).upload(path, blob, {
    contentType,
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadError) throw new Error(translateHouseholdError(uploadError.message));

  const { data: urlData } = client.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  const publicUrl = urlData.publicUrl;

  const { error: upsertError } = await client
    .from("user_profiles")
    .upsert(
      {
        user_id: userId,
        avatar_url: publicUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
  if (upsertError) {
    void client.storage.from(AVATAR_BUCKET).remove([path]).catch(() => {});
    throw new Error(translateHouseholdError(upsertError.message));
  }

  const oldPath = extractAvatarStoragePath(oldUrl);
  if (oldPath && oldPath !== path && oldPath.startsWith(`${userId}/`)) {
    void client.storage.from(AVATAR_BUCKET).remove([oldPath]).catch(() => {});
  }

  return publicUrl;
}

export async function removeUserAvatar(
  client: SupabaseClient,
  userId: string,
  previousUrl?: string
): Promise<void> {
  let oldUrl = previousUrl;
  if (oldUrl === undefined) {
    try {
      const current = await getUserProfile(client, userId);
      oldUrl = current.avatarUrl;
    } catch {
      oldUrl = undefined;
    }
  }

  const { error } = await client
    .from("user_profiles")
    .upsert(
      {
        user_id: userId,
        avatar_url: "",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
  if (error) throw new Error(translateHouseholdError(error.message));

  const oldPath = extractAvatarStoragePath(oldUrl);
  if (oldPath && oldPath.startsWith(`${userId}/`)) {
    void client.storage.from(AVATAR_BUCKET).remove([oldPath]).catch(() => {});
  }
}

export async function listHouseholdInvites(
  client: SupabaseClient,
  householdId: string
): Promise<HouseholdInvite[]> {
  const { data, error } = await client
    .from("household_invites")
    .select("code, household_id, expires_at, max_uses, uses_count, revoked")
    .eq("household_id", householdId)
    .eq("revoked", false)
    .order("created_at", { ascending: false });
  if (error) throw new Error(translateHouseholdError(error.message));
  return ((data ?? []) as RawInviteRow[]).map((r) => ({
    code: r.code,
    householdId: r.household_id,
    expiresAt: r.expires_at,
    maxUses: r.max_uses,
    usesCount: r.uses_count,
    revoked: r.revoked,
  }));
}

export async function createHouseholdInvite(
  client: SupabaseClient,
  householdId: string,
  userId: string
): Promise<HouseholdInvite> {
  const code = generateInviteCode();
  const { data, error } = await client
    .from("household_invites")
    .insert({
      code,
      household_id: householdId,
      created_by: userId,
      expires_at: null,
      max_uses: null,
    })
    .select("code, household_id, expires_at, max_uses, uses_count, revoked")
    .single();
  if (error) throw new Error(translateHouseholdError(error.message));
  const r = data as RawInviteRow;
  return {
    code: r.code,
    householdId: r.household_id,
    expiresAt: r.expires_at,
    maxUses: r.max_uses,
    usesCount: r.uses_count,
    revoked: r.revoked,
  };
}

export async function revokeHouseholdInvite(
  client: SupabaseClient,
  code: string
): Promise<void> {
  const { error } = await client
    .from("household_invites")
    .update({ revoked: true })
    .eq("code", code);
  if (error) throw new Error(translateHouseholdError(error.message));
}

export async function renewHouseholdInvite(
  client: SupabaseClient,
  householdId: string,
  userId: string,
  previousCode: string
): Promise<HouseholdInvite> {
  await revokeHouseholdInvite(client, previousCode);
  return createHouseholdInvite(client, householdId, userId);
}
