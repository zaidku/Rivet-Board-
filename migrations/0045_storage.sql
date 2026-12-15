create table if not exists storage_settings (
  id text primary key,
  account_id text not null default '',
  bucket text not null default 'rivet',
  access_key text not null default '',
  secret_key text not null default ''
);
