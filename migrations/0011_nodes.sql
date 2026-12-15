alter table projects add column if not exists owner_id text not null default '';
alter table projects add column if not exists visibility text not null default 'team';

create table if not exists project_access (
  project_id text not null references projects (id) on delete cascade,
  user_id text not null,
  primary key (project_id, user_id)
);

create table if not exists project_nodes (
  id text primary key,
  project_id text not null references projects (id) on delete cascade,
  parent_id text references project_nodes (id) on delete cascade,
  kind text not null,
  name text not null,
  icon text not null default 'folder',
  position integer not null default 0,
  entity text not null default '',
  state_filter text not null default '',
  table_id text references project_tables (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint project_nodes_kind_chk check (kind in ('folder', 'dashboard', 'view', 'report', 'list', 'table', 'board')),
  constraint project_nodes_visibility_chk check (true)
);

insert into project_nodes (id, project_id, kind, name, icon, position, table_id)
select 'node-' || id, project_id, 'table', name, coalesce(icon, 'list'), position, id
from project_tables t
where not exists (select 1 from project_nodes n where n.table_id = t.id);
