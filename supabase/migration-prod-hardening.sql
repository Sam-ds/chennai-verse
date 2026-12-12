-- Production hardening for the existing Supabase project.
-- Run once in SQL Editor after reviewing. Safe to re-run.
--
-- Fixes:
-- 1. Normal pins can be inserted again (expires_at is null for normal pins).
-- 2. Secret pins and hunt drops always get a 2-day expiry, including updates.
-- 3. A hunt drop can only be attached to a pin owned by the same user.
-- 4. Drop ciphertext/salt/IV sizes are bounded to stop storage/egress abuse.
-- 5. Drops for hidden/expired pins are no longer readable.
-- 6. Cleanup functions are service-role only.

-- 1) pins insert policy: normal pins (expires_at null) OR secret pins (<= 2 days)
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

-- 2) secret pin + drop expiry on insert AND update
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

-- 3/4) drops: ownership + bounded payload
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

-- 5) only expose drops for visible/live pins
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

-- 6) cleanup functions are not public RPCs
revoke all on function chennai.prune_expired_drops() from public;
grant execute on function chennai.prune_expired_drops() to service_role;

revoke all on function chennai.prune_expired_pins() from public;
grant execute on function chennai.prune_expired_pins() to service_role;
