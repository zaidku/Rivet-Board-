alter table api_keys add column if not exists scope text not null default 'write';
alter table api_keys add column if not exists expires_at timestamptz;
alter table api_keys add column if not exists revoked boolean not null default false;
alter table api_keys add column if not exists label text not null default 'Portal';

alter table members add column if not exists can_people boolean not null default false;
alter table members add column if not exists can_api boolean not null default false;
alter table members add column if not exists reset_requested boolean not null default false;
