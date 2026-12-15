create table if not exists guide_assignments (
  card_id text not null references guide_cards (id) on delete cascade,
  user_id text not null references "user" (id) on delete cascade,
  assigned_by text not null,
  assigned_at timestamptz not null default now(),
  primary key (card_id, user_id)
);
