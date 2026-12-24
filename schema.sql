create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  starts_at timestamptz,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  request_limit integer not null default 3 check (request_limit between 1 and 20),
  approval_mode boolean not null default true,
  is_paused boolean not null default false,
  is_public boolean not null default true,
  pin_required boolean not null default false,
  created_at timestamptz not null default now(),
  owner_id uuid references auth.users(id) on delete set null
);

alter table public.events
  add column if not exists owner_id uuid references auth.users(id) on delete set null;
create index if not exists events_owner_id_idx on public.events (owner_id);

create table if not exists public.dj_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  artist_name text check (char_length(artist_name) <= 60),
  instagram text check (char_length(instagram) <= 120),
  facebook text check (char_length(facebook) <= 120),
  updated_at timestamptz not null default now()
);

create table if not exists public.event_secrets (
  event_id uuid primary key references public.events(id) on delete cascade,
  host_key_hash text not null,
  pin_hash text
);

create table if not exists public.song_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  artist text not null default '' check (char_length(artist) <= 120),
  note text not null default '' check (char_length(note) <= 240),
  requester text not null default 'Invitado' check (char_length(requester) <= 40),
  is_explicit boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'playing', 'played', 'rejected')),
  vote_count integer not null default 0 check (vote_count >= 0),
  normalized_title text generated always as (
    lower(regexp_replace(btrim(title), '\s+', ' ', 'g'))
  ) stored,
  normalized_artist text generated always as (
    lower(regexp_replace(btrim(artist), '\s+', ' ', 'g'))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.song_requests
  add column if not exists is_explicit boolean not null default false;

create table if not exists public.request_private (
  request_id uuid primary key references public.song_requests(id) on delete cascade,
  device_hash text not null
);

create table if not exists public.request_votes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.song_requests(id) on delete cascade,
  voter_hash text not null,
  created_at timestamptz not null default now(),
  unique (request_id, voter_hash)
);

create unique index if not exists song_requests_active_duplicate_idx
  on public.song_requests (event_id, normalized_title, normalized_artist)
  where status in ('pending', 'approved', 'playing');
create index if not exists song_requests_event_queue_idx
  on public.song_requests (event_id, status, vote_count desc, created_at asc);
create index if not exists request_private_device_idx
  on public.request_private (device_hash);
create index if not exists request_votes_request_idx
  on public.request_votes (request_id);
create index if not exists song_requests_event_created_idx
  on public.song_requests (event_id, created_at desc);
create index if not exists song_requests_active_status_idx
  on public.song_requests (event_id, status, vote_count desc, created_at desc)
  where status in ('pending', 'approved', 'playing');
create index if not exists song_requests_history_idx
  on public.song_requests (event_id, created_at desc)
  where status in ('played', 'rejected');

create table if not exists public.rate_limits (
  bucket_key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);

create or replace function public.create_event(
  p_name text,
  p_slug text,
  p_starts_at timestamptz,
  p_request_limit integer,
  p_approval_mode boolean,
  p_pin_required boolean,
  p_pin_hash text,
  p_host_key_hash text,
  p_owner_id uuid
)
returns public.events
language plpgsql
set search_path = public, pg_temp
as $$
declare
  created public.events;
begin
  insert into public.events (
    name, slug, starts_at, request_limit, approval_mode, pin_required, owner_id
  )
  values (
    p_name, p_slug, p_starts_at, p_request_limit, p_approval_mode, p_pin_required, p_owner_id
  )
  returning * into created;

  insert into public.event_secrets (event_id, host_key_hash, pin_hash)
  values (created.id, p_host_key_hash, p_pin_hash);

  return created;
end;
$$;

revoke all on function public.create_event(text, text, timestamptz, integer, boolean, boolean, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.create_event(text, text, timestamptz, integer, boolean, boolean, text, text, uuid)
  to service_role;

create or replace function public.consume_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
set search_path = public, pg_temp
as $$
declare
  current_count integer;
begin
  insert into public.rate_limits as rl (bucket_key, window_start, count)
  values (p_bucket_key, now(), 1)
  on conflict (bucket_key) do update
    set count = case
          when rl.window_start <= now() - make_interval(secs => p_window_seconds) then 1
          else rl.count + 1
        end,
        window_start = case
          when rl.window_start <= now() - make_interval(secs => p_window_seconds) then now()
          else rl.window_start
        end
  returning count into current_count;

  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return current_count <= p_limit;
end;
$$;

create or replace function public.check_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select coalesce(
    (
      select count < p_limit
      from public.rate_limits
      where bucket_key = p_bucket_key
        and window_start > now() - make_interval(secs => p_window_seconds)
    ),
    true
  );
$$;

revoke all on function public.consume_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer)
  to service_role;
revoke all on function public.check_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer)
  to service_role;

create or replace function public.update_event_settings(
  p_event_id uuid,
  p_name text,
  p_starts_at timestamptz,
  p_request_limit integer,
  p_approval_mode boolean,
  p_pin_required boolean,
  p_pin_hash text
)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
declare
  stored_pin_hash text;
begin
  select pin_hash into stored_pin_hash
    from public.event_secrets
    where event_id = p_event_id
    for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'EVENT_SECRET_MISSING';
  end if;
  if p_pin_required and coalesce(p_pin_hash, stored_pin_hash) is null then
    raise exception using errcode = 'P0001', message = 'PIN_REQUIRED';
  end if;

  update public.events
    set name = p_name,
        starts_at = p_starts_at,
        request_limit = p_request_limit,
        approval_mode = p_approval_mode,
        pin_required = p_pin_required
    where id = p_event_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'EVENT_NOT_FOUND';
  end if;

  update public.event_secrets
    set pin_hash = case
      when p_pin_required then coalesce(p_pin_hash, pin_hash)
      else null
    end
    where event_id = p_event_id;
end;
$$;

revoke all on function public.update_event_settings(uuid, text, timestamptz, integer, boolean, boolean, text)
  from public, anon, authenticated;
grant execute on function public.update_event_settings(uuid, text, timestamptz, integer, boolean, boolean, text)
  to service_role;

drop function if exists public.submit_song_request(uuid, text, text, text, text, text, integer, boolean);

create or replace function public.submit_song_request(
  p_event_id uuid,
  p_title text,
  p_artist text,
  p_note text,
  p_requester text,
  p_device_hash text,
  p_request_limit integer,
  p_approval_mode boolean,
  p_is_explicit boolean default false
)
returns public.song_requests
language plpgsql
set search_path = public, pg_temp
as $$
declare
  created_request public.song_requests;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_device_hash, 0));
  if (select count(*) from public.request_private where device_hash = p_device_hash) >= p_request_limit then
    raise exception using errcode = 'P0001', message = 'REQUEST_LIMIT';
  end if;

  insert into public.song_requests (event_id, title, artist, note, requester, is_explicit, status)
  values (
    p_event_id,
    p_title,
    p_artist,
    p_note,
    p_requester,
    coalesce(p_is_explicit, false),
    case when p_approval_mode then 'pending' else 'approved' end
  )
  returning * into created_request;

  insert into public.request_private (request_id, device_hash)
  values (created_request.id, p_device_hash);

  return created_request;
end;
$$;

revoke all on function public.submit_song_request(uuid, text, text, text, text, text, integer, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.submit_song_request(uuid, text, text, text, text, text, integer, boolean, boolean)
  to service_role;

create or replace function public.touch_song_request()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.touch_song_request() from public, anon, authenticated;

drop trigger if exists song_requests_touch_updated_at on public.song_requests;
create trigger song_requests_touch_updated_at
before update on public.song_requests
for each row execute function public.touch_song_request();

create or replace function public.sync_request_vote_count()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Increment/decrement in place so concurrent votes never overwrite each other.
  if tg_op = 'INSERT' then
    update public.song_requests
      set vote_count = vote_count + 1
      where id = new.request_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.song_requests
      set vote_count = greatest(0, vote_count - 1)
      where id = old.request_id;
    return old;
  end if;
  return null;
end;
$$;

revoke all on function public.sync_request_vote_count() from public, anon, authenticated;

drop trigger if exists request_votes_sync_count on public.request_votes;
create trigger request_votes_sync_count
after insert or delete on public.request_votes
for each row execute function public.sync_request_vote_count();

alter table public.events enable row level security;
alter table public.dj_profiles enable row level security;
alter table public.event_secrets enable row level security;
alter table public.song_requests enable row level security;
alter table public.request_private enable row level security;
alter table public.request_votes enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.rate_limits to service_role;

-- RLS helpers: authenticated users have column-level SELECT on public event fields,
-- not on owner_id, so policies check ownership/public visibility through these
-- security definer functions to avoid "permission denied for table events".
create or replace function public.is_event_public(target_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.events
    where id = target_event_id
      and is_public = true
  );
$$;

create or replace function public.is_event_owner(target_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.events
    where id = target_event_id
      and owner_id = auth.uid()
  );
$$;

revoke all on function public.is_event_public(uuid) from public, anon, authenticated;
revoke all on function public.is_event_owner(uuid) from public, anon, authenticated;
grant execute on function public.is_event_public(uuid) to anon, authenticated;
grant execute on function public.is_event_owner(uuid) to authenticated;

drop policy if exists "Public can read public event details" on public.events;
create policy "Public can read public event details"
  on public.events for select to anon, authenticated using (is_public = true);

drop policy if exists "Owners can read their events" on public.events;
create policy "Owners can read their events"
  on public.events for select to authenticated using (public.is_event_owner(id));

revoke all on public.dj_profiles from anon, authenticated;
drop policy if exists "DJs can manage their own profiles" on public.dj_profiles;
create policy "DJs can manage their own profiles"
  on public.dj_profiles for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Guests can read visible requests" on public.song_requests;
create policy "Guests can read visible requests"
  on public.song_requests for select to anon, authenticated
  using (
    status in ('approved', 'playing', 'played')
    and public.is_event_public(event_id)
  );

drop policy if exists "Owners can read requests for their events" on public.song_requests;
create policy "Owners can read requests for their events"
  on public.song_requests for select to authenticated
  using (public.is_event_owner(event_id));

revoke all on public.events, public.event_secrets, public.song_requests,
  public.request_private, public.request_votes from anon, authenticated;
grant select (id, name, starts_at, slug, request_limit, approval_mode,
  is_paused, is_public, pin_required, created_at) on public.events to anon, authenticated;
grant select (id, event_id, title, artist, note, requester, status, vote_count,
  is_explicit, created_at, updated_at, normalized_title, normalized_artist)
  on public.song_requests to anon, authenticated;

-- Beta signup cap: allow the owner account plus 20 additional DJ accounts (21 total).
-- Keep 21 in sync with SIGNUP_EXTRA_USERS in the app (1 owner + extra DJs).
create or replace function public.enforce_signup_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Serialize concurrent signups so two last-slot requests cannot both pass.
  perform pg_advisory_xact_lock(hashtext('requestlive_signup_limit'));
  if (select count(*) from auth.users) >= 21 then
    raise exception 'signup_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_signup_limit() from public, anon, authenticated;

drop trigger if exists enforce_signup_limit on auth.users;
create trigger enforce_signup_limit
before insert on auth.users
for each row execute function public.enforce_signup_limit();

-- Realtime listens to this table; guest clients only have SELECT access.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'song_requests'
  ) then
    alter publication supabase_realtime add table public.song_requests;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;
end;
$$;
