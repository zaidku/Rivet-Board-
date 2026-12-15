update test_results set result = 'hold' where result = 'blocked';

alter table test_results drop constraint if exists test_results_result_chk;
alter table test_results add constraint test_results_result_chk check (
  result in ('untested', 'passed', 'failed', 'blocked', 'skipped', 'hold')
);

create table if not exists test_steps (
  id text primary key,
  case_id text not null references work_items (id) on delete cascade,
  position integer not null,
  action text not null,
  expected text not null default ''
);

create table if not exists step_results (
  id text primary key,
  run_id text not null references work_items (id) on delete cascade,
  step_id text not null references test_steps (id) on delete cascade,
  result text not null,
  note text not null default '',
  constraint step_results_result_chk check (result in ('untested', 'passed', 'failed', 'skipped', 'hold')),
  constraint step_results_pair_uidx unique (run_id, step_id)
);
