create table if not exists teams (
  id text primary key,
  name text not null
);

create table if not exists team_members (
  team_id text not null references teams (id) on delete cascade,
  user_id text not null,
  primary key (team_id, user_id)
);
