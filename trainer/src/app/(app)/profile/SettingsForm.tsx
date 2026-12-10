'use client';

import { useRef, useState, useTransition } from 'react';
import { updateSettings } from '@/app/actions';
import { useAppearance } from '@/components/Appearance';
import Board from '@/components/Board';
import { BOARDS, THEMES, type BoardTheme, type Theme } from '@/lib/appearance';
import { PIECE_SETS, pieceUrl, type PieceSet } from '@/lib/pieces';
import { ROUND_SIZES, type RoundSize } from '@/lib/recall';
import { play, SOUND_SET_INFO, SOUND_SETS, type SoundSet } from '@/lib/sound';
import { SPEECH_RATES, VOICES, brianOnlyNote, type Voice } from '@/lib/speech';
import { roundChoice } from '@/lib/today';
import '../../appearance.css';

const GOALS = [
  { value: 10, label: 'Casual', note: '10 moves' },
  { value: 30, label: 'Regular', note: '30 moves' },
  { value: 60, label: 'Serious', note: '60 moves' },
  { value: 120, label: 'Intense', note: '120 moves' },
];

const THEME_INFO: Record<Theme, { label: string; note: string }> = {
  system: { label: 'System', note: 'Follows your device' },
  light: { label: 'Light', note: 'Warm white' },
  dark: { label: 'Dark', note: 'Night study' },
};

const BOARD_LABEL: Record<BoardTheme, string> = {
  clubhouse: 'Clubhouse',
  classic: 'Green',
  walnut: 'Walnut',
  ice: 'Ice',
  night: 'Night',
};

const PIECE_LABEL: Record<PieceSet, string> = {
  chessnut: 'Chessnut',
  cburnett: 'Classic',
  fantasy: 'Fantasy',
};

// The London after 9.Ne5, a board picture with a move to light up.
const PREVIEW_FEN = 'r.bq.rk.p....ppp.pnbpn....ppN......P......PBP.B.PP.N.PPPR..QK..R';
const PREVIEW_LAST = { from: 'f3', to: 'e5' };

const RATE_NOTE: Record<(typeof SPEECH_RATES)[number], string> = {
  90: 'Unhurried',
  100: 'Normal',
  125: 'Brisk',
  150: 'Fast',
};

interface FormSettings {
  daily_goal: number;
  sound: SoundSet;
  coordinates: boolean;
  narration: boolean;
  voice: Voice;
  speech_rate: (typeof SPEECH_RATES)[number];
  recall_round: RoundSize;
}

export default function SettingsForm({
  initial,
  samples,
  brianOnly,
}: {
  initial: FormSettings;
  /** Each voice's recorded sample, when it has been recorded. */
  samples: Record<Voice, string | null>;
  /** The titles of the narrated courses recorded in Brian's voice alone. */
  brianOnly: string[];
}) {
  const [s, setS] = useState(initial);
  const { appearance, setAppearance } = useAppearance();
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const sample = useRef<HTMLAudioElement | null>(null);
  const save = (next: FormSettings) => {
    setS(next);
    setSaved(false);
    start(async () => {
      await updateSettings(next);
      setSaved(true);
    });
  };
  const voiceNote = brianOnlyNote(brianOnly);
  const hear = (voice: Voice, rate: number) => {
    const src = samples[voice];
    if (!src) return;
    sample.current ??= new Audio();
    sample.current.src = src;
    sample.current.playbackRate = rate / 100;
    void sample.current.play().catch(() => {});
  };
  return (
    <div className="settings">
      <fieldset>
        <legend>Daily goal</legend>
        <div className="goal-options">
          {GOALS.map((g) => (
            <button
              key={g.value}
              type="button"
              className={`goal-option${s.daily_goal === g.value ? ' goal-option--on' : ''}`}
              aria-pressed={s.daily_goal === g.value}
              onClick={() => save({ ...s, daily_goal: g.value })}
            >
              <b>{g.label}</b>
              <span>{g.note}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Daily Recall round</legend>
        <div className="goal-options">
          {ROUND_SIZES.map((n) => {
            const choice = roundChoice(n);
            return (
              <button
                key={String(n)}
                type="button"
                className={`goal-option${s.recall_round === n ? ' goal-option--on' : ''}`}
                aria-pressed={s.recall_round === n}
                onClick={() => save({ ...s, recall_round: n })}
              >
                <b>{choice.label}</b>
                <span>{choice.note}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>Move sounds</legend>
        <div className="goal-options">
          {SOUND_SETS.map((set) => (
            <button
              key={set}
              type="button"
              className={`goal-option${s.sound === set ? ' goal-option--on' : ''}`}
              aria-pressed={s.sound === set}
              onClick={() => {
                play('move', set);
                setTimeout(() => play('capture', set), 260);
                save({ ...s, sound: set });
              }}
            >
              <b>{SOUND_SET_INFO[set].label}</b>
              <span>{SOUND_SET_INFO[set].note}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <label className="toggle">
        <input type="checkbox" checked={s.narration} onChange={(e) => save({ ...s, narration: e.target.checked })} />
        <span>
          The coach reads Learn aloud
          <span className="toggle__note">The repertoire courses have a recorded coach; the others stay silent.</span>
        </span>
      </label>
      <fieldset disabled={!s.narration} className="settings__voice">
        <legend>Coach’s voice</legend>
        <div className="goal-options goal-options--3">
          {(Object.keys(VOICES) as Voice[]).map((v) => (
            <button
              key={v}
              type="button"
              className={`goal-option${s.voice === v ? ' goal-option--on' : ''}`}
              aria-pressed={s.voice === v}
              onClick={() => {
                hear(v, s.speech_rate);
                save({ ...s, voice: v });
              }}
            >
              <b>{VOICES[v].name}</b>
              <span>{VOICES[v].accent}</span>
            </button>
          ))}
        </div>
        {voiceNote ? <p className="muted small">{voiceNote}</p> : null}
      </fieldset>
      <fieldset disabled={!s.narration} className="settings__voice">
        <legend>Speaking speed</legend>
        <div className="goal-options">
          {SPEECH_RATES.map((r) => (
            <button
              key={r}
              type="button"
              className={`goal-option${s.speech_rate === r ? ' goal-option--on' : ''}`}
              aria-pressed={s.speech_rate === r}
              onClick={() => {
                hear(s.voice, r);
                save({ ...s, speech_rate: r });
              }}
            >
              <b>{r / 100}×</b>
              <span>{RATE_NOTE[r]}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <h3 className="look__title">Appearance</h3>
      <div className="look">
        <div className="look__preview">
          <Board
            fen={PREVIEW_FEN}
            orientation="w"
            last={PREVIEW_LAST}
            coordinates={s.coordinates}
            animate={false}
            label="Preview of your board"
          />
        </div>
        <div className="look__pickers">
          <fieldset>
            <legend>Colour scheme</legend>
            <div className="look-options look-options--3">
              {THEMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`goal-option look-option${appearance.theme === t ? ' goal-option--on' : ''}`}
                  aria-pressed={appearance.theme === t}
                  onClick={() => setAppearance({ ...appearance, theme: t })}
                >
                  <span className={`look-theme look-theme--${t}`} aria-hidden="true">
                    <span className="look-theme__bar" />
                    <span className="look-theme__line" />
                    <span className="look-theme__line look-theme__line--short" />
                  </span>
                  <b>{THEME_INFO[t].label}</b>
                  <span>{THEME_INFO[t].note}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Board</legend>
            <div className="look-options look-options--3 look-board-options">
              {BOARDS.map((b) => (
                <button
                  key={b}
                  type="button"
                  className={`goal-option look-option${appearance.board === b ? ' goal-option--on' : ''}`}
                  aria-pressed={appearance.board === b}
                  onClick={() => setAppearance({ ...appearance, board: b })}
                >
                  <span className="look-board" data-board={b} aria-hidden="true">
                    <span className="look-board__sq look-board__sq--light" />
                    <span className="look-board__sq look-board__sq--dark look-board__sq--last" />
                    <span className="look-board__sq look-board__sq--dark" />
                    <span className="look-board__sq look-board__sq--light" />
                  </span>
                  <b>{BOARD_LABEL[b]}</b>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Pieces</legend>
            <div className="look-options look-options--3">
              {PIECE_SETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`goal-option look-option${appearance.pieces === p ? ' goal-option--on' : ''}`}
                  aria-pressed={appearance.pieces === p}
                  onClick={() => setAppearance({ ...appearance, pieces: p })}
                >
                  <span className="look-pieces" aria-hidden="true">
                    <span className="look-pieces__sq look-pieces__sq--light">
                      <img src={pieceUrl('wN', null, p)} alt="" />
                    </span>
                    <span className="look-pieces__sq look-pieces__sq--dark">
                      <img src={pieceUrl('bQ', null, p)} alt="" />
                    </span>
                  </span>
                  <b>{PIECE_LABEL[p]}</b>
                </button>
              ))}
            </div>
          </fieldset>
          <label className="toggle">
            <input type="checkbox" checked={s.coordinates} onChange={(e) => save({ ...s, coordinates: e.target.checked })} />
            <span>Board coordinates</span>
          </label>
        </div>
      </div>
      <p className="muted small" aria-live="polite">
        {pending ? 'Saving…' : saved ? 'Saved.' : ' '}
      </p>
    </div>
  );
}
