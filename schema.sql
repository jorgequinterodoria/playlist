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

create or replace function public.submit_song_request(
  p_event_id uuid,
  p_title text,
  p_artist text,
  p_note text,
  p_requester text,
  p_device_hash text,
  p_request_limit integer,
  p_approval_mode boolean
)
returns public.song_requests
language plpgsql
as $$
declare
  created_request public.song_requests;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_device_hash, 0));
  if (select count(*) from public.request_private where device_hash = p_device_hash) >= p_request_limit then
    raise exception using errcode = 'P0001', message = 'REQUEST_LIMIT';
  end if;

  insert into public.song_requests (event_id, title, artist, note, requester, status)
  values (
    p_event_id,
    p_title,
    p_artist,
    p_note,
    p_requester,
    case when p_approval_mode then 'pending' else 'approved' end
  )
  returning * into created_request;

  insert into public.request_private (request_id, device_hash)
  values (created_request.id, p_device_hash);

  return created_request;
end;
$$;

revoke all on function public.submit_song_request(uuid, text, text, text, text, text, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.submit_song_request(uuid, text, text, text, text, text, integer, boolean)
  to service_role;

create or replace function public.touch_song_request()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists song_requests_touch_updated_at on public.song_requests;
create trigger song_requests_touch_updated_at
before update on public.song_requests
for each row execute function public.touch_song_request();

create or replace function public.sync_request_vote_count()
returns trigger language plpgsql as $$
declare
  target_request_id uuid;
begin
  target_request_id := coalesce(new.request_id, old.request_id);
  update public.song_requests
    set vote_count = (select count(*)::integer from public.request_votes where request_id = target_request_id)
    where id = target_request_id;
  return coalesce(new, old);
end;
$$;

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

drop policy if exists "Public can read public event details" on public.events;
create policy "Public can read public event details"
  on public.events for select to anon, authenticated using (is_public = true);

drop policy if exists "Owners can read their events" on public.events;
create policy "Owners can read their events"
  on public.events for select to authenticated using (auth.uid() = owner_id);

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
    status <> 'rejected'
    and exists (
      select 1 from public.events
      where events.id = song_requests.event_id and events.is_public = true
    )
  );

revoke all on public.events, public.event_secrets, public.song_requests,
  public.request_private, public.request_votes from anon, authenticated;
grant select (id, name, starts_at, slug, request_limit, approval_mode,
  is_paused, is_public, pin_required, created_at) on public.events to anon, authenticated;
grant select (id, event_id, title, artist, note, requester, status, vote_count,
  created_at, updated_at, normalized_title, normalized_artist)
  on public.song_requests to anon, authenticated;

-- Realtime listens to this table; guest clients only have SELECT access.
alter publication supabase_realtime add table song_requests;
alter publication supabase_realtime add table events;
