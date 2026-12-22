export interface ReleaseNote {
  id: string;
  date: string;
  title: string;
  badge?: string;
  items: string[];
}

export interface UpcomingItem {
  id: string;
  title: string;
  description: string;
}
