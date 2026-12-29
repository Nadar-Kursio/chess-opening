-- What Hop wears, per learner: a pick per slot (an item id, 'none' for nothing worn, or null to
-- wear the newest earned piece) and the pieces the learner has been shown, with the learner day
-- they saw each. Which pieces are earned is never stored: it is read from badges, the level,
-- crowns and practice days (src/lib/wardrobe.ts). A piece once shown stays earned.
create table hop_outfits (
  user_id text primary key references "user" ("id") on delete cascade,
  head text,
  neck text,
  back text,
  seen jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
