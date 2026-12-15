alter table project_nodes drop constraint if exists project_nodes_kind_chk;
alter table project_nodes add constraint project_nodes_kind_chk check (
  kind in ('folder', 'dashboard', 'view', 'report', 'list', 'table', 'board', 'bugs', 'tests')
);
