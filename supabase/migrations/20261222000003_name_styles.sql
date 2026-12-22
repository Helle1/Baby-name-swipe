-- Styles such as "italian" and traditions such as "christian", used by the swipe filter.
alter table private.names add column styles text[] not null default '{}';

create or replace function public.get_catalog(p_locale text, p_gender text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'version', c.version,
    'names', coalesce((
      select jsonb_agg(jsonb_build_array(n.id, n.name, n.count, to_jsonb(n.variants), coalesce(m.texts, '{}'), to_jsonb(n.styles))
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

create or replace function private.import_names(p_locale text, p_gender text, p_names jsonb, p_replace boolean)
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

  insert into private.names as n (catalog_id, name, count, variants, styles)
    select distinct on (r.name) v_catalog, r.name, coalesce(r.count, 0), coalesce(r.variants, '{}'), coalesce(r.styles, '{}')
      from jsonb_to_recordset(p_names) as r(name text, count integer, variants text[], styles text[])
      order by r.name, r.count desc nulls last
    on conflict (catalog_id, name) do update
      set count = excluded.count, variants = excluded.variants, active = true,
        -- As with meanings, a file without styles leaves the existing ones untouched.
        styles = case when excluded.styles = '{}' then n.styles else excluded.styles end;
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
