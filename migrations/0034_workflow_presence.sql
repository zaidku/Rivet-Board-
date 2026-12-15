alter table work_items drop constraint if exists work_items_state_chk;

alter table members add column if not exists last_seen timestamptz;

create table if not exists workflow_states (
  space_id text not null,
  kind text not null,
  id text not null,
  name text not null,
  position integer not null,
  final boolean not null default false,
  primary key (space_id, kind, id)
);

create table if not exists direct_messages (
  id text primary key,
  space_id text not null default 'company',
  from_id text not null,
  to_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists direct_messages_pair on direct_messages (space_id, from_id, to_id, created_at);
