alter table assignment_roles drop constraint if exists assignment_roles_pkey;
alter table assignment_roles add primary key (space_id, id);

insert into assignment_roles (id, space_id, name, position) values
  ('reviewer', 'company', 'Code Reviewer', 1),
  ('developer', 'company', 'Developer', 2),
  ('qa', 'company', 'QA Engineer', 3)
on conflict (space_id, id) do nothing;
