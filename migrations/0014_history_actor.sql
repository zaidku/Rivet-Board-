alter table work_events add column if not exists user_id text not null default '';
alter table work_events add column if not exists before_text text not null default '';
alter table work_events add column if not exists after_text text not null default '';
