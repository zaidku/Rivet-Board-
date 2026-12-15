alter table members drop constraint if exists members_role_chk;
alter table members add constraint members_role_chk check (
  role in ('superuser', 'admin', 'administrator', 'dev', 'qa', 'tester', 'pending')
);
