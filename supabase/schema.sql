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
alter table chennai.profiles add column if not exists home_chosen_at timestamptz;

-- One virtual home per account: once a home is chosen it cannot be swapped.
create or replace function chennai.lock_home_choice()
returns trigger
language plpgsql
as $$
begin
  if old.home_chosen_at is not null and new.home_id is distinct from old.home_id then
    raise exception 'one home per account' using errcode = 'P0001';
  end if;
  if new.home_id is distinct from old.home_id and old.home_chosen_at is null then
    new.home_chosen_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_lock_home on chennai.profiles;
create trigger profiles_lock_home
  before update on chennai.profiles
  for each row execute function chennai.lock_home_choice();

-- Explicit "choose my one home" call. This also locks the choice when the
-- visitor picks the default Marina home (where home_id does not change).
create or replace function chennai.choose_home(p_home text)
returns text
language plpgsql
security definer
set search_path = chennai, public
as $$
declare
  current_home text;
  locked_at timestamptz;
begin
  select home_id, home_chosen_at into current_home, locked_at
  from chennai.profiles where id = auth.uid()
  for update;

  if current_home is null then
    return null;
  end if;

  if locked_at is not null and current_home is distinct from p_home then
    raise exception 'one home per account' using errcode = 'P0001';
  end if;

  update chennai.profiles
  set home_id = p_home,
      home_chosen_at = coalesce(home_chosen_at, now())
  where id = auth.uid();

  return p_home;
end;
$$;

revoke all on function chennai.choose_home(text) from public;
grant execute on function chennai.choose_home(text) to authenticated;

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
-- 1b) chennai.checkins
--    One row per user per day. This is the durable "days logged" history,
--    so streaks survive a new device or a cleared browser.
-- ---------------------------------------------------------------------------
create table if not exists chennai.checkins (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

create index if not exists checkins_user_day_idx on chennai.checkins (user_id, day desc);

alter table chennai.checkins enable row level security;

drop policy if exists "checkins_select_own" on chennai.checkins;
create policy "checkins_select_own" on chennai.checkins
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "checkins_insert_own" on chennai.checkins;
create policy "checkins_insert_own" on chennai.checkins
  for insert to authenticated with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 2) chennai.pins
-- ---------------------------------------------------------------------------
create table if not exists chennai.pins (
  id         text primary key,
  author_id  uuid references auth.users(id) on delete set null,
  template   text not null default 'chilling',
  name       text check (char_length(name) between 0 and 24),
  note       text check (char_length(note) between 0 and 400),
  avatar_url text,
  x          double precision not null,
  z          double precision not null,
  zone       text,
  created_at timestamptz not null default now()
);

alter table chennai.pins add column if not exists avatar_url text;
alter table chennai.pins add column if not exists hidden boolean not null default false;
alter table chennai.pins add column if not exists expires_at timestamptz;

alter table chennai.pins add column if not exists author_id uuid references auth.users(id) on delete set null;
alter table chennai.pins add column if not exists template text default 'chilling';
alter table chennai.pins add column if not exists name text;
alter table chennai.pins add column if not exists note text;
alter table chennai.pins add column if not exists x double precision;
alter table chennai.pins add column if not exists z double precision;
alter table chennai.pins add column if not exists zone text;
alter table chennai.pins add column if not exists created_at timestamptz default now();

alter table chennai.pins drop constraint if exists pins_note_check;
alter table chennai.pins add constraint pins_note_check check (char_length(note) <= 400);

create index if not exists pins_created_at_idx on chennai.pins (created_at desc);
create index if not exists pins_author_idx on chennai.pins (author_id);

-- One active pin per person - either a normal pin or a secret drop.
drop index if exists chennai.pins_author_kind_unique;
drop index if exists chennai.pins_author_unique;
create unique index if not exists pins_one_per_author
  on chennai.pins (author_id)
  where author_id is not null;

alter table chennai.pins enable row level security;

drop policy if exists "pins_select_authenticated" on chennai.pins;
create policy "pins_select_authenticated" on chennai.pins
  for select to authenticated using ((not hidden or author_id = auth.uid()) and (expires_at is null or expires_at > now()));

-- Visitors can browse pins without an account. Anonymous (session) pins are
-- never inserted, so this only exposes pins people chose to share.
drop policy if exists "pins_select_anon" on chennai.pins;
create policy "pins_select_anon" on chennai.pins
  for select to anon using (not hidden and (expires_at is null or expires_at > now()));

drop policy if exists "pins_insert_own" on chennai.pins;
create policy "pins_insert_own" on chennai.pins
  for insert to authenticated with check (
    auth.uid() = author_id
    and (
      (template is distinct from 'secret' and expires_at is null)
      or (
        template = 'secret'
        and expires_at > now()
        and expires_at <= now() + interval '2 days'
      )
    )
  );

drop policy if exists "pins_update_own" on chennai.pins;
create policy "pins_update_own" on chennai.pins
  for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "pins_delete_own" on chennai.pins;
create policy "pins_delete_own" on chennai.pins
  for delete to authenticated using (auth.uid() = author_id);

-- ---------------------------------------------------------------------------
-- 3) chennai.billboard_reservations
--    Stores billboard enquiries/reservations with plan dates. The current
--    checkout is an email-first preview; payments can be wired in later.
-- ---------------------------------------------------------------------------
create table if not exists chennai.billboard_reservations (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete set null,
  slot_id       text,
  tier          text not null,
  zone_id       text,
  brand_name    text not null check (char_length(brand_name) between 1 and 40),
  tagline       text check (char_length(tagline) <= 120),
  website       text,
  email         text not null check (char_length(email) between 5 and 200),
  phone         text,
  color         text,
  amount_inr    integer,
  gst_inr       integer,
  total_inr     integer,
  term_months   int not null default 3 check (term_months between 1 and 36),
  starts_at     timestamptz not null default now(),
  ends_at       timestamptz not null,
  status        text not null default 'pending_email'
                  check (status in ('pending_email','contacted','paid','active','expired','cancelled')),
  source        text not null default 'web',
  notes         text,
  created_at    timestamptz not null default now()
);

alter table chennai.billboard_reservations add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table chennai.billboard_reservations add column if not exists slot_id text;
alter table chennai.billboard_reservations add column if not exists zone_id text;
alter table chennai.billboard_reservations add column if not exists tagline text;
alter table chennai.billboard_reservations add column if not exists website text;
alter table chennai.billboard_reservations add column if not exists phone text;
alter table chennai.billboard_reservations add column if not exists color text;
alter table chennai.billboard_reservations add column if not exists amount_inr integer;
alter table chennai.billboard_reservations add column if not exists gst_inr integer;
alter table chennai.billboard_reservations add column if not exists total_inr integer;
alter table chennai.billboard_reservations add column if not exists term_months int default 3;
alter table chennai.billboard_reservations add column if not exists starts_at timestamptz default now();
alter table chennai.billboard_reservations add column if not exists ends_at timestamptz;
alter table chennai.billboard_reservations add column if not exists status text default 'pending_email';
alter table chennai.billboard_reservations add column if not exists source text default 'web';
alter table chennai.billboard_reservations add column if not exists notes text;
alter table chennai.billboard_reservations add column if not exists created_at timestamptz default now();
alter table chennai.billboard_reservations add column if not exists is_founding boolean not null default false;

-- Hard cap: only the first five confirmed requests can be founding partners.
-- Later requests are still accepted, but stored as ordinary sponsor requests.
create or replace function chennai.cap_founding_partners()
returns trigger
language plpgsql
as $$
begin
  if new.is_founding then
    perform pg_advisory_xact_lock(72026);
    if (
      select count(*)
      from chennai.billboard_reservations
      where is_founding
        and status not in ('cancelled', 'expired')
    ) >= 5 then
      new.is_founding := false;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists reservations_cap_founding on chennai.billboard_reservations;
create trigger reservations_cap_founding
  before insert on chennai.billboard_reservations
  for each row execute function chennai.cap_founding_partners();

create index if not exists billboard_reservations_email_idx on chennai.billboard_reservations (email);
create index if not exists billboard_reservations_slot_idx on chennai.billboard_reservations (slot_id);
create index if not exists billboard_reservations_status_idx on chennai.billboard_reservations (status, created_at desc);
create index if not exists billboard_reservations_ends_idx on chennai.billboard_reservations (ends_at);

alter table chennai.billboard_reservations enable row level security;

-- Requests arrive by email; the browser never writes rows. Owners still read
-- their own requests, and the service role (admin) records confirmed requests.
drop policy if exists "billboard_reservations_insert_request" on chennai.billboard_reservations;
revoke insert on chennai.billboard_reservations from anon, authenticated;

drop policy if exists "billboard_reservations_select_own" on chennai.billboard_reservations;
create policy "billboard_reservations_select_own" on chennai.billboard_reservations
  for select to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 4) chennai.virtual_shops
--    50 small shop spaces: first 5 free, others ₹500/month.
-- ---------------------------------------------------------------------------
create table if not exists chennai.virtual_shops (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references auth.users(id) on delete set null,
  shop_no       int not null check (shop_no between 1 and 50),
  name          text not null check (char_length(name) between 1 and 40),
  tagline       text check (char_length(tagline) <= 120),
  website       text,
  email         text not null check (char_length(email) between 5 and 200),
  price_monthly int not null default 500 check (price_monthly >= 0),
  term_months   int not null default 1 check (term_months between 1 and 12),
  starts_at     timestamptz not null default now(),
  ends_at       timestamptz not null,
  status        text not null default 'pending_email'
                  check (status in ('pending_email','contacted','paid','active','expired','cancelled')),
  created_at    timestamptz not null default now()
);

create index if not exists virtual_shops_no_idx on chennai.virtual_shops (shop_no);
create index if not exists virtual_shops_email_idx on chennai.virtual_shops (email);
create index if not exists virtual_shops_ends_idx on chennai.virtual_shops (ends_at);

alter table chennai.virtual_shops enable row level security;

drop policy if exists "virtual_shops_insert_request" on chennai.virtual_shops;
revoke insert on chennai.virtual_shops from anon, authenticated;

drop policy if exists "virtual_shops_select_own" on chennai.virtual_shops;
create policy "virtual_shops_select_own" on chennai.virtual_shops
  for select to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 5) Trigger — auto-create a profile on signup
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
revoke all on function chennai.prune_expired_pins() from public;
grant execute on function chennai.prune_expired_pins() to service_role;

-- Optional scheduled prune (enable pg_cron first):
--   select cron.schedule('chennai-prune-pins', '0 * * * *', $$select chennai.prune_expired_pins();$$);

-- ---------------------------------------------------------------------------
-- 6) Grants
-- ---------------------------------------------------------------------------
grant usage on schema chennai to anon, authenticated, service_role;
grant select, insert, update, delete on chennai.profiles to authenticated;
grant select, insert on chennai.checkins to authenticated;
grant select, insert, update, delete on chennai.pins to authenticated;

-- ---------------------------------------------------------------------------
-- Hidden-message drops
-- The pin row marks the gold key spot. This table stores the encrypted message.
-- The code is never stored: the browser derives the AES key from the code with
-- PBKDF2, so the message can only be decrypted by someone with the code.
-- ---------------------------------------------------------------------------
create table if not exists chennai.hunt_drops (
  pin_id      text primary key references chennai.pins(id) on delete cascade,
  author_id   uuid references auth.users(id) on delete set null,
  ciphertext  text not null,
  iv          text not null,
  salt        text not null,
  kdf         text not null default 'PBKDF2-SHA256',
  iterations  integer not null default 210000,
  hint        text check (char_length(hint) between 0 and 120),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '2 days')
);

alter table chennai.hunt_drops add column if not exists expires_at timestamptz not null default (now() + interval '2 days');

-- Older drafts of this table carried a separate key position. The gold key pin
-- now marks the drop itself, so those columns are no longer needed.
alter table chennai.hunt_drops drop column if exists key_x;
alter table chennai.hunt_drops drop column if exists key_z;

alter table chennai.hunt_drops enable row level security;

drop policy if exists "hunt_drops_select" on chennai.hunt_drops;
create policy "hunt_drops_select" on chennai.hunt_drops
  for select to anon, authenticated using (
    expires_at > now()
    and exists (
      select 1 from chennai.pins p
      where p.id = pin_id
        and (p.expires_at is null or p.expires_at > now())
    )
  );

drop policy if exists "hunt_drops_insert_own" on chennai.hunt_drops;
create policy "hunt_drops_insert_own" on chennai.hunt_drops
  for insert to authenticated with check (
    auth.uid() = author_id
    and exists (
      select 1 from chennai.pins p
      where p.id = pin_id and p.author_id = auth.uid()
    )
    and expires_at > now()
    and expires_at <= now() + interval '2 days'
    and kdf = 'PBKDF2-SHA256'
    and iterations between 100000 and 1000000
    and char_length(ciphertext) between 1 and 4000
    and char_length(iv) between 1 and 64
    and char_length(salt) between 1 and 64
  );

drop policy if exists "hunt_drops_update_own" on chennai.hunt_drops;
create policy "hunt_drops_update_own" on chennai.hunt_drops
  for update to authenticated
  using (auth.uid() = author_id)
  with check (
    auth.uid() = author_id
    and exists (
      select 1 from chennai.pins p
      where p.id = pin_id and p.author_id = auth.uid()
    )
    and expires_at > now()
    and expires_at <= now() + interval '2 days'
    and kdf = 'PBKDF2-SHA256'
    and iterations between 100000 and 1000000
    and char_length(ciphertext) between 1 and 4000
    and char_length(iv) between 1 and 64
    and char_length(salt) between 1 and 64
  );

drop policy if exists "hunt_drops_delete_own" on chennai.hunt_drops;
create policy "hunt_drops_delete_own" on chennai.hunt_drops
  for delete to authenticated using (auth.uid() = author_id);

grant select on chennai.hunt_drops to anon;
grant select, insert, update, delete on chennai.hunt_drops to authenticated;
grant all on chennai.hunt_drops to service_role;

-- Force the 2-day lifetime on the server, whatever the client sends.
create or replace function chennai.force_drop_expiry() returns trigger
language plpgsql as $$
begin
  new.expires_at := now() + interval '2 days';
  return new;
end;
$$;

drop trigger if exists hunt_drops_force_expiry on chennai.hunt_drops;
create trigger hunt_drops_force_expiry
  before insert or update on chennai.hunt_drops
  for each row execute function chennai.force_drop_expiry();

create or replace function chennai.force_secret_pin_expiry() returns trigger
language plpgsql as $$
begin
  if new.template = 'secret' then
    new.expires_at := now() + interval '2 days';
  end if;
  return new;
end;
$$;

drop trigger if exists pins_force_secret_expiry on chennai.pins;
create trigger pins_force_secret_expiry
  before insert or update on chennai.pins
  for each row execute function chennai.force_secret_pin_expiry();

-- One pin per person, and therefore one secret drop per person.
drop index if exists chennai.pins_author_kind_unique;
drop index if exists chennai.pins_author_unique;
create unique index if not exists pins_one_per_author
  on chennai.pins(author_id) where author_id is not null;
create unique index if not exists hunt_drops_author_unique
  on chennai.hunt_drops(author_id) where author_id is not null;

-- Expired drops are hidden by RLS; this also removes the rows.
create or replace function chennai.prune_expired_drops() returns void
language sql security definer set search_path = chennai as $$
  delete from chennai.pins
   where template = 'secret' and expires_at is not null and expires_at <= now();
  delete from chennai.hunt_drops where expires_at <= now();
$$;
grant execute on function chennai.prune_expired_drops() to service_role;
revoke all on function chennai.prune_expired_drops() from public;

-- Optional: run the cleanup hourly if pg_cron is enabled.
-- select cron.schedule('prune-drops', '0 * * * *', $$select chennai.prune_expired_drops();$$);

grant select on chennai.pins to anon;
grant select on chennai.billboard_reservations to authenticated;
grant all on chennai.billboard_reservations to service_role;
grant select on chennai.virtual_shops to authenticated;
grant all on chennai.virtual_shops to service_role;

-- ---------------------------------------------------------------------------
-- 7) Board metrics (impressions + clicks)
--    One row per board per day keeps the table tiny: ~50 boards × 365 days.
--    Writes are batched by the browser (one call per visit, not per frame) and
--    reads are owner-only through my_board_stats().
-- ---------------------------------------------------------------------------
create table if not exists chennai.board_daily_stats (
  slot_id      text not null,
  day          date not null,
  impressions  bigint not null default 0,
  clicks       bigint not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (slot_id, day)
);

create index if not exists board_daily_stats_day_idx on chennai.board_daily_stats (day desc);

alter table chennai.board_daily_stats enable row level security;
-- No direct grants: anonymous visitors only get the ingest function below,
-- and owners read aggregate rows through my_board_stats().

-- Ingest one batched payload: [{ "slot_id": "...", "impressions": 1, "clicks": 0 }, ...]
create or replace function chennai.record_board_events(p_events jsonb)
returns void
language plpgsql
security definer
set search_path = chennai, public
as $$
declare
  stats_day date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    return;
  end if;

  insert into chennai.board_daily_stats (slot_id, day, impressions, clicks)
  select
    e.slot_id,
    stats_day,
    least(sum(greatest(coalesce(e.impressions, 0), 0)), 5000),
    least(sum(greatest(coalesce(e.clicks, 0), 0)), 1000)
  from jsonb_to_recordset(p_events) as e(slot_id text, impressions int, clicks int)
  where e.slot_id is not null and char_length(e.slot_id) <= 64
  group by e.slot_id
  on conflict (slot_id, day) do update
    set impressions = chennai.board_daily_stats.impressions + excluded.impressions,
        clicks = chennai.board_daily_stats.clicks + excluded.clicks,
        updated_at = now();
end;
$$;

-- Older deployments created chennai.my_board_stats(p_days integer). PostgREST
-- cannot resolve the zero-argument call while both overloads exist, so remove
-- the legacy signature before recreating the current function.
drop function if exists chennai.my_board_stats(integer);

-- Owner-only read. A board belongs to whoever reserved it: matched by user id
-- when signed in, or by the reservation email (Google-verified) otherwise.
-- Returns this calendar year's daily rows (Asia/Kolkata) so the dashboard can
-- show fixed periods: today, this month and this year.
create or replace function chennai.my_board_stats()
returns table (
  slot_id      text,
  brand_name   text,
  zone_id      text,
  day          date,
  impressions  bigint,
  clicks       bigint
)
language sql
security definer
set search_path = chennai, public
as $$
  with mine as (
    select distinct on (r.slot_id)
      r.slot_id, r.brand_name, r.zone_id
    from chennai.billboard_reservations r
    where r.slot_id is not null
      and r.status not in ('cancelled', 'expired')
      and (
        r.user_id = auth.uid()
        or lower(r.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
    order by r.slot_id, r.created_at desc
  )
  select
    m.slot_id,
    m.brand_name,
    m.zone_id,
    s.day,
    s.impressions,
    s.clicks
  from mine m
  left join chennai.board_daily_stats s
    on s.slot_id = m.slot_id
   and s.day >= date_trunc('year', now() at time zone 'Asia/Kolkata')::date
  order by s.day nulls last;
$$;

revoke all on function chennai.record_board_events(jsonb) from public;
grant execute on function chennai.record_board_events(jsonb) to anon, authenticated;

revoke all on function chennai.my_board_stats() from public;
grant execute on function chennai.my_board_stats() to authenticated;

