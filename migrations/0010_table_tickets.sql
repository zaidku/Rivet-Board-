alter table table_rows add column if not exists item_id text references work_items (id) on delete set null;
