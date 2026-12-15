alter table members add column if not exists password_changed_at timestamptz;

create table if not exists password_history (
  id text primary key,
  user_id text not null references "user" (id) on delete cascade,
  password text not null,
  created_at timestamptz not null default now()
);

create index if not exists password_history_user_idx on password_history (user_id, created_at desc);
