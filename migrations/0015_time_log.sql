alter table work_time add column if not exists remain_minutes integer not null default 0;
alter table work_time add column if not exists role text not null default '';
alter table work_time drop constraint if exists work_time_minutes_chk;
alter table work_time add constraint work_time_minutes_chk check (minutes >= 0 and minutes <= 1440);
alter table work_time drop constraint if exists work_time_remain_chk;
alter table work_time add constraint work_time_remain_chk check (remain_minutes >= 0 and remain_minutes <= 100000);
