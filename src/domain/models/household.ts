export interface Household {
  id: string;
  slug: string;
  name: string;
  mode: "local" | "cloud";
  createdAt: string;
}

export const DEFAULT_LOCAL_HOUSEHOLD: Household = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "ma-popote",
  name: "Ma Popote",
  mode: "local",
  createdAt: "2026-01-01T00:00:00.000Z",
};
