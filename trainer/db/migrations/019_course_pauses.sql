-- Courses a learner has taken out of daily practice (src/lib/progress.ts). Nothing of the course is
-- changed: its cards stay in review_cards and its progress and crowns stay, but daily Recall, every
-- count of what is due and every suggestion of what to do next leave it out while a row is here.
create table course_pauses (
  user_id text not null references "user" ("id") on delete cascade,
  opening_id text not null,
  paused_at timestamptz not null default now(),
  primary key (user_id, opening_id)
);
