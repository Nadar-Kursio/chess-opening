-- What learners send from the Feedback button (src/lib/feedback.ts), read in /admin/feedback. The
-- context is what the page knew when it was sent: path, course, board, viewport, scheme, browser,
-- build. A screenshot lives in its own table so listing feedback never reads image bytes.
create table feedback (
  id bigint generated always as identity primary key,
  user_id text not null references "user" ("id") on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('bug', 'idea', 'content', 'other')),
  message text not null check (char_length(message) between 1 and 2000),
  context jsonb not null default '{}',
  status text not null default 'new' check (status in ('new', 'seen', 'done')),
  has_screenshot boolean not null default false
);
create index feedback_created_at on feedback (created_at desc);
-- The rate limit counts a learner's sends over the last day.
create index feedback_user_created_at on feedback (user_id, created_at);

create table feedback_screenshots (
  feedback_id bigint primary key references feedback ("id") on delete cascade,
  mime text not null check (mime in ('image/webp', 'image/jpeg', 'image/png')),
  bytes integer not null check (bytes between 1 and 2097152),
  image bytea not null
);
