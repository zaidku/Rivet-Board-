alter table work_items add column if not exists info jsonb not null default '{}'::jsonb;
