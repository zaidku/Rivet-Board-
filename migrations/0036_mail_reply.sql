alter table mail_settings add column if not exists reply_to text not null default '';
