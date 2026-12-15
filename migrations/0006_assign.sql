create table if not exists item_assignments (
  item_id text not null references work_items (id) on delete cascade,
  slot text not null,
  user_id text not null,
  primary key (item_id, slot),
  constraint item_assignments_slot_chk check (slot in ('reviewer', 'developer', 'qa'))
);

insert into item_assignments (item_id, slot, user_id)
select
  w.id,
  case
    when m.role in ('qa', 'tester') then 'qa'
    when m.role = 'administrator' then 'reviewer'
    else 'developer'
  end,
  w.assignee_id
from work_items w
join members m on m.user_id = w.assignee_id
where w.assignee_id is not null
on conflict (item_id, slot) do nothing;
