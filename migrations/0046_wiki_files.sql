create table if not exists wiki_files (
  id text primary key,
  page_id text not null references wiki_pages (id) on delete cascade,
  name text not null,
  size integer not null,
  mime text not null default '',
  object_key text not null,
  ready boolean not null default false,
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists wiki_files_page_idx on wiki_files (page_id);
