alter table work_items drop constraint if exists work_items_state_chk;
update work_items set state = 'new' where state = 'inbox';
update work_items set state = 'planned' where state = 'open';
alter table work_items add constraint work_items_state_chk check (
  state in (
    'new', 'planned', 'reopen', 'progress', 'hold', 'review', 'review_fix',
    'dev_done', 'testing', 'declined', 'duplicate', 'done'
  )
);

alter table item_links drop constraint if exists item_links_rel_chk;
alter table item_links add constraint item_links_rel_chk check (
  relation in ('parent', 'blocks', 'relates', 'covers', 'runs', 'duplicate')
);
