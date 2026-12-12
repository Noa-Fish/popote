-- Reference Supabase Schema & Row Level Security (v2 Multi-Household Target)
-- Mirrors the household-scoped IndexedDB model used in v1.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table if not exists public.household_recipes (
  household_id uuid not null references public.households(id) on delete cascade,
  id text not null,
  slug text not null,
  sort_order integer not null default 0,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.household_ingredients (
  household_id uuid not null references public.households(id) on delete cascade,
  id text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.recipe_favorites (
  household_id uuid not null references public.households(id) on delete cascade,
  recipe_id text not null,
  created_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (household_id, recipe_id)
);

create table if not exists public.recipe_notes (
  household_id uuid not null references public.households(id) on delete cascade,
  recipe_id text not null,
  content text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, recipe_id)
);

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_recipes enable row level security;
alter table public.household_ingredients enable row level security;
alter table public.recipe_favorites enable row level security;
alter table public.recipe_notes enable row level security;

create or replace function public.is_household_member(target_household_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = auth.uid()
  );
$$;

create policy "Members read their households"
  on public.households for select
  using (public.is_household_member(id));

create policy "Members manage household recipes"
  on public.household_recipes for all
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members manage household ingredients"
  on public.household_ingredients for all
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members manage household favorites"
  on public.recipe_favorites for all
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members manage household notes"
  on public.recipe_notes for all
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
