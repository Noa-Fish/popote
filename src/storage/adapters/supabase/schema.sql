-- Popote Supabase Schema & Row Level Security
-- Offline-first single household mode (anon scoped to default household) + multi-household Auth ready.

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

create table if not exists public.household_stock (
  household_id uuid not null references public.households(id) on delete cascade,
  uid text not null,
  ingredient_id text not null default '',
  name text not null,
  qty numeric not null,
  unit text not null default 'pièce',
  zone text not null check (zone in ('frigo', 'placard', 'congelateur')),
  expires_at text not null default '',
  image_url text not null default '',
  added_at text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, uid)
);

-- Seed default single-household for v1 no-auth mode
insert into public.households (id, slug, name, created_at)
values (
  '00000000-0000-4000-8000-000000000001'::uuid,
  'ma-popote',
  'Ma Popote',
  '2026-01-01T00:00:00.000Z'::timestamptz
)
on conflict (id) do nothing;

-- Enable RLS on all exposed tables
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_recipes enable row level security;
alter table public.household_ingredients enable row level security;
alter table public.recipe_favorites enable row level security;
alter table public.recipe_notes enable row level security;
alter table public.household_stock enable row level security;

create or replace function public.is_household_member(target_household_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = (select auth.uid())
  );
$$;

create index if not exists idx_household_members_user_id on public.household_members(user_id);
create index if not exists idx_recipe_favorites_created_by on public.recipe_favorites(created_by);

-- Authenticated multi-household policies (ready for v2 Auth)
create policy "Members read their households"
  on public.households for select
  to authenticated
  using (public.is_household_member(id));

create policy "Users read their own memberships"
  on public.household_members for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Members manage household recipes"
  on public.household_recipes for all
  to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members manage household ingredients"
  on public.household_ingredients for all
  to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members manage household favorites"
  on public.recipe_favorites for all
  to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members manage household notes"
  on public.recipe_notes for all
  to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

create policy "Members manage household stock"
  on public.household_stock for all
  to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

-- Default single-household policies for v1 (no Auth yet)
create policy "Anon read default household"
  on public.households for select
  to anon
  using (id = '00000000-0000-4000-8000-000000000001'::uuid);

create policy "Anon manage default household recipes"
  on public.household_recipes for all
  to anon
  using (household_id = '00000000-0000-4000-8000-000000000001'::uuid)
  with check (household_id = '00000000-0000-4000-8000-000000000001'::uuid);

create policy "Anon manage default household ingredients"
  on public.household_ingredients for all
  to anon
  using (household_id = '00000000-0000-4000-8000-000000000001'::uuid)
  with check (household_id = '00000000-0000-4000-8000-000000000001'::uuid);

create policy "Anon manage default household favorites"
  on public.recipe_favorites for all
  to anon
  using (household_id = '00000000-0000-4000-8000-000000000001'::uuid)
  with check (household_id = '00000000-0000-4000-8000-000000000001'::uuid);

create policy "Anon manage default household notes"
  on public.recipe_notes for all
  to anon
  using (household_id = '00000000-0000-4000-8000-000000000001'::uuid)
  with check (household_id = '00000000-0000-4000-8000-000000000001'::uuid);

create policy "Anon manage default household stock"
  on public.household_stock for all
  to anon
  using (household_id = '00000000-0000-4000-8000-000000000001'::uuid)
  with check (household_id = '00000000-0000-4000-8000-000000000001'::uuid);
