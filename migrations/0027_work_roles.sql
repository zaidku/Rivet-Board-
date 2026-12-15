create table if not exists item_roles (
  item_id text not null references work_items (id) on delete cascade,
  role_id text not null,
  primary key (item_id, role_id)
);

create table if not exists project_roles (
  project_id text not null references projects (id) on delete cascade,
  role_id text not null,
  primary key (project_id, role_id)
);

create table if not exists member_roles (
  user_id text not null,
  role_id text not null,
  primary key (user_id, role_id)
);

alter table members add column if not exists can_edit boolean not null default false;
alter table members add column if not exists can_delete boolean not null default false;
