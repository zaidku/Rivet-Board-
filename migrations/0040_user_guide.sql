create table if not exists guide_cards (
  id text primary key,
  space_id text not null default 'company',
  name text not null,
  position integer not null default 0
);

create table if not exists guide_topics (
  id text primary key,
  card_id text not null references guide_cards (id) on delete cascade,
  title text not null,
  position integer not null default 0
);

create table if not exists guide_images (
  id text primary key,
  topic_id text not null references guide_topics (id) on delete cascade,
  data_url text not null,
  position integer not null default 0
);

create table if not exists guide_progress (
  user_id text not null,
  topic_id text not null references guide_topics (id) on delete cascade,
  status text not null,
  primary key (user_id, topic_id),
  constraint guide_progress_status_chk check (status in ('started', 'done'))
);
