-- Popote Supabase Schema & Row Level Security
-- Offline-first single household mode (anon scoped to default household) + multi-household Auth ready.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  excluded_utensils text[] not null default '{}',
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
  initial_qty numeric,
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

-- User profiles (First/Last name, avatar, personal tastes)
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  avatar_url text not null default '',
  diet_habits text[] not null default '{}',
  excluded_ingredients text[] not null default '{}',
  updated_at timestamptz not null default now(),
  constraint user_profiles_diet_habits_valid check (
    diet_habits <@ array[
      'vegetarian',
      'vegan',
      'porkless',
      'glutenFree',
      'dairyFree',
      'pescatarian'
    ]::text[]
  )
);

alter table public.user_profiles enable row level security;

create policy "Users read their own profile"
  on public.user_profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own profile"
  on public.user_profiles for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update their own profile"
  on public.user_profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- List household members with profile names and email (explicit membership check)
create or replace function public.list_household_members_with_profile(target_household_id uuid)
returns table (
  household_id uuid,
  user_id uuid,
  role text,
  joined_at timestamptz,
  email text,
  first_name text,
  last_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1
    from public.household_members hm_check
    where hm_check.household_id = target_household_id
      and hm_check.user_id = (select auth.uid())
  ) then
    raise exception 'Permission denied';
  end if;

  return query
  select
    hm.household_id,
    hm.user_id,
    hm.role,
    hm.joined_at,
    coalesce(u.email::text, ''),
    coalesce(p.first_name, ''),
    coalesce(p.last_name, '')
  from public.household_members hm
  join auth.users u on u.id = hm.user_id
  left join public.user_profiles p on p.user_id = hm.user_id
  where hm.household_id = target_household_id
  order by hm.joined_at asc;
end;
$$;

revoke execute on function public.list_household_members_with_profile(uuid) from public, anon;
grant execute on function public.list_household_members_with_profile(uuid) to authenticated;

-- Community roadmap reactions & feedback (Option 2: shared across authenticated users)
create table if not exists public.roadmap_reactions (
  item_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('fire', 'heart', 'thumbs_up')),
  created_at timestamptz not null default now(),
  primary key (item_id, user_id, emoji)
);

create index if not exists idx_roadmap_reactions_user_id
  on public.roadmap_reactions(user_id);

alter table public.roadmap_reactions enable row level security;

grant select, insert, delete on public.roadmap_reactions to authenticated;

create policy "Authenticated users read roadmap reactions"
  on public.roadmap_reactions for select
  to authenticated
  using (true);

create policy "Users insert their own roadmap reactions"
  on public.roadmap_reactions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own roadmap reactions"
  on public.roadmap_reactions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.app_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null default '',
  kind text not null check (kind in ('idea', 'bug')),
  message text not null check (char_length(trim(message)) between 3 and 500),
  status text not null default 'open' check (status in ('open', 'planned', 'done')),
  created_at timestamptz not null default now()
);

create index if not exists idx_app_feedback_user_id
  on public.app_feedback(user_id);
create index if not exists idx_app_feedback_created_at
  on public.app_feedback(created_at desc);

alter table public.app_feedback enable row level security;

grant select, insert, delete on public.app_feedback to authenticated;

create policy "Authenticated users read app feedback"
  on public.app_feedback for select
  to authenticated
  using (true);

create policy "Users insert their own app feedback"
  on public.app_feedback for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own app feedback"
  on public.app_feedback for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Additive profile avatar, personal tastes & household equipment (E3-S5 / E4-S1)
alter table public.user_profiles
  add column if not exists avatar_url text not null default '',
  add column if not exists diet_habits text[] not null default '{}',
  add column if not exists excluded_ingredients text[] not null default '{}';

alter table public.user_profiles
  drop constraint if exists user_profiles_diet_habits_valid;

alter table public.user_profiles
  add constraint user_profiles_diet_habits_valid
  check (
    diet_habits <@ array[
      'vegetarian',
      'vegan',
      'porkless',
      'glutenFree',
      'dairyFree',
      'pescatarian'
    ]::text[]
  );

alter table public.households
  add column if not exists excluded_utensils text[] not null default '{}';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'popote-avatars',
  'popote-avatars',
  true,
  524288,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do nothing;

create policy "Authenticated users read avatars"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'popote-avatars');

create policy "Users upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'popote-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users update their own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'popote-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'popote-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users delete their own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'popote-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create or replace function public.update_household_equipment(
  target_household_id uuid,
  next_excluded_utensils text[]
)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned text[];
begin
  if (select auth.uid()) is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1
    from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = (select auth.uid())
  ) then
    raise exception 'Permission denied';
  end if;

  select coalesce(
    array_agg(distinct trim(item) order by trim(item)),
    '{}'::text[]
  )
  into cleaned
  from unnest(coalesce(next_excluded_utensils, '{}'::text[])) as item
  where char_length(trim(item)) between 1 and 80;

  update public.households
  set excluded_utensils = cleaned
  where id = target_household_id;

  return cleaned;
end;
$$;

revoke execute on function public.update_household_equipment(uuid, text[]) from public, anon;
grant execute on function public.update_household_equipment(uuid, text[]) to authenticated;

create or replace function public.list_household_members_details(target_household_id uuid)
returns table (
  household_id uuid,
  user_id uuid,
  role text,
  joined_at timestamptz,
  email text,
  first_name text,
  last_name text,
  avatar_url text,
  diet_habits text[],
  excluded_ingredients text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1
    from public.household_members hm_check
    where hm_check.household_id = target_household_id
      and hm_check.user_id = (select auth.uid())
  ) then
    raise exception 'Permission denied';
  end if;

  return query
  select
    hm.household_id,
    hm.user_id,
    hm.role,
    hm.joined_at,
    coalesce(u.email::text, ''),
    coalesce(p.first_name, ''),
    coalesce(p.last_name, ''),
    coalesce(p.avatar_url, ''),
    coalesce(p.diet_habits, '{}'::text[]),
    coalesce(p.excluded_ingredients, '{}'::text[])
  from public.household_members hm
  join auth.users u on u.id = hm.user_id
  left join public.user_profiles p on p.user_id = hm.user_id
  where hm.household_id = target_household_id
  order by hm.joined_at asc;
end;
$$;

revoke execute on function public.list_household_members_details(uuid) from public, anon;
grant execute on function public.list_household_members_details(uuid) to authenticated;

-- App-level private invitation links (E3-S6)
create table if not exists public.app_invites (
  code text primary key,
  created_by uuid not null references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete cascade,
  label text not null default '' check (char_length(label) <= 60),
  expires_at timestamptz default (now() + interval '24 hours'),
  max_uses integer default 1 check (max_uses is null or max_uses > 0),
  uses_count integer not null default 0 check (uses_count >= 0),
  redeemed_emails text[] not null default '{}',
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_app_invites_created_by on public.app_invites(created_by);
create index if not exists idx_app_invites_household_id on public.app_invites(household_id);

alter table public.app_invites enable row level security;

create policy "Users read their own app invites"
  on public.app_invites for select
  to authenticated
  using ((select auth.uid()) = created_by);

-- Generic append-only user activity events for personalization & analytics (E5-S1)
create table if not exists public.user_activity_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete set null,
  event_type text not null check (event_type in ('recipe_viewed', 'theme_opened', 'recipe_favorited', 'recipe_cooked')),
  target_id text not null check (char_length(target_id) between 1 and 120),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_activity_events_user_created
  on public.user_activity_events(user_id, created_at desc);
create index if not exists idx_user_activity_events_household_id
  on public.user_activity_events(household_id);
create index if not exists idx_user_activity_events_type_created
  on public.user_activity_events(event_type, created_at desc);

alter table public.user_activity_events enable row level security;

create policy "Users read their own activity events"
  on public.user_activity_events for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users insert their own activity events"
  on public.user_activity_events for insert
  to authenticated
  with check ((select auth.uid()) = user_id);
