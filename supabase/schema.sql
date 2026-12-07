-- Jelajah Jatim: Supabase PostgreSQL schema
-- Run once in the Supabase SQL Editor. This schema stores user data only;
-- the destination catalog remains in js/data.js (IDs 1 through 179).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  username text,
  avatar text not null default 'leaf',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_length check (full_name is null or char_length(full_name) between 2 and 60),
  constraint profiles_username_format check (username is null or username ~ '^[a-z0-9_]{3,20}$')
);

-- Usernames are compared without regard to letter case.
create unique index profiles_username_lower_uidx
  on public.profiles (lower(username))
  where username is not null;

create table public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  preference text not null,
  created_at timestamptz not null default now(),
  constraint user_preferences_not_blank check (char_length(btrim(preference)) > 0),
  constraint user_preferences_user_preference_key unique (user_id, preference)
);

create table public.user_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  destination_id integer not null,
  rating smallint not null,
  reason text,
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_ratings_destination_range check (destination_id between 1 and 179),
  constraint user_ratings_value_range check (rating between 1 and 5),
  constraint user_ratings_user_destination_key unique (user_id, destination_id)
);

create table public.user_favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  destination_id integer not null,
  created_at timestamptz not null default now(),
  constraint user_favorites_destination_range check (destination_id between 1 and 179),
  constraint user_favorites_user_destination_key primary key (user_id, destination_id)
);

-- Support lookups by user and recent activity. Unique/primary-key constraints
-- above already provide indexes for each user/destination pair.
create index user_preferences_user_id_idx on public.user_preferences (user_id);
create index user_ratings_destination_id_idx on public.user_ratings (destination_id);
create index user_ratings_user_updated_idx on public.user_ratings (user_id, updated_at desc);
create index user_favorites_destination_id_idx on public.user_favorites (destination_id);

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_ratings enable row level security;
alter table public.user_favorites enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
create policy "Users can delete their own profile"
  on public.profiles for delete to authenticated
  using ((select auth.uid()) = id);

create policy "Users can read their own preferences"
  on public.user_preferences for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own preferences"
  on public.user_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own preferences"
  on public.user_preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own preferences"
  on public.user_preferences for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own ratings"
  on public.user_ratings for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own ratings"
  on public.user_ratings for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own ratings"
  on public.user_ratings for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own ratings"
  on public.user_ratings for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own favorites"
  on public.user_favorites for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own favorites"
  on public.user_favorites for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own favorites"
  on public.user_favorites for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own favorites"
  on public.user_favorites for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Create a corresponding profile when Supabase Auth registers a user.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, username)
  values (
    new.id,
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(lower(btrim(new.raw_user_meta_data ->> 'username')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Table privileges allow authenticated requests to reach RLS policies;
-- the policies above still restrict every operation to the owning user.
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;
grant select, insert, update, delete on public.user_ratings to authenticated;
grant select, insert, update, delete on public.user_favorites to authenticated;
