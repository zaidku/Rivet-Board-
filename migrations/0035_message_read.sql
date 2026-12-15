alter table direct_messages add column if not exists read_at timestamptz;
update direct_messages set read_at = created_at where read_at is null;
