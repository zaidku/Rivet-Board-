alter table projects add column if not exists icon text not null default 'folder';

create table if not exists project_tables (
  id text primary key,
  project_id text not null references projects (id) on delete cascade,
  name text not null,
  icon text not null default 'list',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists table_statuses (
  id text primary key,
  table_id text not null references project_tables (id) on delete cascade,
  name text not null,
  position integer not null default 0
);

create table if not exists table_rows (
  id text primary key,
  table_id text not null references project_tables (id) on delete cascade,
  status_id text not null references table_statuses (id) on delete cascade,
  title text not null,
  detail text not null default '',
  owner_id text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now()
);
