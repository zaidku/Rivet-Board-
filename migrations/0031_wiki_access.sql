alter table wiki_spaces add column if not exists visibility text not null default 'team';
alter table wiki_pages add column if not exists published boolean not null default false;
alter table wiki_pages add column if not exists published_body text not null default '';

update wiki_pages
set published = true, published_body = body
where coalesce(published_body, '') = '' and coalesce(body, '') <> '';

create table if not exists wiki_access (
  wiki_id text not null references wiki_spaces (id) on delete cascade,
  user_id text not null,
  access text not null default 'write',
  primary key (wiki_id, user_id)
);
