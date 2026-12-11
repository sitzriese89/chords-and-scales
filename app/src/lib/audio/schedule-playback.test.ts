// The timing of the Progressions page's playback (ADR-87): how a chord is played, which beats a
// pass covers, tap tempo. The running transport is in transport.test.ts.
import { describe, expect, it } from 'vitest';
import { MAX_TEMPO, MIN_TEMPO, PLAY_PATTERNS } from '../settings/schema';
import {
  chordEvents,
  DEFAULT_STRUM_SPREAD,
  loopRange,
  PATTERNS,
  planPass,
  TAP_RESET_SECONDS,
  tapTempo,
} from './schedule';
import { renderClick } from './synth';

// A six-string shape, lowest string first.
const SHAPE = [40, 47, 52, 56, 59, 64];
const BEAT = 0.5;
const base = { pattern: 'folk' as const, beatSeconds: BEAT, beats: 4 };

describe('chordEvents', () => {
  it('plays a block all at once, quieter note by note, until the chord ends', () => {
    const events = chordEvents(SHAPE, { ...base, playAs: 'block' });
    expect(events.map((e) => e.midi)).toEqual(SHAPE);
    expect(events.every((e) => e.at === 0)).toBe(true);
    expect(events[0].velocity).toBeCloseTo(1 / Math.sqrt(6), 9);
    expect(events.every((e) => e.duration === 2)).toBe(true);
  });

  it('strums down, lowest string first, in a few milliseconds', () => {
    const events = chordEvents(SHAPE, { ...base, playAs: 'strum' });
    expect(events.map((e) => e.midi)).toEqual(SHAPE);
    expect(events[1].at).toBeCloseTo(DEFAULT_STRUM_SPREAD, 9);
    expect(events[5].at).toBeCloseTo(5 * DEFAULT_STRUM_SPREAD, 9);
    // A note sounds until the chord ends, counted from its own start.
    expect(events[5].at + events[5].duration!).toBeCloseTo(2, 9);
  });

  it('squeezes a strum into an eighth note at a fast tempo', () => {
    const events = chordEvents(SHAPE, { ...base, playAs: 'strum', beatSeconds: 0.25 });
    expect(events[5].at).toBeLessThan(0.125);
  });

  it('arpeggiates up and back down in eighth notes, one string at a time', () => {
    const events = chordEvents([40, 47, 52], { ...base, playAs: 'arpeggio', beats: 2 });
    // Two beats are four eighths: 0, 1, 2, then back to 1.
    expect(events.map((e) => e.midi)).toEqual([40, 47, 52, 47]);
    expect(events.map((e) => e.at)).toEqual([0, 0.25, 0.5, 0.75]);
  });

  it('arpeggiates one or two strings without a hole', () => {
    expect(chordEvents([40], { ...base, playAs: 'arpeggio', beats: 1 }).map((e) => e.midi)).toEqual(
      [40, 40],
    );
    expect(
      chordEvents([40, 47], { ...base, playAs: 'arpeggio', beats: 2 }).map((e) => e.midi),
    ).toEqual([40, 47, 40, 47]);
  });

  it('cuts a chord at the end of a part beat', () => {
    const events = chordEvents([40, 47, 52], { ...base, playAs: 'arpeggio', beats: 1.5 });
    expect(events).toHaveLength(3);
    expect(events.every((e) => e.at < 1.5 * BEAT)).toBe(true);
  });

  describe('patterns', () => {
    const pattern = (id: (typeof PLAY_PATTERNS)[number], beats = 4) =>
      chordEvents(SHAPE, { ...base, playAs: 'pattern', pattern: id, beats });
    /** The eighth-note steps something starts on. */
    const steps = (events: ReturnType<typeof pattern>) => [
      ...new Set(events.map((e) => Math.floor(e.at / 0.25 + 1e-6))),
    ];

    it('has a name and steps for every setting', () => {
      for (const id of PLAY_PATTERNS) {
        expect(PATTERNS[id].name).toMatch(/\S/);
        expect(PATTERNS[id].steps).toMatch(/^[DUB.]+$/);
      }
    });

    it('plays the down strums of a folk bar on its steps', () => {
      // D . D U . U D U : steps 0, 2, 3, 5, 6, 7 of eight, a step is 0.25 s.
      const events = pattern('folk');
      expect(steps(events)).toEqual([0, 2, 3, 5, 6, 7]);
      // The first stroke is the whole chord, down: six notes.
      expect(events.filter((e) => e.at < 0.25).map((e) => e.midi)).toEqual(SHAPE);
    });

    it('plays an upstroke on the top strings, softer, from the highest down', () => {
      const events = pattern('eighths', 1);
      const up = events.filter((e) => e.at >= 0.25);
      expect(up.map((e) => e.midi)).toEqual([64, 59, 56, 52]);
      expect(Math.max(...up.map((e) => e.velocity))).toBeLessThan(
        Math.min(...events.filter((e) => e.at < 0.25).map((e) => e.velocity)) * 2,
      );
      expect(up[0].velocity).toBeCloseTo(0.7 / Math.sqrt(4), 9);
    });

    it('plays the bass note alone on a bass step, and goes on ringing under the chord', () => {
      const events = pattern('bass-chord', 2);
      const bass = events.filter((e) => e.midi === 40);
      // B . D . B . D .: bass on steps 0 and 2 of four... the cell is 'B.D.' so steps 0, 2.
      expect(events.filter((e) => e.at === 0)).toHaveLength(1);
      expect(events.filter((e) => e.at === 0)[0].midi).toBe(40);
      // The chord (D) is on step 2 = beat 1 and the bass comes again on step 4.
      expect(bass.map((e) => e.at)[0]).toBe(0);
      expect(events.some((e) => e.at >= 0.5 && e.at < 0.6 && e.midi === 52)).toBe(true);
      // The bass note rings until the next bass note, through the chord's strum.
      expect(events[0].duration).toBeCloseTo(1, 9);
    });

    it('cuts a stroke when the next stroke of its kind starts', () => {
      const events = pattern('down', 2);
      // Strokes on beats 0 and 1: the first is cut at 0.5.
      const first = events.filter((e) => e.at < 0.25);
      expect(first[0].at + first[0].duration!).toBeCloseTo(0.5, 9);
      const second = events.filter((e) => e.at >= 0.5);
      expect(second[0].at + second[0].duration!).toBeCloseTo(1, 9);
    });

    it('fits a waltz to three beats', () => {
      const events = pattern('waltz', 3);
      expect(events[0]).toMatchObject({ midi: 40, at: 0 });
      // Steps 0 (bass), 2 and 4 (chord) of six.
      expect(steps(events)).toEqual([0, 2, 4]);
    });

    it('repeats the pattern as long as the chord lasts', () => {
      const long = pattern('folk', 8);
      expect(Math.max(...long.map((e) => e.at))).toBeGreaterThan(2);
      expect(long.every((e) => e.at < 4)).toBe(true);
    });
  });

  it('is empty without notes or without time', () => {
    expect(chordEvents([], { ...base, playAs: 'strum' })).toEqual([]);
    expect(chordEvents(SHAPE, { ...base, playAs: 'strum', beats: 0 })).toEqual([]);
  });

  it('plays a single note in every style', () => {
    for (const playAs of ['block', 'strum', 'arpeggio', 'pattern'] as const) {
      const events = chordEvents([45], { ...base, playAs });
      expect(events.length).toBeGreaterThan(0);
      expect(events.every((e) => e.midi === 45)).toBe(true);
    }
  });
});

describe('loopRange', () => {
  it('plays all of it once with Loop off, and repeats it with All', () => {
    expect(loopRange('off', { from: 2, to: 3 }, 4, 16)).toEqual({ from: 0, to: 16, repeat: false });
    expect(loopRange('all', { from: 2, to: 3 }, 4, 16)).toEqual({ from: 0, to: 16, repeat: true });
  });

  it('turns bars into beats, and repeats them', () => {
    expect(loopRange('bars', { from: 2, to: 3 }, 4, 16)).toEqual({ from: 4, to: 12, repeat: true });
    expect(loopRange('bars', { from: 1, to: 1 }, 3, 12)).toEqual({ from: 0, to: 3, repeat: true });
  });

  it('accepts the bars the wrong way round and keeps them inside the progression', () => {
    expect(loopRange('bars', { from: 3, to: 2 }, 4, 16)).toEqual({ from: 4, to: 12, repeat: true });
    expect(loopRange('bars', { from: 3, to: 40 }, 4, 16)).toEqual({
      from: 8,
      to: 16,
      repeat: true,
    });
    expect(loopRange('bars', { from: 0, to: 0 }, 4, 16)).toEqual({ from: 0, to: 4, repeat: true });
    expect(loopRange('bars', { from: 9, to: 9 }, 4, 16)).toEqual({
      from: 12,
      to: 16,
      repeat: true,
    });
  });

  it('ends a last bar that is not whole where the progression ends', () => {
    expect(loopRange('bars', { from: 2, to: 2 }, 4, 6)).toEqual({ from: 4, to: 6, repeat: true });
  });
});

describe('planPass', () => {
  const chords = [
    { start: 0, beats: 4 },
    { start: 4, beats: 8 },
    { start: 12, beats: 4 },
  ];

  it('lists every chord in place for the whole progression', () => {
    expect(planPass(chords, 0, 16)).toEqual([
      { chord: 0, at: 0, beats: 4 },
      { chord: 1, at: 4, beats: 8 },
      { chord: 2, at: 12, beats: 4 },
    ]);
  });

  it('cuts the chords at the range and counts from its start', () => {
    expect(planPass(chords, 8, 14)).toEqual([
      { chord: 1, at: 0, beats: 4 },
      { chord: 2, at: 4, beats: 2 },
    ]);
  });

  it('is empty for an empty range', () => {
    expect(planPass(chords, 4, 4)).toEqual([]);
    expect(planPass([], 0, 4)).toEqual([]);
  });
});

describe('tapTempo', () => {
  it('needs two taps', () => {
    const first = tapTempo([], 10);
    expect(first).toEqual({ taps: [10], bpm: null });
    expect(tapTempo(first.taps, 10.5).bpm).toBe(120);
  });

  it('averages the gaps of the latest taps', () => {
    let taps: number[] = [];
    let bpm: number | null = null;
    for (const at of [0, 0.5, 1, 1.5, 2.1]) ({ taps, bpm } = tapTempo(taps, at));
    // Gaps 0.5, 0.5, 0.5, 0.6: mean 0.525 s = 114 BPM.
    expect(bpm).toBe(114);
  });

  it('only counts the last few taps', () => {
    let taps: number[] = [];
    let bpm: number | null = null;
    // Slow taps (1 s), then fast ones (0.5 s): the old ones drop out.
    for (const at of [0, 1, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6]) ({ taps, bpm } = tapTempo(taps, at));
    expect(taps.length).toBeLessThanOrEqual(6);
    expect(bpm).toBe(120);
  });

  it('starts again after a pause', () => {
    const slow = tapTempo(tapTempo([], 0).taps, 1);
    expect(slow.bpm).toBe(60);
    const again = tapTempo(slow.taps, 1 + TAP_RESET_SECONDS + 0.5);
    expect(again).toEqual({ taps: [3.5], bpm: null });
  });

  it('keeps the tempo in range', () => {
    expect(tapTempo([0], 0.1).bpm).toBe(MAX_TEMPO);
    expect(tapTempo([0], 1.9).bpm).toBe(MIN_TEMPO);
  });

  it('starts again when time goes backwards', () => {
    expect(tapTempo([5, 5.5], 4)).toEqual({ taps: [4], bpm: null });
  });
});

describe('renderClick', () => {
  it('is a short blip, higher with the accent, silent at its end', () => {
    const plain = renderClick(8000, false);
    const accent = renderClick(8000, true);
    expect(plain.length).toBe(240);
    expect(Math.max(...plain.map(Math.abs))).toBeGreaterThan(0.2);
    expect(Math.abs(plain.at(-1)!)).toBeLessThan(0.01);
    // Counting zero crossings: the accent has more.
    const crossings = (s: Float32Array) => s.filter((v, i) => i > 0 && v * s[i - 1] < 0).length;
    expect(crossings(accent)).toBeGreaterThan(crossings(plain));
  });
});
