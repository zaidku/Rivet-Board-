create table if not exists item_files (
  id text primary key,
  item_id text not null references work_items (id) on delete cascade,
  name text not null,
  size integer not null,
  mime text not null default '',
  object_key text not null,
  ready boolean not null default false,
  created_by text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists item_files_item_idx on item_files (item_id);
