-- Tables live in the "private" schema, which the Supabase API does not expose.
-- Clients only reach the data through the functions in 20261222000002_api.sql.

create schema if not exists private;
revoke all on schema private from public;

create table private.couples (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

-- One person in a couple. The slot limits a couple to exactly two people.
create table private.members (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references private.couples on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  access_token_hash text unique,
  last_seen_on date,
  created_at timestamptz not null default now(),
  unique (couple_id, slot)
);

-- A person can use several devices; each has its own anonymous Supabase user.
create table private.devices (
  user_id uuid primary key references auth.users on delete cascade,
  member_id uuid not null references private.members on delete cascade,
  created_at timestamptz not null default now()
);
create index on private.devices (member_id);

create table private.invites (
  couple_id uuid primary key references private.couples on delete cascade,
  created_by uuid not null references private.members on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null
);
create index on private.invites (created_by);

-- One search per child.
create table private.searches (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references private.couples on delete cascade,
  label text not null check (char_length(label) between 1 and 40),
  gender text not null check (gender in ('girl', 'boy', 'any')),
  name_locale text not null,
  shuffle_seed integer not null default floor(random() * 2147483647)::integer,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index on private.searches (couple_id);

create table private.catalogs (
  id bigint generated always as identity primary key,
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  gender text not null check (gender in ('girl', 'boy')),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (locale, gender)
);

create table private.names (
  id bigint generated always as identity primary key,
  catalog_id bigint not null references private.catalogs on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  count integer not null default 0 check (count >= 0),
  variants text[] not null default '{}',
  -- Names are hidden instead of deleted so that existing likes keep working.
  active boolean not null default true,
  unique (catalog_id, name)
);

create table private.name_meanings (
  name_id bigint not null references private.names on delete cascade,
  language text not null check (language ~ '^[a-z]{2}$'),
  origin text not null default '',
  meaning text not null default '',
  primary key (name_id, language)
);

-- liked is null after an undo: the row stays so that the latest change wins.
create table private.swipes (
  search_id uuid not null references private.searches on delete cascade,
  member_id uuid not null references private.members on delete cascade,
  name_id bigint not null references private.names on delete cascade,
  liked boolean,
  stars smallint check (stars between 1 and 5),
  changed_at timestamptz not null,
  primary key (search_id, name_id, member_id),
  check (stars is null or liked is true)
);
create index on private.swipes (member_id, search_id);
create index on private.swipes (name_id);

-- Readable by both partners, so it must never contain stars.
create table private.matches (
  search_id uuid not null references private.searches on delete cascade,
  name_id bigint not null references private.names on delete cascade,
  both_top boolean not null default false,
  matched_at timestamptz not null default now(),
  match_announced boolean not null default false,
  top_announced boolean not null default false,
  primary key (search_id, name_id)
);
create index on private.matches (name_id);

create table private.push_subscriptions (
  endpoint text primary key check (
    endpoint ~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/'
  ),
  user_id uuid not null references private.devices on delete cascade,
  p256dh text not null,
  auth text not null,
  language text not null
);
create index on private.push_subscriptions (user_id);

create table private.admins (
  user_id uuid primary key references auth.users on delete cascade
);

-- Daily totals only: no IP addresses, device data or personal profiles.
create table private.usage_daily (
  day date not null,
  event text not null,
  count integer not null default 0,
  primary key (day, event)
);

create table private.app_config (
  key text primary key,
  value jsonb not null
);

do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'private' loop
    execute format('alter table private.%I enable row level security', t.tablename);
  end loop;
end $$;
