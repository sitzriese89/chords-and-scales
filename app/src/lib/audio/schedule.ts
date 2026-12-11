/**
 * When each note of a sequence or a strum starts. Pure functions from a list of MIDI notes to
 * timed events; the engine plays the events. Which notes to play, and in what order, is the
 * caller's business (the core gives the pitches; the tab's `playingOrder` gives the order).
 *
 * The second half is the timing of the Progressions page's playback (ADR-87): how one chord is
 * played in a number of beats (`chordEvents`), which part of the progression a pass plays
 * (`loopRange`, `planPass`) and tap tempo. Timing is not music theory (ADR-2): it never looks at
 * what a chord is, only at the pitches and the beats it is given.
 */
import { MAX_TEMPO, MIN_TEMPO, type Loop, type PlayAs, type PlayPattern } from '../settings/schema';

/** One note to start. */
export interface NoteEvent {
  /** The sounding note as a MIDI number, as the core reports it (`NotePosition.midi`). */
  midi: number;
  /** Seconds after the start of the phrase. */
  at: number;
  /** Loudness relative to one note on its own, above 0 and up to 1. */
  velocity: number;
  /** Seconds after `at` the note is cut off; absent: it rings out. */
  duration?: number;
}

/** Seconds from one note of a played scale to the next. */
export const DEFAULT_NOTE_INTERVAL = 0.3;
/** Seconds from one string of a strum to the next. */
export const DEFAULT_STRUM_SPREAD = 0.035;

export interface SequenceOptions {
  /** Seconds between the starts of two notes. */
  interval?: number;
}

/**
 * The notes one after another, in the order given: a scale going up, down, or both. Each
 * note rings on while the next starts.
 */
export function sequenceEvents(
  midis: readonly number[],
  { interval = DEFAULT_NOTE_INTERVAL }: SequenceOptions = {},
): NoteEvent[] {
  return midis.map((midi, i) => ({ midi, at: i * interval, velocity: 1 }));
}

export type StrumDirection = 'down' | 'up';

export interface StrumOptions {
  /** `down` hits the lowest string first, `up` the highest. Default `down`. */
  direction?: StrumDirection;
  /** Seconds between the starts of two neighbouring strings. */
  spread?: number;
}

/**
 * The notes of a chord almost at once, one string after the next.
 *
 * `midis` are in string order, the lowest string first (the order of `Tuning.notes`), so a
 * voicing's notes go in as they lie on the neck; a muted string is left out. `down` plays
 * them in that order, `up` in reverse. A chord is quieter note by note than a single note, so
 * the sum doesn't clip: velocity is 1/√n.
 */
export function strumEvents(
  midis: readonly number[],
  { direction = 'down', spread = DEFAULT_STRUM_SPREAD }: StrumOptions = {},
): NoteEvent[] {
  const ordered = direction === 'down' ? [...midis] : [...midis].reverse();
  const velocity = ordered.length > 0 ? 1 / Math.sqrt(ordered.length) : 1;
  return ordered.map((midi, i) => ({ midi, at: i * spread, velocity }));
}

// --- Playback of a progression (ADR-87) ---------------------------------------------------

/**
 * The built-in strumming patterns. A pattern is a string of eighth-note steps, repeated from
 * the start of the chord: `D` a downstroke of the whole chord, `U` an upstroke of its top
 * strings, `B` the bass note, `.` nothing. A beat is two steps.
 */
export const PATTERNS: Readonly<Record<PlayPattern, { name: string; steps: string }>> = {
  down: { name: 'Down strums', steps: 'D.' },
  eighths: { name: 'Down and up', steps: 'DU' },
  folk: { name: 'Folk', steps: 'D.DU.UDU' },
  pop: { name: 'Pop', steps: 'D..U.UDU' },
  waltz: { name: 'Waltz', steps: 'B.D.D.' },
  'bass-chord': { name: 'Bass and chord', steps: 'B.D.' },
};

/** Seconds between the strings of a strummed step: quicker than the Chords page's strum. */
const PATTERN_SPREAD = 0.02;
/** An upstroke sounds the highest strings only, and softer. */
const UPSTROKE_STRINGS = 4;
const UPSTROKE_LEVEL = 0.7;
const BASS_LEVEL = 0.9;
/** An arpeggiated note is a little quieter than one alone, as they ring together. */
const ARPEGGIO_LEVEL = 0.85;

/** The order an arpeggio visits `n` strings: up, then back down without repeating the ends. */
function pingPong(n: number): number[] {
  const up = Array.from({ length: n }, (_, i) => i);
  const down = Array.from({ length: Math.max(0, n - 2) }, (_, i) => n - 2 - i);
  return [...up, ...down];
}

export interface ChordPlay {
  playAs: PlayAs;
  pattern: PlayPattern;
  /** Seconds in a beat. */
  beatSeconds: number;
  /** How many beats the chord sounds. */
  beats: number;
}

/**
 * The notes of one chord played for `beats` beats: all at once (block), strummed down, one
 * string after the next in eighth notes up and down the chord (arpeggio), or by a pattern.
 * `midis` are the chord's shape, lowest string first. Every note is cut off when the chord
 * ends, or earlier where the next stroke of the same kind takes over.
 */
export function chordEvents(
  midis: readonly number[],
  { playAs, pattern, beatSeconds, beats }: ChordPlay,
): NoteEvent[] {
  const n = midis.length;
  const length = beats * beatSeconds;
  if (n === 0 || !(length > 0)) return [];
  const step = beatSeconds / 2;
  const cut = (event: NoteEvent, end = length): NoteEvent => ({
    ...event,
    duration: Math.max(0, end - event.at),
  });

  if (playAs === 'block') {
    return midis.map((midi) => cut({ midi, at: 0, velocity: 1 / Math.sqrt(n) }));
  }
  if (playAs === 'strum') {
    const spread = Math.min(DEFAULT_STRUM_SPREAD, step / n);
    return strumEvents(midis, { spread }).map((event) => cut(event));
  }
  if (playAs === 'arpeggio') {
    const order = pingPong(n);
    return Array.from({ length: Math.ceil(beats * 2) }, (_, i) =>
      cut({ midi: midis[order[i % order.length]], at: i * step, velocity: ARPEGGIO_LEVEL }),
    ).filter((event) => event.at < length);
  }

  // A pattern: first the strokes, then each one's cut-off at the next stroke of its kind.
  const cell = PATTERNS[pattern].steps;
  type Stroke = { at: number; bass: boolean; events: NoteEvent[] };
  const strokes: Stroke[] = [];
  for (let i = 0; i * step < length - 1e-9; i++) {
    const kind = cell[i % cell.length];
    const at = i * step;
    if (kind === 'D') {
      const spread = Math.min(PATTERN_SPREAD, step / n);
      strokes.push({ at, bass: false, events: shift(strumEvents(midis, { spread }), at) });
    } else if (kind === 'U') {
      const top = midis.slice(-UPSTROKE_STRINGS);
      const events = strumEvents(top, {
        direction: 'up',
        spread: Math.min(PATTERN_SPREAD, step / top.length),
      });
      strokes.push({
        at,
        bass: false,
        events: shift(events, at).map((e) => ({ ...e, velocity: e.velocity * UPSTROKE_LEVEL })),
      });
    } else if (kind === 'B') {
      strokes.push({ at, bass: true, events: [{ midi: midis[0], at, velocity: BASS_LEVEL }] });
    }
  }
  return strokes.flatMap((stroke, i) => {
    const next = strokes.slice(i + 1).find((other) => other.bass === stroke.bass);
    const end = next ? next.at : length;
    return stroke.events.map((event) => cut(event, end));
  });
}

function shift(events: NoteEvent[], by: number): NoteEvent[] {
  return events.map((event) => ({ ...event, at: event.at + by }));
}

/** A chord's place in the progression, in beats from its start. */
export interface PlanChord {
  start: number;
  beats: number;
}

/** The part of a chord a pass plays, in beats from the start of the pass. */
export interface Segment {
  /** Index into the chords. */
  chord: number;
  at: number;
  beats: number;
}

/** What one pass of the loop covers, in beats of the progression, and whether it repeats. */
export interface LoopRange {
  from: number;
  to: number;
  repeat: boolean;
}

/**
 * The beats a pass plays: everything (`off` plays once, `all` repeats), or bars `from` to `to`
 * (1-based, either way round, kept within the progression) which repeat. At least one bar
 * is always left.
 */
export function loopRange(
  loop: Loop,
  bars: { from: number; to: number },
  perBar: number,
  totalBeats: number,
): LoopRange {
  if (loop !== 'bars' || perBar < 1) return { from: 0, to: totalBeats, repeat: loop === 'all' };
  const count = Math.max(1, Math.ceil(totalBeats / perBar));
  const first = Math.min(count, Math.max(1, Math.min(bars.from, bars.to)));
  const last = Math.min(count, Math.max(first, bars.from, bars.to));
  return {
    from: (first - 1) * perBar,
    to: Math.min(totalBeats, last * perBar),
    repeat: true,
  };
}

/**
 * The chords of one pass over `from` to `to` beats, each cut to the range: a chord that starts
 * before it is played from its edge, one that runs past it is played up to its end.
 */
export function planPass(chords: readonly PlanChord[], from: number, to: number): Segment[] {
  const segments: Segment[] = [];
  chords.forEach((chord, index) => {
    const start = Math.max(chord.start, from);
    const end = Math.min(chord.start + chord.beats, to);
    if (end > start) segments.push({ chord: index, at: start - from, beats: end - start });
  });
  return segments;
}

/** A pause longer than this between two taps starts the count again, in seconds. */
export const TAP_RESET_SECONDS = 2;
/** How many of the latest taps are averaged. */
const TAP_WINDOW = 6;

/**
 * Tap tempo: adds a tap at `at` seconds to the `taps` so far and returns the new list and the
 * tempo they give (the mean of the latest gaps, kept within the tempo range); null with fewer
 * than two taps. A pause past `TAP_RESET_SECONDS` starts again from this tap.
 */
export function tapTempo(
  taps: readonly number[],
  at: number,
): { taps: number[]; bpm: number | null } {
  const last = taps.at(-1);
  const kept = last !== undefined && at - last <= TAP_RESET_SECONDS && at > last ? taps : [];
  const next = [...kept, at].slice(-TAP_WINDOW);
  if (next.length < 2) return { taps: next, bpm: null };
  const mean = (next[next.length - 1] - next[0]) / (next.length - 1);
  const bpm = Math.round(60 / mean);
  return { taps: next, bpm: Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, bpm)) };
}
