import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const APP_INVITE_REGEX = /^INV-[A-Z0-9]{6}$/;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const DEFAULT_MAX_APP_USERS = 30;
const DEFAULT_MAX_ACTIVE_INVITES_PER_USER = 10;
const DEFAULT_EXPIRES_HOURS = 24;
const MAX_CUSTOM_USES = 1000;
const MAX_CUSTOM_HOURS = 87600; // 10 years
const MAX_LABEL_LENGTH = 60;

const INVITE_SELECT =
  "code, created_by, household_id, label, expires_at, max_uses, uses_count, redeemed_emails, revoked, created_at";

interface RawAppInviteRow {
  code: string;
  created_by: string;
  household_id: string | null;
  label: string | null;
  expires_at: string | null;
  max_uses: number | null;
  uses_count: number;
  redeemed_emails: string[] | null;
  revoked: boolean;
  created_at: string;
}

interface CreatorInfo {
  email: string;
  firstName: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function sanitizeLabel(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, MAX_LABEL_LENGTH);
}

function generateAppInviteCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = "";
  for (let i = 0; i < bytes.length; i++) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `INV-${suffix}`;
}

function mapInviteRow(row: RawAppInviteRow, callerId: string, isAdmin: boolean, creator?: CreatorInfo) {
  return {
    code: row.code,
    householdId: row.household_id,
    label: (row.label ?? "").trim(),
    expiresAt: row.expires_at,
    maxUses: row.max_uses,
    usesCount: row.uses_count,
    redeemedEmails: Array.isArray(row.redeemed_emails) ? row.redeemed_emails : [],
    revoked: row.revoked,
    createdAt: row.created_at,
    canRename: isAdmin || row.created_by === callerId,
    ...(creator
      ? {
          createdByEmail: creator.email,
          createdByName: creator.firstName,
        }
      : {}),
  };
}

function parseAdminMaxUses(raw: unknown): { ok: true; value: number | null } | { ok: false } {
  if (raw === null) return { ok: true, value: null };
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= MAX_CUSTOM_USES) {
    return { ok: true, value: raw };
  }
  return { ok: false };
}

function parseAdminExpiresAt(raw: unknown): { ok: true; value: string | null } | { ok: false } {
  if (raw === null) return { ok: true, value: null };
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 1 && raw <= MAX_CUSTOM_HOURS) {
    return { ok: true, value: new Date(Date.now() + Math.round(raw * 3600_000)).toISOString() };
  }
  return { ok: false };
}

async function getAuthenticatedCaller(
  req: Request,
  supabaseUrl: string,
  supabaseAnonKey: string
) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return null;
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse({ error: "server_misconfigured" }, 500);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const action = typeof body.action === "string" ? body.action : "";
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (action === "create") {
    const caller = await getAuthenticatedCaller(req, supabaseUrl, supabaseAnonKey);
    if (!caller) {
      return jsonResponse({ error: "not_authenticated" }, 401);
    }
    const isAdmin =
      (caller.app_metadata as { role?: unknown } | undefined)?.role === "admin";

    let householdId: string | null = null;
    if (typeof body.householdId === "string" && body.householdId.trim()) {
      householdId = body.householdId.trim();
      if (!UUID_REGEX.test(householdId)) {
        return jsonResponse({ error: "invalid_household_id" }, 400);
      }
      const { data: ownership, error: ownerError } = await adminClient
        .from("household_members")
        .select("role")
        .eq("household_id", householdId)
        .eq("user_id", caller.id)
        .maybeSingle();

      if (ownerError || !ownership || ownership.role !== "owner") {
        return jsonResponse({ error: "forbidden_household" }, 403);
      }
    }

    if (!isAdmin) {
      const maxActivePerUser = parsePositiveInt(
        Deno.env.get("MAX_ACTIVE_INVITES_PER_USER"),
        DEFAULT_MAX_ACTIVE_INVITES_PER_USER
      );
      const nowMs = Date.now();
      const { data: activeRows, error: countError } = await adminClient
        .from("app_invites")
        .select("code, uses_count, max_uses, expires_at")
        .eq("created_by", caller.id)
        .eq("revoked", false);

      if (countError) {
        return jsonResponse({ error: "invite_lookup_failed" }, 500);
      }
      const activeCount = (activeRows ?? []).filter(
        (r) =>
          (r.max_uses === null || r.uses_count < r.max_uses) &&
          (r.expires_at === null || new Date(r.expires_at).getTime() > nowMs)
      ).length;
      if (activeCount >= maxActivePerUser) {
        return jsonResponse({ error: "inviter_limit_reached" }, 429);
      }
    }

    let maxUses: number | null = 1;
    let expiresAt: string | null = new Date(
      Date.now() + DEFAULT_EXPIRES_HOURS * 3600_000
    ).toISOString();

    if (isAdmin) {
      if (body.maxUses !== undefined) {
        const parsed = parseAdminMaxUses(body.maxUses);
        if (!parsed.ok) return jsonResponse({ error: "invalid_invite_limits" }, 400);
        maxUses = parsed.value;
      }
      if (body.expiresInHours !== undefined) {
        const parsed = parseAdminExpiresAt(body.expiresInHours);
        if (!parsed.ok) return jsonResponse({ error: "invalid_invite_limits" }, 400);
        expiresAt = parsed.value;
      }
    }

    const label = sanitizeLabel(body.label);
    const code = generateAppInviteCode();
    const { data: inserted, error: insertError } = await adminClient
      .from("app_invites")
      .insert({
        code,
        created_by: caller.id,
        household_id: householdId,
        label,
        expires_at: expiresAt,
        max_uses: maxUses,
      })
      .select(INVITE_SELECT)
      .single();

    if (insertError || !inserted) {
      return jsonResponse({ error: "invite_creation_failed" }, 500);
    }

    const creatorInfo: CreatorInfo | undefined = isAdmin
      ? { email: caller.email ?? "", firstName: "" }
      : undefined;

    return jsonResponse(
      { ...mapInviteRow(inserted as RawAppInviteRow, caller.id, isAdmin, creatorInfo), isAdmin },
      200
    );
  }

  if (action === "rename") {
    const caller = await getAuthenticatedCaller(req, supabaseUrl, supabaseAnonKey);
    if (!caller) {
      return jsonResponse({ error: "not_authenticated" }, 401);
    }
    const isAdmin =
      (caller.app_metadata as { role?: unknown } | undefined)?.role === "admin";

    const rawCode = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!APP_INVITE_REGEX.test(rawCode)) {
      return jsonResponse({ error: "invalid_or_expired_invite" }, 400);
    }
    if (typeof body.label !== "string") {
      return jsonResponse({ error: "invalid_label" }, 400);
    }
    const label = sanitizeLabel(body.label);

    const { data: existing, error: lookupError } = await adminClient
      .from("app_invites")
      .select("code, created_by")
      .eq("code", rawCode)
      .maybeSingle();

    if (lookupError || !existing) {
      return jsonResponse({ error: "invalid_or_expired_invite" }, 404);
    }
    if (!isAdmin && existing.created_by !== caller.id) {
      return jsonResponse({ error: "forbidden_rename" }, 403);
    }

    const { data: updated, error: updateError } = await adminClient
      .from("app_invites")
      .update({ label })
      .eq("code", rawCode)
      .select(INVITE_SELECT)
      .single();

    if (updateError || !updated) {
      return jsonResponse({ error: "invite_update_failed" }, 500);
    }

    return jsonResponse(
      { ...mapInviteRow(updated as RawAppInviteRow, caller.id, isAdmin), isAdmin },
      200
    );
  }

  if (action === "update") {
    const caller = await getAuthenticatedCaller(req, supabaseUrl, supabaseAnonKey);
    if (!caller) {
      return jsonResponse({ error: "not_authenticated" }, 401);
    }
    const isAdmin =
      (caller.app_metadata as { role?: unknown } | undefined)?.role === "admin";
    if (!isAdmin) {
      return jsonResponse({ error: "forbidden_admin" }, 403);
    }

    const rawCode = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!APP_INVITE_REGEX.test(rawCode)) {
      return jsonResponse({ error: "invalid_or_expired_invite" }, 400);
    }

    const patch: Record<string, unknown> = {};
    if (body.maxUses !== undefined) {
      const parsed = parseAdminMaxUses(body.maxUses);
      if (!parsed.ok) return jsonResponse({ error: "invalid_invite_limits" }, 400);
      patch.max_uses = parsed.value;
    }
    if (body.expiresInHours !== undefined) {
      const parsed = parseAdminExpiresAt(body.expiresInHours);
      if (!parsed.ok) return jsonResponse({ error: "invalid_invite_limits" }, 400);
      patch.expires_at = parsed.value;
    }
    if (Object.keys(patch).length === 0) {
      return jsonResponse({ error: "invalid_invite_limits" }, 400);
    }

    const { data: updated, error: updateError } = await adminClient
      .from("app_invites")
      .update(patch)
      .eq("code", rawCode)
      .select(INVITE_SELECT)
      .maybeSingle();

    if (updateError || !updated) {
      return jsonResponse({ error: "invite_update_failed" }, 404);
    }

    return jsonResponse(
      { ...mapInviteRow(updated as RawAppInviteRow, caller.id, true), isAdmin: true },
      200
    );
  }

  if (action === "delete") {
    const caller = await getAuthenticatedCaller(req, supabaseUrl, supabaseAnonKey);
    if (!caller) {
      return jsonResponse({ error: "not_authenticated" }, 401);
    }
    const isAdmin =
      (caller.app_metadata as { role?: unknown } | undefined)?.role === "admin";
    if (!isAdmin) {
      return jsonResponse({ error: "forbidden_admin" }, 403);
    }

    const rawCode = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!APP_INVITE_REGEX.test(rawCode)) {
      return jsonResponse({ error: "invalid_or_expired_invite" }, 400);
    }

    const { error: deleteError } = await adminClient
      .from("app_invites")
      .delete()
      .eq("code", rawCode);

    if (deleteError) {
      return jsonResponse({ error: "invite_delete_failed" }, 500);
    }

    return jsonResponse({ deleted: true, code: rawCode }, 200);
  }

  if (action === "list") {
    const caller = await getAuthenticatedCaller(req, supabaseUrl, supabaseAnonKey);
    if (!caller) {
      return jsonResponse({ error: "not_authenticated" }, 401);
    }
    const isAdmin =
      (caller.app_metadata as { role?: unknown } | undefined)?.role === "admin";

    let query = adminClient
      .from("app_invites")
      .select(INVITE_SELECT)
      .order("created_at", { ascending: false })
      .limit(isAdmin ? 30 : 15);

    if (!isAdmin) {
      query = query.eq("created_by", caller.id);
    }

    if (typeof body.householdId === "string" && body.householdId.trim()) {
      const hhId = body.householdId.trim();
      if (!UUID_REGEX.test(hhId)) {
        return jsonResponse({ error: "invalid_household_id" }, 400);
      }
      query = query.eq("household_id", hhId);
    }

    const { data: rows, error: listErr } = await query;
    if (listErr) {
      return jsonResponse({ error: "invite_lookup_failed" }, 500);
    }

    const typedRows = (rows ?? []) as RawAppInviteRow[];
    const creatorMap = new Map<string, CreatorInfo>();

    if (isAdmin && typedRows.length > 0) {
      const creatorIds = Array.from(new Set(typedRows.map((r) => r.created_by)));
      const [{ data: listed }, { data: profiles }] = await Promise.all([
        adminClient.auth.admin.listUsers({ page: 1, perPage: 100 }),
        adminClient
          .from("user_profiles")
          .select("user_id, first_name")
          .in("user_id", creatorIds),
      ]);

      const firstNameById = new Map<string, string>();
      for (const p of (profiles ?? []) as { user_id: string; first_name: string | null }[]) {
        firstNameById.set(p.user_id, (p.first_name ?? "").trim());
      }
      for (const u of listed?.users ?? []) {
        if (creatorIds.includes(u.id)) {
          creatorMap.set(u.id, {
            email: u.email ?? "",
            firstName: firstNameById.get(u.id) ?? "",
          });
        }
      }
    }

    return jsonResponse(
      {
        isAdmin,
        invites: typedRows.map((row) =>
          mapInviteRow(row, caller.id, isAdmin, creatorMap.get(row.created_by))
        ),
      },
      200
    );
  }

  if (action === "redeem") {
    const rawCode = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!APP_INVITE_REGEX.test(rawCode)) {
      return jsonResponse({ error: "invalid_or_expired_invite" }, 400);
    }
    if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
      return jsonResponse({ error: "invalid_email" }, 400);
    }

    const { data: invite, error: inviteError } = await adminClient
      .from("app_invites")
      .select(INVITE_SELECT)
      .eq("code", rawCode)
      .maybeSingle();

    if (
      inviteError ||
      !invite ||
      invite.revoked ||
      (invite.max_uses !== null && invite.uses_count >= invite.max_uses) ||
      (invite.expires_at !== null && new Date(invite.expires_at).getTime() <= Date.now())
    ) {
      return jsonResponse({ error: "invalid_or_expired_invite" }, 400);
    }

    const maxAppUsers = parsePositiveInt(Deno.env.get("MAX_APP_USERS"), DEFAULT_MAX_APP_USERS);
    // shortcut: single-page listUsers(perPage: 100) covers private instances (< 100 accounts); paginate if MAX_APP_USERS > 100.
    const { data: listed, error: listError } = await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 100,
    });
    if (listError) {
      return jsonResponse({ error: "user_lookup_failed" }, 500);
    }

    const users = listed.users ?? [];
    const existingUser = users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (!existingUser && users.length >= maxAppUsers) {
      return jsonResponse({ error: "app_user_limit_reached" }, 403);
    }

    const previousEmails = Array.isArray(invite.redeemed_emails)
      ? (invite.redeemed_emails as string[])
      : [];
    const nextEmails = previousEmails.includes(email)
      ? previousEmails
      : [...previousEmails, email];

    // Consume invite atomically before creating account to prevent concurrent double-spend.
    const { data: consumed, error: consumeError } = await adminClient
      .from("app_invites")
      .update({ uses_count: invite.uses_count + 1, redeemed_emails: nextEmails })
      .eq("code", rawCode)
      .eq("revoked", false)
      .eq("uses_count", invite.uses_count)
      .select("code")
      .maybeSingle();

    if (consumeError || !consumed) {
      return jsonResponse({ error: "invalid_or_expired_invite" }, 400);
    }

    let targetUserId: string;
    let status: "created" | "already_exists";

    if (existingUser) {
      targetUserId = existingUser.id;
      status = "already_exists";
    } else {
      // Confirmed account without magic link: iOS PWA users sign in via 6-digit OTP.
      const { data: created, error: createError } = await adminClient.auth.admin.createUser({
        email,
        email_confirm: true,
        app_metadata: { invited_by: invite.created_by },
      });

      if (createError || !created.user) {
        return jsonResponse({ error: "user_creation_failed" }, 500);
      }
      targetUserId = created.user.id;
      status = "created";

      // Best-effort admin email notification via existing Resend secrets (never blocks signup).
      const resendApiKey = Deno.env.get("RESEND_API_KEY") ?? "";
      const notifyEmail = Deno.env.get("FEEDBACK_NOTIFY_EMAIL") ?? "";
      const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "Popote <onboarding@resend.dev>";
      if (resendApiKey && notifyEmail) {
        const inviter = users.find((u) => u.id === invite.created_by);
        const inviterLabel = inviter?.email || invite.created_by;
        const inviteLabel = (invite.label ?? "").trim();
        const safeEmail = escapeHtml(email);
        const safeCode = escapeHtml(invite.code);
        const safeInviter = escapeHtml(inviterLabel);
        const safeLabelLine = inviteLabel
          ? `<p style="margin: 0 0 8px; font-size: 14px; color: #6e655f;">Nom du lien : <strong>${escapeHtml(inviteLabel)}</strong></p>`
          : "";
        const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1f1a17; background: #faf2ea; padding: 24px;">
            <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e9e2da; border-radius: 16px; padding: 20px;">
              <p style="margin: 0 0 6px; font-size: 13px; font-weight: 700; color: #c83e23;">Popote · Nouveau compte</p>
              <h2 style="margin: 0 0 12px; font-size: 18px;">Un nouvel utilisateur a rejoint Popote</h2>
              <p style="margin: 0 0 8px; font-size: 15px;">Email : <strong>${safeEmail}</strong></p>
              <p style="margin: 0 0 8px; font-size: 14px; color: #6e655f;">Lien utilisé : <strong>${safeCode}</strong></p>
              ${safeLabelLine}
              <p style="margin: 0; font-size: 13px; color: #6e655f;">Invité par : ${safeInviter}</p>
            </div>
          </div>
        `;
        try {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: fromEmail,
              to: [notifyEmail],
              subject: `[Popote] 👋 Nouvel inscrit : ${email}`,
              html,
            }),
          });
        } catch {
          // Ignore notification failures so user creation always succeeds
        }
      }
    }

    let householdStatus: "none" | "added" | "already_member" = "none";
    if (invite.household_id) {
      const { data: existingMember, error: memberCheckError } = await adminClient
        .from("household_members")
        .select("role")
        .eq("household_id", invite.household_id)
        .eq("user_id", targetUserId)
        .maybeSingle();

      if (memberCheckError) {
        return jsonResponse({ error: "household_check_failed" }, 500);
      }

      if (existingMember) {
        householdStatus = "already_member";
      } else {
        const { error: insertError } = await adminClient.from("household_members").insert({
          household_id: invite.household_id,
          user_id: targetUserId,
          role: "member",
        });
        if (insertError && insertError.code !== "23505") {
          return jsonResponse({ error: "household_attach_failed" }, 500);
        }
        householdStatus = insertError?.code === "23505" ? "already_member" : "added";
      }
    }

    return jsonResponse({ status, email, householdStatus }, 200);
  }

  return jsonResponse({ error: "invalid_action" }, 400);
});
