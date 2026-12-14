-- Each learner's plan for a day, recorded at the day's first read and ticked off against all day:
-- the morning's due positions, the Recall rounds made of them, the day's lesson or checkpoint and
-- the day's three quests (today.ts DayRecord). What the learner does later ticks it but can't change
-- it; only a change of round size re-sizes the rounds not yet begun.
create table day_plans (
  user_id text not null references "user" ("id") on delete cascade,
  day date not null,
  plan jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
