alter table item_assignments drop constraint if exists item_assignments_pkey;
alter table item_assignments add primary key (item_id, slot, user_id);
