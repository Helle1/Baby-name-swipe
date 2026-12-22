-- Public API. Every function checks the caller itself; errors are raised as
-- short codes that the client translates.

---------------------------------------------------------------- helpers

create function private.fail(p_code text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = p_code;
end $$;

create function private.hash_token(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

create function private.new_token() returns text
language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
$$;

create function private.count_event(p_event text) returns void
language sql security definer set search_path = '' as $$
  insert into private.usage_daily (day, event, count) values (current_date, p_event, 1)
  on conflict (day, event) do update set count = private.usage_daily.count + 1
$$;

create function private.my_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select member_id from private.devices where user_id = auth.uid()
$$;

create function private.my_couple_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select couple_id from private.members where id = private.my_member_id()
$$;

create function private.require_couple() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_couple uuid := private.my_couple_id();
begin
  if v_couple is null then perform private.fail('not_a_member'); end if;
  return v_couple;
end $$;

create function private.require_search(p_search uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from private.searches where id = p_search and couple_id = private.require_couple()
  ) then perform private.fail('search_not_found'); end if;
end $$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = auth.uid())
$$;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then perform private.fail('not_an_admin'); end if;
end $$;

-- Tells both partners' open apps to reload. Carries no names, likes or stars.
create function private.broadcast(p_couple uuid, p_event text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, p_event, 'couple:' || p_couple, true);
end $$;

create function private.remove_member(p_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_couple uuid;
begin
  delete from private.members where id = p_member returning couple_id into v_couple;
  if v_couple is null then return; end if;
  if exists (select 1 from private.members where couple_id = v_couple) then
    delete from private.matches m using private.searches s
      where s.id = m.search_id and s.couple_id = v_couple;
    perform private.broadcast(v_couple, 'couple_changed');
  else
    delete from private.couples where id = v_couple;
  end if;
end $$;

-- Points this device at a member. A previous membership that no other device
-- uses is removed, but only when the user has agreed to that (p_replace).
create function private.attach_device(p_member uuid, p_replace boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_previous uuid := private.my_member_id();
begin
  if v_previous = p_member then return; end if;
  if v_previous is not null and not p_replace then perform private.fail('already_member'); end if;
  delete from private.devices where user_id = auth.uid();
  insert into private.devices (user_id, member_id) values (auth.uid(), p_member);
  if v_previous is not null
     and not exists (select 1 from private.devices where member_id = v_previous) then
    perform private.remove_member(v_previous);
  end if;
end $$;

create function private.insert_search(p_couple uuid, p_label text, p_gender text, p_name_locale text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if (select count(*) from private.searches where couple_id = p_couple) >= 20 then
    perform private.fail('too_many_searches');
  end if;
  insert into private.searches (couple_id, label, gender, name_locale)
    values (p_couple, trim(p_label), p_gender, p_name_locale)
    returning id into v_id;
  perform private.count_event('search_created');
  return v_id;
end $$;

---------------------------------------------------------------- couple

create function public.get_my_state() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_member private.members;
begin
  select * into v_member from private.members where id = private.my_member_id();
  if v_member.id is null then return null; end if;

  update private.members set last_seen_on = current_date
    where id = v_member.id and last_seen_on is distinct from current_date;
  if found then perform private.count_event('active_member'); end if;

  return jsonb_build_object(
    'coupleId', v_member.couple_id,
    'partnerJoined', exists (
      select 1 from private.members where couple_id = v_member.couple_id and id <> v_member.id),
    'inviteOpen', exists (
      select 1 from private.invites where couple_id = v_member.couple_id and expires_at > now()),
    'searches', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'label', label, 'gender', gender, 'nameLocale', name_locale,
        'shuffleSeed', shuffle_seed, 'archived', archived) order by created_at, id), '[]')
      from private.searches where couple_id = v_member.couple_id),
    'catalogs', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'locale', locale, 'gender', gender, 'version', version)), '[]')
      from private.catalogs)
  );
end $$;

create function public.create_couple(p_label text, p_gender text, p_name_locale text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_couple uuid;
  v_member uuid;
begin
  if private.my_member_id() is not null then perform private.fail('already_member'); end if;
  insert into private.couples default values returning id into v_couple;
  insert into private.members (couple_id, slot) values (v_couple, 1) returning id into v_member;
  perform private.attach_device(v_member, false);
  perform private.insert_search(v_couple, p_label, p_gender, p_name_locale);
  perform private.count_event('couple_created');
end $$;

create function public.create_search(p_label text, p_gender text, p_name_locale text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_couple uuid := private.require_couple();
  v_id uuid;
begin
  v_id := private.insert_search(v_couple, p_label, p_gender, p_name_locale);
  perform private.broadcast(v_couple, 'couple_changed');
  return v_id;
end $$;

create function public.update_search(p_search uuid, p_label text, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_search(p_search);
  update private.searches set label = trim(p_label), archived = p_archived where id = p_search;
  perform private.broadcast(private.my_couple_id(), 'couple_changed');
end $$;

-- Returns a fresh token and invalidates the previous link. With
-- p_replace_partner the current partner and all their data are removed.
create function public.create_invite(p_replace_partner boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_couple uuid := private.require_couple();
  v_me uuid := private.my_member_id();
  v_partner uuid;
  v_token text := private.new_token();
begin
  perform 1 from private.couples where id = v_couple for update;
  select id into v_partner from private.members where couple_id = v_couple and id <> v_me;
  if v_partner is not null then
    if not p_replace_partner then perform private.fail('partner_exists'); end if;
    perform private.remove_member(v_partner);
  end if;
  insert into private.invites (couple_id, created_by, token_hash, expires_at)
    values (v_couple, v_me, private.hash_token(v_token), now() + interval '30 days')
    on conflict (couple_id) do update
      set created_by = excluded.created_by, token_hash = excluded.token_hash, expires_at = excluded.expires_at;
  perform private.count_event('invite_created');
  return v_token;
end $$;

create function public.accept_invite(p_token text, p_replace boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_couple uuid;
  v_member uuid;
begin
  -- Same lock order as create_invite: couple first, then the invite.
  select couple_id into v_couple from private.invites where token_hash = private.hash_token(p_token);
  perform 1 from private.couples where id = v_couple for update;
  perform 1 from private.invites
    where couple_id = v_couple and token_hash = private.hash_token(p_token) and expires_at > now();
  if not found then perform private.fail('invite_invalid'); end if;
  if v_couple = private.my_couple_id() then perform private.fail('own_invite'); end if;

  insert into private.members (couple_id, slot)
    select v_couple, 3 - slot from private.members where couple_id = v_couple
    returning id into v_member;
  perform private.attach_device(v_member, p_replace);
  delete from private.invites where couple_id = v_couple;
  perform private.count_event('partner_joined');
  perform private.broadcast(v_couple, 'couple_changed');
end $$;

create function public.create_access_link() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := private.new_token();
begin
  perform private.require_couple();
  update private.members set access_token_hash = private.hash_token(v_token)
    where id = private.my_member_id();
  return v_token;
end $$;

create function public.redeem_access_link(p_token text, p_replace boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid;
begin
  select id into v_member from private.members where access_token_hash = private.hash_token(p_token);
  if v_member is null then perform private.fail('access_link_invalid'); end if;
  perform private.attach_device(v_member, p_replace);
end $$;

create function public.delete_my_data() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_couple();
  perform private.remove_member(private.my_member_id());
  delete from auth.users where id = auth.uid() and is_anonymous;
end $$;

---------------------------------------------------------------- names and swipes

-- Compact arrays keep the download small: [id, name, count, variants, meanings].
create function public.get_catalog(p_locale text, p_gender text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'version', c.version,
    'names', coalesce((
      select jsonb_agg(jsonb_build_array(n.id, n.name, n.count, to_jsonb(n.variants), coalesce(m.texts, '{}'))
        order by n.count desc, n.name)
      from private.names n
      left join (
        select name_id, jsonb_object_agg(language, jsonb_build_array(origin, meaning)) as texts
        from private.name_meanings group by name_id
      ) m on m.name_id = n.id
      where n.catalog_id = c.id and n.active), '[]'))
  from private.catalogs c
  where c.locale = p_locale and c.gender = p_gender
$$;

-- Swipes contain only the caller's own likes and stars.
create function public.sync_search(p_search uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_search(p_search);
  return jsonb_build_object(
    'swipes', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'nameId', name_id, 'liked', liked, 'stars', stars, 'changedAt', changed_at)), '[]')
      from private.swipes where search_id = p_search and member_id = private.my_member_id()),
    'matches', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'nameId', name_id, 'bothTop', both_top, 'matchedAt', matched_at)), '[]')
      from private.matches where search_id = p_search)
  );
end $$;

-- Recalculates one match. The advisory lock makes two simultaneous likes run
-- one after the other; without it each side could miss the other's like.
create function private.refresh_match(p_search uuid, p_name bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_likes integer;
  v_tops integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_search || ':' || p_name, 0));
  select count(*), count(*) filter (where stars = 5) into v_likes, v_tops
    from private.swipes where search_id = p_search and name_id = p_name and liked;
  if v_likes < 2 then
    delete from private.matches where search_id = p_search and name_id = p_name;
    return found;
  end if;
  insert into private.matches as m (search_id, name_id, both_top) values (p_search, p_name, v_tops = 2)
    on conflict (search_id, name_id) do update set both_top = excluded.both_top
    where m.both_top <> excluded.both_top;
  return found;
end $$;

-- Saves a batch, also one collected offline. Returns whether any match changed.
create function public.save_swipes(p_swipes jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_couple uuid := private.require_couple();
  v_me uuid := private.my_member_id();
  v_swipe record;
  v_changed boolean := false;
begin
  if jsonb_array_length(p_swipes) > 500 then perform private.fail('batch_too_large'); end if;
  -- The fixed order prevents deadlocks between two overlapping batches.
  for v_swipe in
    select s.* from jsonb_to_recordset(p_swipes)
      as s("searchId" uuid, "nameId" bigint, liked boolean, stars smallint, "changedAt" timestamptz)
    join private.searches on searches.id = s."searchId" and searches.couple_id = v_couple
    join private.names on names.id = s."nameId"
    order by s."searchId", s."nameId", s."changedAt"
  loop
    insert into private.swipes as existing (search_id, member_id, name_id, liked, stars, changed_at)
      values (v_swipe."searchId", v_me, v_swipe."nameId", v_swipe.liked,
              case when v_swipe.liked then v_swipe.stars end, least(v_swipe."changedAt", now()))
      on conflict (search_id, name_id, member_id) do update
        set liked = excluded.liked, stars = excluded.stars, changed_at = excluded.changed_at
        where excluded.changed_at >= existing.changed_at;
    if private.refresh_match(v_swipe."searchId", v_swipe."nameId") then v_changed := true; end if;
  end loop;
  if v_changed then perform private.broadcast(v_couple, 'matches_changed'); end if;
  return v_changed;
end $$;

---------------------------------------------------------------- push and usage

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_language text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_couple();
  insert into private.push_subscriptions (endpoint, user_id, p256dh, auth, language)
    values (p_endpoint, auth.uid(), p_p256dh, p_auth, p_language)
    on conflict (endpoint) do update
      set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, language = excluded.language;
end $$;

create function public.delete_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from private.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid()
$$;

create function public.track_event(p_event text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_event not in ('app_opened', 'app_installed', 'invite_shared', 'name_shared') then
    perform private.fail('unknown_event');
  end if;
  perform private.count_event(p_event);
end $$;

---------------------------------------------------------------- admin

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select private.is_admin() $$;

create function private.import_names(p_locale text, p_gender text, p_names jsonb, p_replace boolean)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_catalog bigint;
  v_count integer;
begin
  insert into private.catalogs as c (locale, gender) values (p_locale, p_gender)
    on conflict (locale, gender) do update set version = c.version + 1, updated_at = now()
    returning id into v_catalog;
  if p_replace then
    update private.names set active = false where catalog_id = v_catalog;
  end if;

  insert into private.names as n (catalog_id, name, count, variants)
    select distinct on (r.name) v_catalog, r.name, coalesce(r.count, 0), coalesce(r.variants, '{}')
      from jsonb_to_recordset(p_names) as r(name text, count integer, variants text[])
      order by r.name, r.count desc nulls last
    on conflict (catalog_id, name) do update
      set count = excluded.count, variants = excluded.variants, active = true;
  get diagnostics v_count = row_count;

  -- An empty meaning in the file leaves an existing one untouched.
  insert into private.name_meanings (name_id, language, origin, meaning)
    select distinct on (n.id, t.key) n.id, t.key, coalesce(t.value->>'origin', ''), coalesce(t.value->>'meaning', '')
      from jsonb_to_recordset(p_names) as r(name text, texts jsonb)
      join private.names n on n.catalog_id = v_catalog and n.name = r.name
      cross join lateral jsonb_each(coalesce(r.texts, '{}')) as t
      where coalesce(t.value->>'origin', '') <> '' or coalesce(t.value->>'meaning', '') <> ''
    on conflict (name_id, language) do update set origin = excluded.origin, meaning = excluded.meaning;
  -- Fresh statistics right away; otherwise the first queries on a new list are slow.
  analyze private.names, private.name_meanings;
  return v_count;
end $$;

create function public.admin_import_names(p_locale text, p_gender text, p_names jsonb, p_replace boolean)
returns integer
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return private.import_names(p_locale, p_gender, p_names, p_replace);
end $$;

create function public.admin_overview(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'catalogs', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'locale', c.locale, 'gender', c.gender, 'version', c.version, 'updatedAt', c.updated_at,
        'names', (select count(*) from private.names n where n.catalog_id = c.id and n.active),
        'withMeaning', (
          select count(*) from private.names n where n.catalog_id = c.id and n.active
            and exists (select 1 from private.name_meanings m where m.name_id = n.id))
      ) order by c.locale, c.gender), '[]') from private.catalogs c),
    'usage', (
      select coalesce(jsonb_agg(jsonb_build_object('day', day, 'event', event, 'count', count)
        order by day desc, event), '[]')
      from private.usage_daily where day > current_date - p_days)
  );
end $$;

---------------------------------------------------------------- service role (Edge Function)

-- Stores the key pair on first use and always returns the stored one.
create function public.service_vapid_keys(p_new_keys jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.app_config (key, value) values ('vapid', p_new_keys) on conflict do nothing;
  return (select value from private.app_config where key = 'vapid');
end $$;

-- Marks unannounced matches as announced and returns what to send to the
-- caller's partner. The caller sees the match in the open app already.
create function public.service_claim_push_messages(p_user uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_member private.members;
  v_result jsonb;
begin
  select m.* into v_member from private.members m
    join private.devices d on d.member_id = m.id where d.user_id = p_user;
  if v_member.id is null then return '[]'; end if;

  with pending as (
    select m.search_id, m.name_id, m.both_top from private.matches m
      join private.searches s on s.id = m.search_id
      where s.couple_id = v_member.couple_id
        and (not m.match_announced or (m.both_top and not m.top_announced))
      for update of m
  ), announced as (
    update private.matches m set match_announced = true, top_announced = m.top_announced or m.both_top
      from pending p where m.search_id = p.search_id and m.name_id = p.name_id
      returning m.name_id, m.both_top
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'endpoint', ps.endpoint, 'p256dh', ps.p256dh, 'auth', ps.auth, 'language', ps.language,
      'names', a.names, 'bothTop', a.both_top)), '[]') into v_result
    from (
      select jsonb_agg(n.name) as names, bool_or(an.both_top) as both_top
        from announced an join private.names n on n.id = an.name_id
    ) a
    join private.members partner on partner.couple_id = v_member.couple_id and partner.id <> v_member.id
    join private.devices d on d.member_id = partner.id
    join private.push_subscriptions ps on ps.user_id = d.user_id
    where a.names is not null;
  return v_result;
end $$;

create function public.service_drop_push_subscription(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from private.push_subscriptions where endpoint = p_endpoint
$$;

---------------------------------------------------------------- permissions

-- Supabase grants new functions to every API role by default, so start from zero.
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as signature, n.nspname as schema, p.proname as name
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' or (n.nspname = 'public' and p.proname in (
      'get_my_state', 'create_couple', 'create_search', 'update_search', 'create_invite', 'accept_invite',
      'create_access_link', 'redeem_access_link', 'delete_my_data', 'get_catalog', 'sync_search', 'save_swipes',
      'save_push_subscription', 'delete_push_subscription', 'track_event', 'is_admin', 'admin_import_names',
      'admin_overview', 'service_vapid_keys', 'service_claim_push_messages', 'service_drop_push_subscription'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.signature);
    if f.schema = 'public' then
      execute format('grant execute on function %s to %I', f.signature,
        case when f.name like 'service\_%' then 'service_role' else 'authenticated' end);
    end if;
  end loop;
end $$;

-- Only the two members may listen to their couple's private channel.
grant usage on schema private to authenticated;
grant execute on function private.my_couple_id() to authenticated;
create policy "couple members receive broadcasts" on realtime.messages
  for select to authenticated
  using (extension = 'broadcast' and realtime.topic() = 'couple:' || private.my_couple_id());
