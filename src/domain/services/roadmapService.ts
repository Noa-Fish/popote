import type { RoadmapEmoji, RoadmapReaction } from "../models/whatsNew";

export interface RoadmapEmojiMeta {
  key: RoadmapEmoji;
  symbol: string;
  label: string;
}

export interface ReactionSummary extends RoadmapEmojiMeta {
  count: number;
  reactedByMe: boolean;
}

export const ROADMAP_EMOJIS: readonly RoadmapEmojiMeta[] = [
  { key: "fire", symbol: "🔥", label: "J'ai hâte" },
  { key: "heart", symbol: "❤️", label: "J'adore" },
  { key: "thumbs_up", symbol: "👍", label: "Pour" },
] as const;

export const FEEDBACK_MIN_LENGTH = 3;
export const FEEDBACK_MAX_LENGTH = 500;

export function feedbackReactionItemId(feedbackId: string): string {
  return `feedback:${feedbackId}`;
}

export function summarizeReactions(
  reactions: RoadmapReaction[],
  itemId: string,
  currentUserId: string | null
): ReactionSummary[] {
  const counts = new Map<RoadmapEmoji, number>();
  const mine = new Set<RoadmapEmoji>();

  for (const r of reactions) {
    if (r.itemId !== itemId) continue;
    counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1);
    if (currentUserId && r.userId === currentUserId) {
      mine.add(r.emoji);
    }
  }

  return ROADMAP_EMOJIS.map((meta) => ({
    ...meta,
    count: counts.get(meta.key) ?? 0,
    reactedByMe: mine.has(meta.key),
  }));
}

export function toggleReactionOptimistic(
  reactions: RoadmapReaction[],
  itemId: string,
  emoji: RoadmapEmoji,
  userId: string
): { next: RoadmapReaction[]; added: boolean } {
  const exists = reactions.some(
    (r) => r.itemId === itemId && r.emoji === emoji && r.userId === userId
  );

  if (exists) {
    return {
      added: false,
      next: reactions.filter(
        (r) => !(r.itemId === itemId && r.emoji === emoji && r.userId === userId)
      ),
    };
  }

  return {
    added: true,
    next: [...reactions, { itemId, userId, emoji }],
  };
}

export function validateFeedbackMessage(
  raw: string
): { ok: true; value: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed.length < FEEDBACK_MIN_LENGTH) {
    return {
      ok: false,
      error: `Écrivez au moins ${FEEDBACK_MIN_LENGTH} caractères.`,
    };
  }
  if (trimmed.length > FEEDBACK_MAX_LENGTH) {
    return {
      ok: false,
      error: `Maximum ${FEEDBACK_MAX_LENGTH} caractères.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function formatFeedbackDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
