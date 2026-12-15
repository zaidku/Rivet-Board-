alter table members add column if not exists username text;
alter table members add column if not exists disabled boolean not null default false;
create unique index if not exists members_username_uidx on members (lower(username));

create table if not exists item_tags (
  item_id text not null references work_items (id) on delete cascade,
  tag text not null,
  primary key (item_id, tag)
);

create table if not exists work_comments (
  id text primary key,
  item_id text not null references work_items (id) on delete cascade,
  user_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists work_time (
  id text primary key,
  item_id text not null references work_items (id) on delete cascade,
  user_id text not null,
  minutes integer not null,
  note text not null default '',
  spent_on date not null default current_date,
  created_at timestamptz not null default now(),
  constraint work_time_minutes_chk check (minutes > 0 and minutes <= 1440)
);

create table if not exists notifications (
  id text primary key,
  user_id text not null,
  item_id text not null references work_items (id) on delete cascade,
  text text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

insert into item_tags (item_id, tag) values
  ('PORTAL-104', 'portal'),
  ('PORTAL-104', 'auth')
on conflict do nothing;
