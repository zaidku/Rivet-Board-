create table if not exists assignment_roles (
  id text primary key,
  space_id text not null default 'company',
  name text not null,
  position integer not null default 0
);

alter table item_assignments drop constraint if exists item_assignments_slot_chk;
