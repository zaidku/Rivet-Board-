alter table work_items drop constraint if exists work_items_kind_chk;
alter table work_items add constraint work_items_kind_chk check (
  kind in ('epic', 'feature', 'story', 'bug', 'task', 'test_case', 'test_plan', 'test_run')
);

alter table work_items add column if not exists steps text not null default '';
alter table work_items add column if not exists expected text not null default '';
alter table work_items add column if not exists assignee_id text;

alter table work_items add column if not exists num integer;
create sequence if not exists work_items_num_seq;

with ranked as (
  select id, row_number() over (order by created_at, id) as n
  from work_items
  where num is null
)
update work_items as w
set num = ranked.n
from ranked
where w.id = ranked.id and w.num is null;

select setval(
  'work_items_num_seq',
  (select coalesce(max(num), 1) from work_items)
);

alter table work_items alter column num set default nextval('work_items_num_seq');
alter table work_items alter column num set not null;
create unique index if not exists work_items_num_uidx on work_items (num);

create table if not exists members (
  user_id text primary key references "user" (id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  constraint members_role_chk check (
    role in ('superuser', 'administrator', 'dev', 'qa', 'tester', 'pending')
  )
);

create table if not exists item_links (
  id text primary key,
  from_id text not null references work_items (id) on delete cascade,
  to_id text not null references work_items (id) on delete cascade,
  relation text not null,
  created_at timestamptz not null default now(),
  constraint item_links_rel_chk check (relation in ('parent', 'blocks', 'relates', 'covers', 'runs')),
  constraint item_links_diff_chk check (from_id <> to_id)
);

create unique index if not exists item_links_uidx on item_links (from_id, to_id, relation);

create table if not exists test_results (
  id text primary key,
  run_id text not null references work_items (id) on delete cascade,
  case_id text not null references work_items (id) on delete cascade,
  result text not null,
  note text not null default '',
  updated_at timestamptz not null default now(),
  constraint test_results_result_chk check (result in ('untested', 'passed', 'failed', 'blocked')),
  constraint test_results_pair_uidx unique (run_id, case_id)
);

insert into work_items (
  id, project_id, kind, title, body, state, priority, severity, owner, area, external_ref, source, steps, expected
) values
  (
    'PORTAL-EPIC', 'proj-portal', 'epic',
    'Customer portal release',
    'The release that puts bug filing, stories, and test tracking in one place.',
    'progress', 'high', 'major', 'unassigned', 'Release', '', 'board', '', ''
  ),
  (
    'PORTAL-FEAT', 'proj-portal', 'feature',
    'Bug desk inside the portal',
    'The portal can file a bug and follow it back to a story.',
    'open', 'high', 'major', 'unassigned', 'Portal', '', 'board', '', ''
  ),
  (
    'PORTAL-PLAN', 'proj-portal', 'test_plan',
    'Portal smoke',
    'Short pass over sign-in and export before a release.',
    'open', 'medium', 'major', 'unassigned', 'Smoke', '', 'board', '', ''
  ),
  (
    'PORTAL-CASE1', 'proj-portal', 'test_case',
    'Session survives a refresh',
    'Confirm a signed-in session is still there after reload.',
    'open', 'high', 'major', 'unassigned', 'Auth', '', 'board',
    E'1. Sign in\n2. Reload the board',
    'The same items are still on the board.'
  ),
  (
    'PORTAL-CASE2', 'proj-portal', 'test_case',
    'Export enables when the report is ready',
    'Confirm the export control leaves the disabled state.',
    'open', 'high', 'major', 'unassigned', 'Reports', '', 'board',
    E'1. Run the weekly report\n2. Wait until the status says Ready',
    'Export can be clicked.'
  ),
  (
    'PORTAL-RUN', 'proj-portal', 'test_run',
    'Smoke run 1',
    'First execution of the portal smoke plan.',
    'testing', 'medium', 'major', 'unassigned', 'Smoke', '', 'board', '', ''
  )
on conflict (id) do nothing;

insert into item_links (id, from_id, to_id, relation) values
  ('lnk-epic-feat', 'PORTAL-EPIC', 'PORTAL-FEAT', 'parent'),
  ('lnk-feat-story', 'PORTAL-FEAT', 'PORTAL-121', 'parent'),
  ('lnk-story-task', 'PORTAL-121', 'PORTAL-130', 'parent'),
  ('lnk-story-bug', 'PORTAL-121', 'PORTAL-104', 'relates'),
  ('lnk-plan-c1', 'PORTAL-PLAN', 'PORTAL-CASE1', 'parent'),
  ('lnk-plan-c2', 'PORTAL-PLAN', 'PORTAL-CASE2', 'parent'),
  ('lnk-c1-bug', 'PORTAL-CASE1', 'PORTAL-104', 'covers'),
  ('lnk-c2-bug', 'PORTAL-CASE2', 'PORTAL-118', 'covers'),
  ('lnk-run-plan', 'PORTAL-RUN', 'PORTAL-PLAN', 'runs')
on conflict (id) do nothing;

insert into test_results (id, run_id, case_id, result, note) values
  ('res-run-c1', 'PORTAL-RUN', 'PORTAL-CASE1', 'passed', ''),
  ('res-run-c2', 'PORTAL-RUN', 'PORTAL-CASE2', 'failed', 'Export stayed disabled.')
on conflict (id) do nothing;
