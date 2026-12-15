create table if not exists wiki_spaces (
  id text primary key,
  tenant_id text not null default 'company',
  name text not null,
  key text not null,
  description text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create unique index if not exists wiki_spaces_tenant_key on wiki_spaces (tenant_id, key);

create table if not exists wiki_pages (
  id text primary key,
  wiki_id text not null references wiki_spaces (id) on delete cascade,
  parent_id text not null default '',
  kind text not null default 'page',
  title text not null,
  body text not null default '',
  position integer not null default 0,
  created_by text not null default '',
  updated_by text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists wiki_pages_wiki on wiki_pages (wiki_id, parent_id, position);

create table if not exists wiki_comments (
  id text primary key,
  page_id text not null references wiki_pages (id) on delete cascade,
  user_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);
