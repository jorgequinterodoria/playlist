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

-- Activity log for the superadmin panel. Triggers run as the function owner so
-- guests and DJs cannot insert, update or read these rows directly.
create table if not exists public.activity_log (
  id bigint generated by default as identity primary key,
  created_at timestamptz not null default now(),
  actor_user_id uuid,
  actor_email text,
  event_id uuid,
  type text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists activity_log_created_idx
  on public.activity_log (created_at desc, id desc);
create index if not exists activity_log_actor_idx
  on public.activity_log (actor_user_id, created_at desc);
create index if not exists activity_log_event_idx
  on public.activity_log (event_id, created_at desc);
create index if not exists activity_log_type_idx
  on public.activity_log (type, created_at desc);

alter table public.activity_log enable row level security;
revoke all on public.activity_log from public, anon, authenticated;
grant select on public.activity_log to service_role;

create or replace function public.log_auth_user_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_log (actor_user_id, actor_email, type, summary, metadata)
    values (
      new.id,
      new.email,
      'user.registered',
      'Se registró en RequestLive',
      jsonb_build_object('provider', coalesce(new.raw_app_meta_data->>'provider', 'email'))
    );
  elsif tg_op = 'UPDATE' then
    if old.email_confirmed_at is null and new.email_confirmed_at is not null then
      insert into public.activity_log (actor_user_id, actor_email, type, summary)
      values (new.id, new.email, 'user.email_confirmed', 'Confirmó su correo electrónico');
    end if;
    if new.last_sign_in_at is not null and old.last_sign_in_at is distinct from new.last_sign_in_at then
      insert into public.activity_log (actor_user_id, actor_email, type, summary)
      values (new.id, new.email, 'user.signed_in', 'Inició sesión');
    end if;
  elsif tg_op = 'DELETE' then
    insert into public.activity_log (actor_user_id, actor_email, type, summary)
    values (old.id, old.email, 'user.deleted', 'Se eliminó su cuenta');
  end if;
  return null;
end;
$$;

revoke all on function public.log_auth_user_activity() from public, anon, authenticated;

drop trigger if exists auth_user_activity_log on auth.users;
create trigger auth_user_activity_log
after insert or update or delete on auth.users
for each row execute function public.log_auth_user_activity();

create or replace function public.log_profile_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_user_id uuid;
  actor_email text;
begin
  if tg_op = 'DELETE' then
    target_user_id := old.user_id;
    select email into actor_email from auth.users where id = target_user_id;
    insert into public.activity_log (actor_user_id, actor_email, type, summary)
    values (target_user_id, actor_email, 'profile.deleted', 'Eliminó su perfil de DJ');
    return null;
  end if;

  target_user_id := new.user_id;
  select email into actor_email from auth.users where id = target_user_id;
  insert into public.activity_log (actor_user_id, actor_email, type, summary, metadata)
  values (
    target_user_id,
    actor_email,
    'profile.updated',
    case when tg_op = 'INSERT' then 'Completó su perfil de DJ' else 'Actualizó su perfil de DJ' end,
    jsonb_build_object(
      'artist_name', new.artist_name,
      'instagram', new.instagram,
      'facebook', new.facebook
    )
  );
  return null;
end;
$$;

revoke all on function public.log_profile_activity() from public, anon, authenticated;

drop trigger if exists dj_profile_activity_log on public.dj_profiles;
create trigger dj_profile_activity_log
after insert or update or delete on public.dj_profiles
for each row execute function public.log_profile_activity();

create or replace function public.log_event_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id uuid;
  actor_email text;
  changed text[] := array[]::text[];
  summary_text text;
begin
  if tg_op = 'INSERT' then
    actor_id := new.owner_id;
    select email into actor_email from auth.users where id = actor_id;
    insert into public.activity_log (actor_user_id, actor_email, event_id, type, summary, metadata)
    values (
      actor_id,
      actor_email,
      new.id,
      'event.created',
      format('Creó el evento «%s»', new.name),
      jsonb_build_object(
        'slug', new.slug,
        'request_limit', new.request_limit,
        'approval_mode', new.approval_mode,
        'pin_required', new.pin_required
      )
    );
    return null;
  elsif tg_op = 'UPDATE' then
    if old.name is distinct from new.name then changed := array_append(changed, 'name'); end if;
    if old.starts_at is distinct from new.starts_at then changed := array_append(changed, 'starts_at'); end if;
    if old.request_limit is distinct from new.request_limit then changed := array_append(changed, 'request_limit'); end if;
    if old.approval_mode is distinct from new.approval_mode then changed := array_append(changed, 'approval_mode'); end if;
    if old.is_paused is distinct from new.is_paused then changed := array_append(changed, 'is_paused'); end if;
    if old.is_public is distinct from new.is_public then changed := array_append(changed, 'is_public'); end if;
    if old.pin_required is distinct from new.pin_required then changed := array_append(changed, 'pin_required'); end if;
    if coalesce(array_length(changed, 1), 0) = 0 then
      return null;
    end if;

    actor_id := coalesce(new.owner_id, old.owner_id);
    select email into actor_email from auth.users where id = actor_id;
    if changed = array['is_paused']::text[] then
      summary_text := case
        when new.is_paused then format('Pausó los pedidos en «%s»', new.name)
        else format('Reanudó los pedidos en «%s»', new.name)
      end;
    else
      summary_text := format('Actualizó el evento «%s»', new.name);
    end if;

    insert into public.activity_log (actor_user_id, actor_email, event_id, type, summary, metadata)
    values (
      actor_id,
      actor_email,
      new.id,
      'event.updated',
      summary_text,
      jsonb_build_object(
        'slug', new.slug,
        'changed_fields', to_jsonb(changed),
        'is_paused', new.is_paused,
        'approval_mode', new.approval_mode,
        'request_limit', new.request_limit,
        'is_public', new.is_public,
        'pin_required', new.pin_required
      )
    );
    return null;
  elsif tg_op = 'DELETE' then
    actor_id := old.owner_id;
    select email into actor_email from auth.users where id = actor_id;
    insert into public.activity_log (actor_user_id, actor_email, event_id, type, summary, metadata)
    values (
      actor_id,
      actor_email,
      old.id,
      'event.deleted',
      format('Eliminó el evento «%s»', old.name),
      jsonb_build_object('slug', old.slug)
    );
    return null;
  end if;
  return null;
end;
$$;

revoke all on function public.log_event_activity() from public, anon, authenticated;

drop trigger if exists event_activity_log on public.events;
create trigger event_activity_log
after insert or update or delete on public.events
for each row execute function public.log_event_activity();

create or replace function public.log_request_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_event_id uuid;
  event_name text;
  owner_id uuid;
  actor_email text;
  from_label text;
  to_label text;
begin
  if tg_op = 'INSERT' then
    target_event_id := new.event_id;
    select name, owner_id into event_name, owner_id
      from public.events where id = target_event_id;
    insert into public.activity_log (event_id, type, summary, metadata)
    values (
      target_event_id,
      'request.created',
      format('Nuevo pedido en «%s»: %s — %s', coalesce(event_name, 'Evento'), new.title, new.artist),
      jsonb_build_object(
        'request_id', new.id,
        'title', new.title,
        'artist', new.artist,
        'requester', new.requester,
        'note', new.note,
        'is_explicit', new.is_explicit,
        'status', new.status
      )
    );
    return null;
  elsif tg_op = 'UPDATE' then
    target_event_id := new.event_id;
    if old.status is distinct from new.status then
      select name, owner_id into event_name, owner_id
        from public.events where id = target_event_id;
      select email into actor_email from auth.users where id = owner_id;
      from_label := case old.status
        when 'pending' then 'pendiente'
        when 'approved' then 'aprobada'
        when 'playing' then 'sonando'
        when 'played' then 'reproducida'
        when 'rejected' then 'rechazada'
        else old.status
      end;
      to_label := case new.status
        when 'pending' then 'pendiente'
        when 'approved' then 'aprobada'
        when 'playing' then 'sonando'
        when 'played' then 'reproducida'
        when 'rejected' then 'rechazada'
        else new.status
      end;
      insert into public.activity_log (actor_user_id, actor_email, event_id, type, summary, metadata)
      values (
        owner_id,
        actor_email,
        target_event_id,
        'request.status_changed',
        format('Cambió «%s» de %s a %s', new.title, from_label, to_label),
        jsonb_build_object(
          'request_id', new.id,
          'title', new.title,
          'artist', new.artist,
          'from', old.status,
          'to', new.status
        )
      );
    end if;

    if old.title is distinct from new.title
      or old.artist is distinct from new.artist
      or old.note is distinct from new.note
      or old.requester is distinct from new.requester
      or old.is_explicit is distinct from new.is_explicit then
      select name, owner_id into event_name, owner_id
        from public.events where id = target_event_id;
      select email into actor_email from auth.users where id = owner_id;
      insert into public.activity_log (actor_user_id, actor_email, event_id, type, summary, metadata)
      values (
        owner_id,
        actor_email,
        target_event_id,
        'request.updated',
        format('Editó el pedido «%s» en «%s»', new.title, coalesce(event_name, 'Evento')),
        jsonb_build_object('request_id', new.id, 'title', new.title, 'artist', new.artist, 'requester', new.requester)
      );
    end if;
    return null;
  elsif tg_op = 'DELETE' then
    target_event_id := old.event_id;
    select name, owner_id into event_name, owner_id
      from public.events where id = target_event_id;
    select email into actor_email from auth.users where id = owner_id;
    insert into public.activity_log (actor_user_id, actor_email, event_id, type, summary, metadata)
    values (
      owner_id,
      actor_email,
      target_event_id,
      'request.deleted',
      format('Eliminó el pedido «%s» de «%s»', old.title, coalesce(event_name, 'Evento')),
      jsonb_build_object(
        'request_id', old.id,
        'title', old.title,
        'artist', old.artist,
        'requester', old.requester,
        'status', old.status
      )
    );
    return null;
  end if;
  return null;
end;
$$;

revoke all on function public.log_request_activity() from public, anon, authenticated;

drop trigger if exists song_request_activity_log on public.song_requests;
create trigger song_request_activity_log
after insert or update or delete on public.song_requests
for each row execute function public.log_request_activity();

create or replace function public.log_vote_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_request_id uuid;
  request_title text;
  target_event_id uuid;
  event_name text;
  target_vote_id uuid;
begin
  if tg_op = 'INSERT' then
    target_request_id := new.request_id;
    target_vote_id := new.id;
  else
    target_request_id := old.request_id;
    target_vote_id := old.id;
  end if;

  select sr.title, sr.event_id, e.name
    into request_title, target_event_id, event_name
    from public.song_requests sr
    join public.events e on e.id = sr.event_id
    where sr.id = target_request_id;
  if target_event_id is null then
    return null;
  end if;

  insert into public.activity_log (event_id, type, summary, metadata)
  values (
    target_event_id,
    case when tg_op = 'INSERT' then 'vote.added' else 'vote.removed' end,
    case
      when tg_op = 'INSERT' then format('Votó por «%s» en «%s»', request_title, event_name)
      else format('Se retiró un voto de «%s» en «%s»', request_title, event_name)
    end,
    jsonb_build_object(
      'request_id', target_request_id,
      'vote_id', target_vote_id,
      'title', request_title
    )
  );
  return null;
end;
$$;

revoke all on function public.log_vote_activity() from public, anon, authenticated;

drop trigger if exists request_vote_activity_log on public.request_votes;
create trigger request_vote_activity_log
after insert or delete on public.request_votes
for each row execute function public.log_vote_activity();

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
