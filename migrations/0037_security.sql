create table if not exists security_answers (
  user_id text not null references "user" (id) on delete cascade,
  position integer not null,
  question text not null,
  answer_hash text not null,
  primary key (user_id, position)
);

create table if not exists password_resets (
  token text primary key,
  user_id text not null references "user" (id) on delete cascade,
  expires_at timestamptz not null,
  used boolean not null default false
);
