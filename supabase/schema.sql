-- ===========================================================================
-- Chennai Pixel City — Supabase setup (dedicated `chennai` schema)
-- Run in: Supabase Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run. Does NOT touch your existing public tables.
--
-- ONE-TIME DASHBOARD STEP (free tier is fine):
--   Project Settings (gear) → API → Exposed schemas → add `chennai` → Save.
--   Without it PostgREST returns "Invalid schema: chennai".
--
-- Security: RLS is ON for every table. A signed-in user can READ shared pins,
-- but can only INSERT/UPDATE/DELETE rows they own (auth.uid()).
-- ===========================================================================

create extension if not exists "pgcrypto";

create schema if not exists chennai;

-- ---------------------------------------------------------------------------
-- 1) chennai.profiles
-- ---------------------------------------------------------------------------
create table if not exists chennai.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  name          text check (char_length(name) between 0 and 24),
  email         text,
  avatar_url    text,
  home_id       text not null default 'marina'
                  check (home_id in ('marina','anna','tnagar','omr','central','kathipara','mylapore','besant')),
  streak        int  not null default 0 check (streak >= 0),
  best          int  not null default 0 check (best >= 0),
  last_checkin  date,
  unlocked_bike boolean not null default false,
  unlocked_car  boolean not null default false,
  unlocked_flat boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table chennai.profiles add column if not exists name text;
alter table chennai.profiles add column if not exists email text;
alter table chennai.profiles add column if not exists avatar_url text;
alter table chennai.profiles add column if not exists home_id text default 'marina';
alter table chennai.profiles add column if not exists streak int default 0;
alter table chennai.profiles add column if not exists best int default 0;
alter table chennai.profiles add column if not exists last_checkin date;
alter table chennai.profiles add column if not exists unlocked_bike boolean default false;
alter table chennai.profiles add column if not exists unlocked_car boolean default false;
alter table chennai.profiles add column if not exists unlocked_flat boolean default false;
alter table chennai.profiles add column if not exists created_at timestamptz default now();
alter table chennai.profiles add column if not exists updated_at timestamptz default now();

alter table chennai.profiles enable row level security;

drop policy if exists "profiles_select_own" on chennai.profiles;
create policy "profiles_select_own" on chennai.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on chennai.profiles;
create policy "profiles_insert_own" on chennai.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on chennai.profiles;
create policy "profiles_update_own" on chennai.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on chennai.profiles;
create policy "profiles_delete_own" on chennai.profiles
  for delete to authenticated using (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- 2) chennai.pins
-- ---------------------------------------------------------------------------
create table if not exists chennai.pins (
  id         text primary key,
  author_id  uuid references auth.users(id) on delete set null,
  template   text not null default 'chilling',
  name       text check (char_length(name) between 0 and 24),
  note       text check (char_length(note) between 0 and 120),
  avatar_url text,
  x          double precision not null,
  z          double precision not null,
  zone       text,
  created_at timestamptz not null default now()
);

alter table chennai.pins add column if not exists avatar_url text;

alter table chennai.pins add column if not exists author_id uuid references auth.users(id) on delete set null;
alter table chennai.pins add column if not exists template text default 'chilling';
alter table chennai.pins add column if not exists name text;
alter table chennai.pins add column if not exists note text;
alter table chennai.pins add column if not exists x double precision;
alter table chennai.pins add column if not exists z double precision;
alter table chennai.pins add column if not exists zone text;
alter table chennai.pins add column if not exists created_at timestamptz default now();

create index if not exists pins_created_at_idx on chennai.pins (created_at desc);
create index if not exists pins_author_idx on chennai.pins (author_id);

-- One active pin per person (re-pinning replaces the old one).
create unique index if not exists pins_one_per_author
  on chennai.pins (author_id)
  where author_id is not null;

alter table chennai.pins enable row level security;

drop policy if exists "pins_select_authenticated" on chennai.pins;
create policy "pins_select_authenticated" on chennai.pins
  for select to authenticated using (true);

drop policy if exists "pins_insert_own" on chennai.pins;
create policy "pins_insert_own" on chennai.pins
  for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "pins_update_own" on chennai.pins;
create policy "pins_update_own" on chennai.pins
  for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "pins_delete_own" on chennai.pins;
create policy "pins_delete_own" on chennai.pins
  for delete to authenticated using (auth.uid() = author_id);

-- ---------------------------------------------------------------------------
-- 3) Trigger — auto-create a profile on signup
-- ---------------------------------------------------------------------------
create or replace function chennai.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = chennai, public
as $$
begin
  insert into chennai.profiles (id, name, email, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data->>'full_name',
                  new.raw_user_meta_data->>'name',
                  split_part(coalesce(new.email, ''), '@', 1),
                  'Chennai local'), 24),
    new.email,
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function chennai.handle_new_user();

-- Backfill existing users.
insert into chennai.profiles (id, name, email, avatar_url)
select
  u.id,
  left(coalesce(u.raw_user_meta_data->>'full_name',
                u.raw_user_meta_data->>'name',
                split_part(coalesce(u.email, ''), '@', 1),
                'Chennai local'), 24),
  u.email,
  u.raw_user_meta_data->>'avatar_url'
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 4) Trigger — keep updated_at fresh
-- ---------------------------------------------------------------------------
create or replace function chennai.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists profiles_touch_updated_at on chennai.profiles;
create trigger profiles_touch_updated_at
  before update on chennai.profiles
  for each row execute function chennai.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 5) Expire pins after 7 days of inactivity
-- ---------------------------------------------------------------------------
create or replace function chennai.prune_expired_pins()
returns void language sql security definer set search_path = chennai as $$
  delete from chennai.pins where created_at < now() - interval '7 days';
$$;

-- Optional scheduled prune (enable pg_cron first):
--   select cron.schedule('chennai-prune-pins', '0 * * * *', $$select chennai.prune_expired_pins();$$);

-- ---------------------------------------------------------------------------
-- 6) Grants
-- ---------------------------------------------------------------------------
grant usage on schema chennai to anon, authenticated, service_role;
grant select, insert, update, delete on chennai.profiles to authenticated;
grant select, insert, update, delete on chennai.pins to authenticated;
