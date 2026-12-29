import type { BadgeState } from './achievements.ts';
import { HOP } from './mascots.ts';

/* Hop's wardrobe: what he can wear, how each piece is earned, and what he has on. Nothing here is
   stored but the learner's picks and what they've been shown (hop_outfits): every unlock is read
   from what the app already keeps (badges, the level, crowns, the days they played). Pure, so
   tests/wardrobe.test.ts can walk the calendar. The drawings are components/mascot/HopWear.tsx. */

export type Slot = 'head' | 'neck' | 'back';

export const SLOTS: { slot: Slot; name: string }[] = [
  { slot: 'head', name: 'Head' },
  { slot: 'neck', name: 'Neck' },
  { slot: 'back', name: 'Back' },
];

export type ItemId =
  | 'laurel'
  | 'mortarboard'
  | 'ember'
  | 'bowtie'
  | 'pennant'
  | 'cape'
  | 'santa'
  | 'winter'
  | 'party'
  | 'witch'
  | 'pumpkin'
  | 'daisy';

/** Month-day ranges ('MM-DD'), each within one calendar year; a window over New Year is two. */
type Window = [from: string, to: string][];

export interface Item {
  id: ItemId;
  slot: Slot;
  name: string;
  /** As a sentence names it: "Hop has a new party hat." */
  noun: string;
  /** How to earn it, in plain words. */
  rule: string;
  /** Seasonal items: the learner days that earn it, and the window as the wardrobe labels it. */
  season?: { days: Window; label: string };
}

/** Earned pieces first, then the seasonal ones, as the wardrobe lists them. */
export const ITEMS: Item[] = [
  { id: 'laurel', slot: 'head', name: 'Gold laurel', noun: 'gold laurel', rule: 'Earn your first gold crown.' },
  { id: 'mortarboard', slot: 'head', name: 'Mortarboard', noun: 'mortarboard', rule: 'Finish every chapter of a course.' },
  { id: 'ember', slot: 'neck', name: 'Ember scarf', noun: 'ember scarf', rule: 'Play 7 days in a row.' },
  { id: 'bowtie', slot: 'neck', name: 'Bow tie', noun: 'bow tie', rule: 'Reach level 10.' },
  { id: 'pennant', slot: 'back', name: 'Club pennant', noun: 'club pennant', rule: 'Earn 10 crowns of any colour.' },
  { id: 'cape', slot: 'back', name: 'Felt cape', noun: 'felt cape', rule: 'Reach level 20.' },
  {
    id: 'santa',
    slot: 'head',
    name: 'Santa hat',
    noun: 'Santa hat',
    rule: 'Play any day in December.',
    season: { days: [['12-01', '12-31']], label: 'December' },
  },
  {
    id: 'winter',
    slot: 'neck',
    name: 'Winter scarf',
    noun: 'winter scarf',
    rule: 'Play any day from December to February.',
    season: {
      days: [
        ['12-01', '12-31'],
        ['01-01', '02-29'],
      ],
      label: 'December to February',
    },
  },
  {
    id: 'party',
    slot: 'head',
    name: 'Party hat',
    noun: 'party hat',
    rule: 'Play between 31 December and 7 January.',
    season: {
      days: [
        ['12-31', '12-31'],
        ['01-01', '01-07'],
      ],
      label: '31 December to 7 January',
    },
  },
  {
    id: 'witch',
    slot: 'head',
    name: 'Witch hat',
    noun: 'witch hat',
    rule: 'Play in the last week of October.',
    season: { days: [['10-25', '10-31']], label: '25 to 31 October' },
  },
  {
    id: 'pumpkin',
    slot: 'back',
    name: 'Pumpkin pail',
    noun: 'pumpkin pail',
    rule: 'Play on Halloween, 31 October.',
    season: { days: [['10-31', '10-31']], label: '31 October' },
  },
  {
    id: 'daisy',
    slot: 'head',
    name: 'Daisy crown',
    noun: 'daisy crown',
    rule: 'Play in the first four weeks of spring.',
    season: { days: [['03-20', '04-16']], label: '20 March to 16 April' },
  },
];

export const itemById = (id: string) => ITEMS.find((i) => i.id === id);

/** Every piece earned, with the learner day it counts from: what decides which is newest. */
export type Earned = Partial<Record<ItemId, string>>;

/** A slot's pick: an item, 'none' for nothing worn, or null for not picked (he wears the newest). */
export type Pick = ItemId | 'none' | null;
export type Picks = Record<Slot, Pick>;
export type Outfit = Record<Slot, ItemId | null>;

export const BARE: Outfit = { head: null, neck: null, back: null };

export interface WardrobeFacts {
  /** Today, as the learner's calendar has it. */
  today: string;
  /** Learner days with any practice. */
  playedDays: string[];
  /** The highest level the learner has reached. */
  level: number;
  /** Chapters wearing a crown of any colour. */
  crowned: number;
  /** Badges as fun.ts measures them; a tier is earned for good once stored. */
  badges: BadgeState[];
  /** What the learner has been shown, by the day they saw it. */
  seen: Earned;
}

const inWindow = (day: string, w: Window) => {
  const md = day.slice(5);
  return w.some(([from, to]) => md >= from && md <= to);
};

/** The day a badge tier was earned, if it has been: the stored date, or today when it is only just met. */
function badgeDay(badges: BadgeState[], id: string, tier: number, today: string) {
  const t = badges.find((b) => b.def.id === id)?.tiers[tier];
  return t?.unlocked ? (t.at ?? today) : null;
}

/**
 * Every piece the learner has earned. A seasonal piece counts from the last day they played in its
 * window, so it is newest again each season it is earned again. A badge piece counts from the badge.
 * The rest count from the day the learner first saw them (today until then). Anything already shown
 * stays earned, so a crown that slips or a reset course never takes a piece back.
 */
export function unlockedItems(f: WardrobeFacts): Earned {
  const earned: Earned = { ...f.seen };
  const since = (id: ItemId) => f.seen[id] ?? f.today;
  const set = (id: ItemId, day: string | null) => {
    if (day) earned[id] = day;
  };
  set('laurel', badgeDay(f.badges, 'crowned', 0, f.today));
  set('mortarboard', badgeDay(f.badges, 'courses', 0, f.today));
  set('ember', badgeDay(f.badges, 'streak', 1, f.today));
  set('bowtie', f.level >= 10 ? since('bowtie') : null);
  set('cape', f.level >= 20 ? since('cape') : null);
  set('pennant', f.crowned >= 10 ? since('pennant') : null);
  const played = f.playedDays.filter((d) => d <= f.today).sort();
  for (const item of ITEMS) {
    if (!item.season) continue;
    set(item.id, played.findLast((d) => inWindow(d, item.season!.days)) ?? null);
  }
  return earned;
}

/** The newest earned piece for a slot; on the same day the one listed later wins, so a seasonal piece beats an earned one. */
export function newestIn(earned: Earned, slot: Slot): ItemId | null {
  let newest: Item | null = null;
  for (const item of ITEMS) {
    const day = earned[item.id];
    if (item.slot === slot && day && (!newest || day >= earned[newest.id]!)) newest = item;
  }
  return newest?.id ?? null;
}

/** What Hop wears: each slot's pick while it is earned, nothing where the learner took it off, else the newest piece. */
export function outfitFor(earned: Earned, picks: Picks): Outfit {
  const wear = (slot: Slot): ItemId | null => {
    const pick = picks[slot];
    if (pick === 'none') return null;
    if (pick && earned[pick] && itemById(pick)?.slot === slot) return pick;
    return newestIn(earned, slot);
  };
  return { head: wear('head'), neck: wear('neck'), back: wear('back') };
}

/** Pieces earned that the learner hasn't been shown yet, in the wardrobe's order. */
export function unseenItems(earned: Earned, seen: Earned): ItemId[] {
  return ITEMS.filter((i) => earned[i.id] && !seen[i.id]).map((i) => i.id);
}

/** Home's line for new pieces: "Hop has a new party hat.", two by name, more by count. */
export function newItemsLine(ids: ItemId[]): string | null {
  const nouns = ids.flatMap((id) => itemById(id)?.noun ?? []);
  if (!nouns.length) return null;
  if (nouns.length === 1) return `${HOP} has a new ${nouns[0]}.`;
  if (nouns.length === 2) return `${HOP} has a new ${nouns[0]} and a ${nouns[1]}.`;
  return `${HOP} has ${nouns.length} new things to wear.`;
}
