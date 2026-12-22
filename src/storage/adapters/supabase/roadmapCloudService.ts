import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AppFeedbackItem,
  FeedbackKind,
  FeedbackStatus,
  RoadmapEmoji,
  RoadmapReaction,
} from "../../../domain/models/whatsNew";
import { translateHouseholdError } from "./householdCloudService";

interface RawReactionRow {
  item_id: string;
  user_id: string;
  emoji: RoadmapEmoji;
}

interface RawFeedbackRow {
  id: string;
  user_id: string;
  author_name: string | null;
  kind: FeedbackKind;
  message: string;
  status: FeedbackStatus;
  created_at: string;
}

function mapFeedbackRow(row: RawFeedbackRow): AppFeedbackItem {
  return {
    id: row.id,
    userId: row.user_id,
    authorName: (row.author_name ?? "").trim(),
    kind: row.kind,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  };
}

export async function listRoadmapReactions(
  client: SupabaseClient
): Promise<RoadmapReaction[]> {
  const { data, error } = await client
    .from("roadmap_reactions")
    .select("item_id, user_id, emoji");
  if (error) throw new Error(translateHouseholdError(error.message));

  return ((data ?? []) as RawReactionRow[]).map((row) => ({
    itemId: row.item_id,
    userId: row.user_id,
    emoji: row.emoji,
  }));
}

export async function addRoadmapReaction(
  client: SupabaseClient,
  userId: string,
  itemId: string,
  emoji: RoadmapEmoji
): Promise<void> {
  const { error } = await client.from("roadmap_reactions").insert({
    item_id: itemId,
    user_id: userId,
    emoji,
  });
  // Ignore duplicate primary-key conflicts from rapid double taps.
  if (error && error.code !== "23505") {
    throw new Error(translateHouseholdError(error.message));
  }
}

export async function removeRoadmapReaction(
  client: SupabaseClient,
  userId: string,
  itemId: string,
  emoji: RoadmapEmoji
): Promise<void> {
  const { error } = await client
    .from("roadmap_reactions")
    .delete()
    .eq("item_id", itemId)
    .eq("user_id", userId)
    .eq("emoji", emoji);
  if (error) throw new Error(translateHouseholdError(error.message));
}

export async function listAppFeedback(
  client: SupabaseClient
): Promise<AppFeedbackItem[]> {
  const { data, error } = await client
    .from("app_feedback")
    .select("id, user_id, author_name, kind, message, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(translateHouseholdError(error.message));

  return ((data ?? []) as RawFeedbackRow[]).map(mapFeedbackRow);
}

export async function createAppFeedback(
  client: SupabaseClient,
  userId: string,
  authorName: string,
  kind: FeedbackKind,
  message: string
): Promise<AppFeedbackItem> {
  const { data, error } = await client
    .from("app_feedback")
    .insert({
      user_id: userId,
      author_name: authorName.trim(),
      kind,
      message: message.trim(),
    })
    .select("id, user_id, author_name, kind, message, status, created_at")
    .single();
  if (error) throw new Error(translateHouseholdError(error.message));

  const created = mapFeedbackRow(data as RawFeedbackRow);
  void client.functions
    .invoke("notify-feedback", { body: { feedbackId: created.id } })
    .catch(() => {});
  return created;
}

export async function deleteAppFeedback(
  client: SupabaseClient,
  feedbackId: string
): Promise<void> {
  const { error } = await client
    .from("app_feedback")
    .delete()
    .eq("id", feedbackId);
  if (error) throw new Error(translateHouseholdError(error.message));
}
