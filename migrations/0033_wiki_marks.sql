create table if not exists wiki_stars (
  user_id text not null,
  page_id text not null references wiki_pages (id) on delete cascade,
  primary key (user_id, page_id)
);

create table if not exists wiki_recent (
  user_id text not null,
  page_id text not null references wiki_pages (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (user_id, page_id)
);
