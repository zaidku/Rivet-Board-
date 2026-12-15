alter table project_access add column if not exists access text not null default 'write';
