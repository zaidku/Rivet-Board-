create table if not exists spaces (
  id text primary key,
  name text not null,
  seats integer not null default 10,
  licensed_until date,
  created_at timestamptz not null default now()
);

insert into spaces (id, name, seats, licensed_until)
values ('company', 'Company', 25, (current_date + interval '1 year')::date)
on conflict (id) do nothing;

alter table members add column if not exists space_id text;
alter table members add column if not exists active_space_id text;
alter table members add column if not exists avatar text not null default '';
alter table projects add column if not exists space_id text not null default 'company';
alter table projects add column if not exists archived boolean not null default false;

update members set space_id = 'company' where space_id is null and role <> 'superuser';
update members set active_space_id = 'company' where role = 'superuser' and (active_space_id is null or active_space_id = '');
update projects set space_id = 'company' where space_id is null or space_id = '';
