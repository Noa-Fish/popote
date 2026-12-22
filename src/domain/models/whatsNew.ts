export type WhatsNewTone = "coral" | "espresso" | "success" | "warning";

export interface ReleaseNote {
  id: string;
  date: string;
  icon: string;
  tone: WhatsNewTone;
  title: string;
  badge?: string;
  summary: string;
}

export interface UpcomingItem {
  id: string;
  icon: string;
  tone: WhatsNewTone;
  stage: string;
  title: string;
  description: string;
}

export type RoadmapEmoji = "fire" | "heart" | "thumbs_up";
export type FeedbackKind = "idea" | "bug";
export type FeedbackStatus = "open" | "planned" | "done";

export interface RoadmapReaction {
  itemId: string;
  userId: string;
  emoji: RoadmapEmoji;
}

export interface AppFeedbackItem {
  id: string;
  userId: string;
  authorName: string;
  kind: FeedbackKind;
  message: string;
  status: FeedbackStatus;
  createdAt: string;
}
