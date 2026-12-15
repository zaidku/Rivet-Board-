create table if not exists item_shots (
  id text primary key,
  item_id text not null references work_items (id) on delete cascade,
  name text not null,
  data_url text not null,
  created_at timestamptz not null default now()
);

create index if not exists item_shots_item_idx on item_shots (item_id);
