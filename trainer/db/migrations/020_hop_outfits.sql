-- What Hop wears, per learner (src/lib/wardrobe.ts). A slot holds an item id, 'none' for nothing
-- worn, or null to wear the default. `earned` records each piece the first time its rule is met,
-- with that learner day, so a piece once earned is never lost to a slipping crown or a reset
-- course; the rules themselves are read from badges, the level, crowns and practice days.
-- `seen` is what the learner has been shown, which only drives Home's note about new pieces.
create table hop_outfits (
  user_id text primary key references "user" ("id") on delete cascade,
  head text check (head in ('none', 'laurel', 'mortarboard', 'santa', 'party', 'witch', 'daisy')),
  neck text check (neck in ('none', 'ember', 'bowtie', 'winter')),
  back text check (back in ('none', 'pennant', 'cape', 'pumpkin')),
  earned jsonb not null default '{}',
  seen text[] not null default '{}',
  updated_at timestamptz not null default now()
);
