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
