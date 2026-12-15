alter table guide_cards add column if not exists published boolean not null default false;

update guide_cards set published = true;

create table if not exists guide_card_teams (
  card_id text not null references guide_cards (id) on delete cascade,
  team_id text not null,
  primary key (card_id, team_id)
);
