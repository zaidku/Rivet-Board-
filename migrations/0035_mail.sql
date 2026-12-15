alter table members add column if not exists notify_email text not null default '';

create table if not exists mail_settings (
  id text primary key,
  enabled boolean not null default false,
  from_name text not null default 'Rivet Board',
  from_email text not null default '',
  host text not null default '',
  port integer not null default 587,
  username text not null default '',
  password text not null default ''
);

insert into mail_settings (id) values ('default') on conflict (id) do nothing;
