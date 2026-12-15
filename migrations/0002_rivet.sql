create table if not exists projects (
  id text primary key,
  name text not null,
  code text not null unique,
  description text not null default ''
);

create table if not exists work_items (
  id text primary key,
  project_id text not null references projects (id),
  kind text not null,
  title text not null,
  body text not null default '',
  state text not null,
  priority text not null,
  severity text not null,
  owner text not null,
  area text not null default '',
  external_ref text not null default '',
  source text not null default 'board',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint work_items_kind_chk check (kind in ('bug', 'story', 'task', 'feature')),
  constraint work_items_state_chk check (state in ('inbox', 'open', 'progress', 'testing', 'done')),
  constraint work_items_priority_chk check (priority in ('critical', 'high', 'medium', 'low')),
  constraint work_items_severity_chk check (severity in ('blocker', 'critical', 'major', 'minor')),
  constraint work_items_owner_chk check (owner in ('unassigned', 'qa', 'dev', 'design')),
  constraint work_items_source_chk check (source in ('board', 'api'))
);

create unique index if not exists work_items_external_uidx
  on work_items (project_id, external_ref)
  where external_ref <> '';

create index if not exists work_items_project_idx on work_items (project_id, state);

create table if not exists work_events (
  id text primary key,
  item_id text not null references work_items (id),
  text text not null,
  created_at timestamptz not null default now()
);

create index if not exists work_events_item_idx on work_events (item_id, created_at desc);

create table if not exists api_keys (
  token text primary key,
  label text not null,
  created_at timestamptz not null default now()
);

insert into projects (id, name, code, description) values
  ('proj-portal', 'Customer portal', 'PORTAL', 'Work filed by the portal or found while testing it.'),
  ('proj-view', 'Model viewer', 'VIEW', 'Viewer bugs and stories.')
on conflict (id) do nothing;

insert into api_keys (token, label) values
  ('rv_live_4c8e1a7b2d', 'Portal')
on conflict (token) do nothing;

insert into work_items (
  id, project_id, kind, title, body, state, priority, severity, owner, area, external_ref, source
) values
  (
    'PORTAL-104', 'proj-portal', 'bug',
    'Session refresh sends the user back to the sign-in screen',
    E'1. Sign in\n2. Leave the tab idle for a few minutes\n3. Click Save\n\nExpected: the record saves.\nActual: the app returns to the sign-in screen and the edit is lost.',
    'inbox', 'critical', 'blocker', 'unassigned', 'Auth', 'PORTAL-104', 'api'
  ),
  (
    'PORTAL-118', 'proj-portal', 'bug',
    'Export stays disabled after the report finishes',
    E'1. Run the weekly report\n2. Wait until the status says Ready\n\nExpected: Export can be clicked.\nActual: the button stays disabled until a full reload.',
    'open', 'high', 'major', 'dev', 'Reports', '', 'board'
  ),
  (
    'PORTAL-121', 'proj-portal', 'story',
    'Saved filters on the bug list',
    'Remember the last project, state, and priority for the next visit.',
    'progress', 'medium', 'minor', 'dev', 'List', '', 'board'
  ),
  (
    'PORTAL-130', 'proj-portal', 'task',
    'Copy link on the item page',
    'A link control that copies the item URL for a ticket comment.',
    'testing', 'low', 'minor', 'qa', 'Share', '', 'board'
  ),
  (
    'PORTAL-88', 'proj-portal', 'feature',
    'State change callback for the portal',
    'When an item moves state, the portal can poll or receive the new state from the API.',
    'done', 'medium', 'minor', 'dev', 'API', '', 'board'
  ),
  (
    'VIEW-22', 'proj-view', 'bug',
    'Orbit snap skips the last frame',
    E'1. Open a model\n2. Drag to orbit, then release\n\nExpected: the view settles on the last pointer position.\nActual: it jumps back one frame.',
    'open', 'critical', 'major', 'dev', 'Camera', '', 'board'
  ),
  (
    'VIEW-31', 'proj-view', 'bug',
    'Section plane resets after reload',
    'A saved section plane is gone after the viewer is reopened.',
    'progress', 'high', 'major', 'qa', 'Tools', '', 'board'
  ),
  (
    'VIEW-40', 'proj-view', 'task',
    'Document the portal payload for a new bug',
    'The API page should show a copy-paste body the portal can send.',
    'inbox', 'medium', 'minor', 'design', 'Docs', '', 'board'
  ),
  (
    'VIEW-12', 'proj-view', 'story',
    'Shortcut for the next open bug',
    'From a bug, move to the next open bug in the same project without returning to the board.',
    'open', 'low', 'minor', 'unassigned', 'Board', '', 'board'
  )
on conflict (id) do nothing;

insert into work_events (id, item_id, text) values
  ('evt-104', 'PORTAL-104', 'Filed from the API'),
  ('evt-118', 'PORTAL-118', 'Moved to Open'),
  ('evt-121', 'PORTAL-121', 'Moved to In progress'),
  ('evt-130', 'PORTAL-130', 'Moved to Testing'),
  ('evt-88', 'PORTAL-88', 'Moved to Done'),
  ('evt-22', 'VIEW-22', 'Filed on the board'),
  ('evt-31', 'VIEW-31', 'Moved to In progress')
on conflict (id) do nothing;
