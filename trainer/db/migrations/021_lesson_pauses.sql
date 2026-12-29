-- Lessons (a chapter or a sideline, by its slug) a learner has taken out of daily Recall
-- (src/lib/progress.ts). A card leaves the daily round when every learned lesson of its course that
-- teaches it is here, or its course is in course_pauses. Nothing else of the lesson changes.
create table lesson_pauses (
  user_id text not null references "user" ("id") on delete cascade,
  opening_id text not null,
  line_slug text not null,
  paused_at timestamptz not null default now(),
  primary key (user_id, opening_id, line_slug)
);
