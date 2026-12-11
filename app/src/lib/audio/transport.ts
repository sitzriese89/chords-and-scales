/**
 * The transport of the Progressions page's playback (SPEC §5.12, ADR-87): plays a progression's
 * chords in time, once or round a loop, with a count-in and a click.
 *
 * Sound is scheduled ahead on the audio clock, not started from timers: a timer wakes every
 * `TICK_MS` and starts everything that falls in the next `LOOKAHEAD` seconds at an exact time on
 * the clock, so a late timer shifts nothing. Every time is worked out from a beat number
 * (`timeOf`), never added up note by note, so there is no drift however long it runs. A tempo
 * change starts a new anchor at the first beat not yet scheduled and leaves the ones already
 * started as they were.
 *
 * Beats are counted from the start, count-in first, and mapped to the progression's beats pass by
 * pass: a pass is the range `loopRange` gives, read again at the start of each, so an edit, a new
 * loop or a switch to Off takes effect at the next pass. Tempo, Click, Play as and the pattern are
 * read at the moment each thing is scheduled.
 *
 * The transport knows beats and pitches only: what a chord is, and which frets to play, are
 * the caller's business (ADR-2). The clock and the sound are injected (`TransportSink`), so tests
 * run it on a fake clock.
 */
import type { Loop, PlayAs, PlayPattern } from '../settings/schema';
import {
  chordEvents,
  loopRange,
  planPass,
  type NoteEvent,
  type PlanChord,
  type Segment,
} from './schedule';

/** What the transport plays through: a clock and a way to start sound at a time on it. */
export interface TransportSink {
  /** The clock, in seconds. */
  now(): number;
  /** Starts the events of one chord at `at` seconds on the clock. */
  chord(events: readonly NoteEvent[], at: number): void;
  /** Starts a click at `at`; `accent` for the first beat of a bar. */
  click(at: number, accent: boolean): void;
  /** Fades out everything. */
  stop(): void;
}

/** A sink that makes no sound, on the wall clock: playback while muted still moves the bars. */
export function silentSink(now: () => number = () => performance.now() / 1000): TransportSink {
  return { now, chord: () => {}, click: () => {}, stop: () => {} };
}

/** A chord of the progression with the pitches to play for it, lowest string first. */
export interface TransportChord extends PlanChord {
  /** Null: no shape to play, the chord is silent. */
  pitches: readonly number[] | null;
}

/** The progression as the transport needs it. */
export interface TransportPlan {
  beatsPerBar: number;
  totalBeats: number;
  chords: readonly TransportChord[];
}

/** The playback settings. */
export interface TransportSettings {
  /** Beats per minute. */
  tempo: number;
  loop: Loop;
  /** The bars (1-based) Loop `bars` repeats. */
  bars: { from: number; to: number };
  playAs: PlayAs;
  pattern: PlayPattern;
  countIn: boolean;
  click: boolean;
}

/** Where playback is: the progression's beat (from 0), or a count-in beat. */
export interface Playhead {
  beat: number;
  countIn: boolean;
}

export interface TransportOptions {
  sink: TransportSink;
  /** The progression; read at the start of every pass. */
  plan: () => TransportPlan;
  settings: () => TransportSettings;
  /** The playhead moved to another beat; null when playback ended. */
  onplayhead: (playhead: Playhead | null) => void;
  /** Playback stopped by itself (the end of a play-once run); not called by `stop()`. */
  onend?: () => void;
  /** Calls `fn` every `ms` milliseconds until the returned function is called. */
  timer?: (fn: () => void, ms: number) => () => void;
}

/** How often the transport looks for what to schedule, in milliseconds. */
export const TICK_MS = 25;
/** How far ahead of the clock it schedules, in seconds. */
export const LOOKAHEAD = 0.2;
/** Seconds between Play and the first beat, so the first sounds are never late. */
export const START_LEAD = 0.1;

interface Anchor {
  beat: number;
  time: number;
  bpm: number;
}

interface Pass {
  number: number;
  /** The beat (counted from the start) the pass begins on. */
  startBeat: number;
  endBeat: number;
  /** The progression's beat at its start. */
  from: number;
  segments: readonly Segment[];
  chords: readonly TransportChord[];
  perBar: number;
}

const everyTick = (fn: () => void, ms: number) => {
  const handle = setInterval(fn, ms);
  return () => clearInterval(handle);
};

export class Transport {
  private readonly options: TransportOptions;
  private readonly timer: NonNullable<TransportOptions['timer']>;
  private stopTimer: (() => void) | null = null;

  private anchors: Anchor[] = [];
  private countInBeats = 0;
  private perBar = 4;
  private nextClick = 0;
  private planned: Pass[] = [];
  private lastNumber = -1;
  private cursor = { pass: 0, segment: 0 };
  private endBeat: number | null = null;
  private shown: string | null = null;

  constructor(options: TransportOptions) {
    this.options = options;
    this.timer = options.timer ?? everyTick;
  }

  get running(): boolean {
    return this.stopTimer !== null;
  }

  /** Starts from the first beat (the count-in, if on). False if there is nothing to play. */
  start(): boolean {
    if (this.running) return true;
    const { sink, plan, settings } = this.options;
    const first = plan();
    if (first.chords.length === 0 || first.totalBeats <= 0) return false;
    const s = settings();
    this.perBar = Math.max(1, first.beatsPerBar);
    this.countInBeats = s.countIn ? this.perBar : 0;
    this.anchors = [{ beat: 0, time: sink.now() + START_LEAD, bpm: s.tempo }];
    this.nextClick = 0;
    this.planned = [];
    this.lastNumber = -1;
    this.cursor = { pass: 0, segment: 0 };
    this.endBeat = null;
    this.shown = null;
    this.stopTimer = this.timer(() => this.tick(), TICK_MS);
    this.tick();
    return true;
  }

  /** Stops at once: what rings fades out, and the playhead goes. */
  stop(): void {
    if (!this.running) return;
    this.halt();
    this.options.sink.stop();
    this.options.onplayhead(null);
  }

  private halt(): void {
    this.stopTimer?.();
    this.stopTimer = null;
  }

  /** One look at the clock: starts what falls in the lookahead, moves the playhead, ends. */
  tick(): void {
    if (!this.running) return;
    const now = this.options.sink.now();
    const s = this.options.settings();
    if (s.tempo !== this.bpmAt(this.nextClick)) this.retime(s.tempo);
    this.fill(now + LOOKAHEAD, s);
    if (this.endBeat !== null && now >= this.timeOf(this.endBeat)) {
      this.halt();
      this.options.onplayhead(null);
      this.options.onend?.();
      return;
    }
    this.report(now);
  }

  // --- Time ---

  private anchorForBeat(beat: number): Anchor {
    for (let i = this.anchors.length - 1; i > 0; i--) {
      if (this.anchors[i].beat <= beat) return this.anchors[i];
    }
    return this.anchors[0];
  }

  private bpmAt(beat: number): number {
    return this.anchorForBeat(beat).bpm;
  }

  /** The time on the clock a beat starts at. */
  timeOf(beat: number): number {
    const a = this.anchorForBeat(beat);
    return a.time + ((beat - a.beat) * 60) / a.bpm;
  }

  /** The beat (with a fraction) the clock is at `time`. */
  private beatAt(time: number): number {
    let a = this.anchors[0];
    for (const anchor of this.anchors) if (anchor.time <= time) a = anchor;
    return a.beat + ((time - a.time) * a.bpm) / 60;
  }

  /** A new tempo from the first beat not scheduled yet. */
  private retime(bpm: number): void {
    const beat = this.nextClick;
    this.anchors.push({ beat, time: this.timeOf(beat), bpm });
  }

  // --- Passes ---

  private planNext(): Pass | null {
    if (this.endBeat !== null) return null;
    const { plan, settings } = this.options;
    const p = plan();
    const s = settings();
    const range = loopRange(s.loop, s.bars, Math.max(1, p.beatsPerBar), p.totalBeats);
    const last = this.planned.find((pass) => pass.number === this.lastNumber);
    const startBeat = last ? last.endBeat : this.countInBeats;
    const empty = range.to <= range.from || p.chords.length === 0;
    // The run ends after a pass that was the last: Loop off, or nothing left to play.
    if (empty || (last && !range.repeat)) {
      this.endBeat = startBeat;
      return null;
    }
    const pass: Pass = {
      number: this.lastNumber + 1,
      startBeat,
      endBeat: startBeat + (range.to - range.from),
      from: range.from,
      segments: planPass(p.chords, range.from, range.to),
      chords: p.chords,
      perBar: Math.max(1, p.beatsPerBar),
    };
    this.lastNumber = pass.number;
    this.planned.push(pass);
    return pass;
  }

  private passNumbered(number: number): Pass | null {
    while (this.lastNumber < number && this.endBeat === null) this.planNext();
    return this.planned.find((pass) => pass.number === number) ?? null;
  }

  private passAt(beat: number): Pass | null {
    for (;;) {
      const found = this.planned.find((pass) => beat >= pass.startBeat && beat < pass.endBeat);
      if (found) return found;
      if (this.endBeat !== null || !this.planNext()) return null;
    }
  }

  // --- Scheduling ---

  private fill(horizon: number, s: TransportSettings): void {
    // The chords.
    for (;;) {
      const pass = this.passNumbered(this.cursor.pass);
      if (!pass) break;
      const segment = pass.segments[this.cursor.segment];
      if (!segment) {
        this.cursor = { pass: pass.number + 1, segment: 0 };
        continue;
      }
      const beat = pass.startBeat + segment.at;
      const time = this.timeOf(beat);
      if (time >= horizon) break;
      const pitches = pass.chords[segment.chord].pitches;
      if (pitches && pitches.length > 0) {
        const events = chordEvents(pitches, {
          playAs: s.playAs,
          pattern: s.pattern,
          beatSeconds: 60 / this.bpmAt(beat),
          beats: segment.beats,
        });
        this.options.sink.chord(events, time);
      }
      this.cursor.segment += 1;
    }

    // The click: the count-in always, the rest if it is on.
    for (;;) {
      const beat = this.nextClick;
      if (this.endBeat !== null && beat >= this.endBeat) break;
      const time = this.timeOf(beat);
      if (time >= horizon) break;
      let accent: boolean;
      if (beat < this.countInBeats) accent = beat % this.perBar === 0;
      else {
        const pass = this.passAt(beat);
        if (!pass) break;
        accent = (pass.from + beat - pass.startBeat) % pass.perBar === 0;
      }
      if (beat < this.countInBeats || s.click) this.options.sink.click(time, accent);
      this.nextClick += 1;
    }

    // Passes long gone are forgotten; the clicks and the playhead trail the chords by a pass.
    this.planned = this.planned.filter((pass) => pass.number >= this.cursor.pass - 2);
  }

  private report(now: number): void {
    const beat = Math.floor(this.beatAt(now));
    let playhead: Playhead | null = null;
    if (beat >= 0 && beat < this.countInBeats) playhead = { beat, countIn: true };
    else if (beat >= this.countInBeats) {
      const pass = this.planned.find((p) => beat >= p.startBeat && beat < p.endBeat);
      if (pass) playhead = { beat: pass.from + beat - pass.startBeat, countIn: false };
    }
    const key = playhead ? `${playhead.countIn ? 'c' : 'b'}${playhead.beat}` : null;
    if (key === this.shown) return;
    this.shown = key;
    if (playhead) this.options.onplayhead(playhead);
  }
}
