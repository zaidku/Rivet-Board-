alter table work_items drop constraint if exists work_items_kind_chk;
alter table work_items add constraint work_items_kind_chk check (
  kind in (
    'portfolio_epic', 'epic', 'process', 'feature', 'functionality', 'component',
    'story', 'task', 'bug', 'request', 'test_case', 'test_plan', 'test_run',
    'block', 'impediment', 'dev_cycle', 'release', 'iteration', 'sprint',
    'team_iteration', 'team_sprint', 'build', 'milestone', 'deployment',
    'incident', 'product'
  )
);
