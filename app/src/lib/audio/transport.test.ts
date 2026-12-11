import { describe, expect, it } from 'vitest';
import type { NoteEvent } from './schedule';
import {
  LOOKAHEAD,
  START_LEAD,
  silentSink,
  Transport,
  type Playhead,
  type TransportPlan,
  type TransportSettings,
  type TransportSink,
} from './transport';

/** A sink on a clock the test moves; it records what was started and when. */
class FakeSink implements TransportSink {
  time = 10;
  chords: { at: number; events: readonly NoteEvent[] }[] = [];
  clicks: { at: number; accent: boolean }[] = [];
  stops = 0;
  now() {
    return this.time;
  }
  chord(events: readonly NoteEvent[], at: number) {
    this.chords.push({ at, events });
  }
  click(at: number, accent: boolean) {
    this.clicks.push({ at, accent });
  }
  stop() {
    this.stops += 1;
  }
}

/** Four chords of one bar each in 4/4: 16 beats. */
function plan(chords = 4, perBar = 4): TransportPlan {
  return {
    beatsPerBar: perBar,
    totalBeats: chords * perBar,
    chords: Array.from({ length: chords }, (_, i) => ({
      start: i * perBar,
      beats: perBar,
      pitches: [40 + i, 47 + i, 52 + i],
    })),
  };
}

const SETTINGS: TransportSettings = {
  tempo: 120,
  loop: 'off',
  bars: { from: 1, to: 1 },
  playAs: 'block',
  pattern: 'folk',
  countIn: false,
  click: false,
};

function setup(
  options: { plan?: () => TransportPlan; settings?: Partial<TransportSettings> } = {},
) {
  const sink = new FakeSink();
  const settings = { ...SETTINGS, ...options.settings };
  const heads: (Playhead | null)[] = [];
  let ended = 0;
  const transport = new Transport({
    sink,
    plan: options.plan ?? (() => plan()),
    settings: () => settings,
    onplayhead: (head) => heads.push(head),
    onend: () => (ended += 1),
    timer: () => () => {},
  });
  /** Runs the clock forward by `seconds`, a timer tick every `step` seconds. */
  const run = (seconds: number, step = 0.025) => {
    const until = sink.time + seconds;
    while (sink.time < until - 1e-9) {
      sink.time += step;
      transport.tick();
    }
  };
  return { sink, settings, heads, transport, run, ended: () => ended, t0: sink.time + START_LEAD };
}

/** The time of chord starts: one per chord, not per note. */
const chordTimes = (sink: FakeSink) => sink.chords.map((c) => c.at);

describe('Transport', () => {
  it('starts the first chord after the lead and each next one on its beat', () => {
    const { transport, sink, run, t0 } = setup();
    expect(transport.start()).toBe(true);
    run(10);
    // 120 BPM: a beat is half a second, a bar two seconds.
    expect(chordTimes(sink)).toEqual([0, 1, 2, 3].map((bar) => expect.closeTo(t0 + bar * 2, 9)));
    expect(sink.chords[0].events.map((e) => e.midi)).toEqual([40, 47, 52]);
    expect(sink.chords[3].events.map((e) => e.midi)).toEqual([43, 50, 55]);
  });

  it('schedules ahead of the clock, never further than the lookahead', () => {
    const { transport, sink, t0 } = setup();
    transport.start();
    // Nothing but what falls in the first 0.2 s: the first chord is 0.1 s away.
    expect(sink.chords).toHaveLength(1);
    expect(sink.chords[0].at).toBeCloseTo(t0, 9);
    expect(sink.chords[0].at - sink.time).toBeLessThan(LOOKAHEAD);
    sink.time += 1;
    transport.tick();
    expect(sink.chords).toHaveLength(1);
    sink.time += 0.95;
    transport.tick();
    expect(sink.chords).toHaveLength(2);
  });

  it('plays once with Loop off, then ends by itself', () => {
    const { transport, sink, run, heads, ended } = setup();
    transport.start();
    run(30);
    expect(sink.chords).toHaveLength(4);
    expect(ended()).toBe(1);
    expect(transport.running).toBe(false);
    expect(heads.at(-1)).toBeNull();
    // Beats 0 to 15, once each, in order.
    const beats = heads.filter((h): h is Playhead => h !== null).map((h) => h.beat);
    expect(beats).toEqual(Array.from({ length: 16 }, (_, i) => i));
  });

  it('repeats the whole progression with Loop all, with no drift over five minutes', () => {
    const { transport, sink, run, t0 } = setup({ settings: { loop: 'all', click: true } });
    transport.start();
    // Ticks at uneven intervals, as timers are.
    let n = 0;
    const until = sink.time + 300;
    while (sink.time < until) {
      sink.time += 0.015 + (n++ % 5) * 0.012;
      transport.tick();
    }
    run(0.5);
    const beatSeconds = 0.5;
    // Every chord start is exactly its beat's time, however many times round the loop.
    sink.chords.forEach((chord, i) => {
      const beat = i * 4; // a chord every 4 beats, 16 beats a pass
      expect(chord.at).toBeCloseTo(t0 + beat * beatSeconds, 9);
    });
    expect(sink.chords.length).toBeGreaterThanOrEqual(150);
    sink.clicks.forEach((click, i) => {
      expect(click.at).toBeCloseTo(t0 + i * beatSeconds, 9);
      expect(click.accent).toBe(i % 4 === 0);
    });
    expect(sink.clicks.length).toBeGreaterThanOrEqual(600);
    // Chord i of a pass sounds the notes of chord i % 4.
    expect(sink.chords[5].events[0].midi).toBe(41);
    expect(transport.running).toBe(true);
  });

  it('repeats the chosen bars only, as many times as it runs', () => {
    const { transport, sink, run, t0, heads } = setup({
      settings: { loop: 'bars', bars: { from: 2, to: 3 } },
    });
    transport.start();
    run(17);
    // Bars 2 and 3 are chords 1 and 2; a pass is 8 beats = 4 s.
    expect(sink.chords.slice(0, 6).map((c) => c.events[0].midi)).toEqual([41, 42, 41, 42, 41, 42]);
    expect(sink.chords[1].at - sink.chords[0].at).toBeCloseTo(2, 9);
    expect(sink.chords[2].at).toBeCloseTo(t0 + 4, 9);
    const beats = heads.filter((h): h is Playhead => h !== null).map((h) => h.beat);
    expect(beats.slice(0, 10)).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 4, 5]);
  });

  it('cuts a chord at the loop edges', () => {
    // One chord of 8 beats, then one of 4: bars 2 only is the second half of the first chord.
    const long: TransportPlan = {
      beatsPerBar: 4,
      totalBeats: 12,
      chords: [
        { start: 0, beats: 8, pitches: [40] },
        { start: 8, beats: 4, pitches: [45] },
      ],
    };
    const { transport, sink, run, t0 } = setup({
      plan: () => long,
      settings: { loop: 'bars', bars: { from: 2, to: 2 } },
    });
    transport.start();
    run(5);
    // Each pass is one bar (2 s) of the first chord, starting where the bar starts.
    expect(sink.chords.map((c) => c.events[0].midi)).toEqual([40, 40, 40]);
    expect(sink.chords[1].at).toBeCloseTo(t0 + 2, 9);
    // Its notes are cut at the end of the bar, not at the end of the whole chord.
    expect(sink.chords[0].events[0].duration).toBeCloseTo(2, 9);
  });

  it('counts in one bar of clicks before the chords, with the click off', () => {
    const { transport, sink, run, t0, heads } = setup({ settings: { countIn: true } });
    transport.start();
    run(8);
    expect(sink.clicks.map((c) => c.accent)).toEqual([true, false, false, false]);
    expect(sink.clicks.map((c) => c.at)).toEqual(
      [0, 1, 2, 3].map((n) => expect.closeTo(t0 + n * 0.5, 9)),
    );
    expect(sink.chords[0].at).toBeCloseTo(t0 + 4 * 0.5, 9);
    // The playhead counts in 0 to 3, then plays beat 0.
    const first = heads.filter((h): h is Playhead => h !== null).slice(0, 6);
    expect(first).toEqual([
      { beat: 0, countIn: true },
      { beat: 1, countIn: true },
      { beat: 2, countIn: true },
      { beat: 3, countIn: true },
      { beat: 0, countIn: false },
      { beat: 1, countIn: false },
    ]);
  });

  it('counts in the bar of the time signature', () => {
    const three = plan(2, 3);
    const { transport, sink, run } = setup({ plan: () => three, settings: { countIn: true } });
    transport.start();
    run(10);
    expect(sink.clicks.map((c) => c.accent)).toEqual([true, false, false]);
  });

  it('clicks every beat while the click is on, the first of each bar accented', () => {
    const { transport, sink, run, t0 } = setup({ settings: { click: true } });
    transport.start();
    run(10);
    // 16 beats, then it ends: no click past the last beat.
    expect(sink.clicks).toHaveLength(16);
    expect(sink.clicks[4].accent).toBe(true);
    expect(sink.clicks[5].accent).toBe(false);
    expect(sink.clicks[15].at).toBeCloseTo(t0 + 15 * 0.5, 9);
  });

  it('plays silently of clicks while the click is off', () => {
    const { transport, sink, run } = setup();
    transport.start();
    run(10);
    expect(sink.clicks).toEqual([]);
  });

  it('turns the click on and off while it runs', () => {
    const { transport, sink, run, settings } = setup({ settings: { loop: 'all' } });
    transport.start();
    run(2);
    settings.click = true;
    run(2);
    settings.click = false;
    run(2);
    const times = sink.clicks.map((c) => c.at);
    expect(times.length).toBeGreaterThanOrEqual(4);
    expect(times.length).toBeLessThanOrEqual(5);
    expect(Math.min(...times)).toBeGreaterThan(sink.time - 6);
  });

  it('changes tempo from the first beat not yet scheduled, without a gap or an overlap', () => {
    const { transport, sink, run, settings, t0 } = setup({
      settings: { loop: 'all', click: true },
    });
    transport.start();
    run(3);
    settings.tempo = 60;
    run(10);
    const times = sink.clicks.map((c) => c.at);
    const gaps = times.slice(1).map((t, i) => t - times[i]);
    expect(gaps[0]).toBeCloseTo(0.5, 9);
    expect(gaps.at(-1)).toBeCloseTo(1, 9);
    expect(gaps.every((g) => Math.abs(g - 0.5) < 1e-9 || Math.abs(g - 1) < 1e-9)).toBe(true);
    // The change happens once and early enough: within the lookahead of when it was asked.
    const changed = gaps.findIndex((g) => g > 0.75);
    expect(times[changed]).toBeLessThan(t0 + 3 + LOOKAHEAD + 0.5);
    expect(gaps.filter((g) => g > 0.75).length).toBe(gaps.length - changed);
    // Beat n after the change is exactly one second after the one before: still no drift.
    expect(times.at(-1)! - times[changed]).toBeCloseTo(gaps.length - changed, 9);
  });

  it('reads the progression again at each pass: an edit plays from the next one', () => {
    let current = plan();
    const { transport, sink, run } = setup({
      plan: () => current,
      settings: { loop: 'all' },
    });
    transport.start();
    run(3);
    current = {
      beatsPerBar: 4,
      totalBeats: 8,
      chords: [
        { start: 0, beats: 4, pitches: [60] },
        { start: 4, beats: 4, pitches: [62] },
      ],
    };
    run(16);
    const notes = sink.chords.map((c) => c.events[0].midi);
    // The first pass is the old progression; the next ones are the new.
    expect(notes.slice(0, 4)).toEqual([40, 41, 42, 43]);
    expect(notes.slice(4, 8)).toEqual([60, 62, 60, 62]);
  });

  it('finishes the pass when Loop goes off, then ends', () => {
    const { transport, sink, run, settings, ended } = setup({ settings: { loop: 'all' } });
    transport.start();
    run(5);
    settings.loop = 'off';
    run(30);
    expect(ended()).toBe(1);
    expect(sink.chords).toHaveLength(4);
  });

  it('stop fades everything and takes the playhead away', () => {
    const { transport, sink, run, heads, ended } = setup({ settings: { loop: 'all' } });
    transport.start();
    run(3);
    const count = sink.chords.length;
    transport.stop();
    expect(sink.stops).toBe(1);
    expect(heads.at(-1)).toBeNull();
    expect(transport.running).toBe(false);
    run(10);
    expect(sink.chords).toHaveLength(count);
    expect(ended()).toBe(0);
  });

  it('starts again from the first beat, and stop while stopped does nothing', () => {
    const { transport, sink, run } = setup({ settings: { loop: 'all' } });
    transport.stop();
    expect(sink.stops).toBe(0);
    transport.start();
    run(3);
    transport.stop();
    sink.time += 5;
    transport.start();
    const second = sink.chords.at(-1)!;
    expect(second.at).toBeCloseTo(sink.time + START_LEAD, 9);
    expect(second.events[0].midi).toBe(40);
  });

  it('has nothing to play for no chords', () => {
    const { transport } = setup({ plan: () => plan(0) });
    expect(transport.start()).toBe(false);
    expect(transport.running).toBe(false);
  });

  it('plays a chord with no shape as silence, and goes on', () => {
    const gap = plan();
    const { transport, sink, run } = setup({
      plan: () => ({
        ...gap,
        chords: gap.chords.map((c, i) => (i === 1 ? { ...c, pitches: null } : c)),
      }),
    });
    transport.start();
    run(10);
    expect(sink.chords.map((c) => c.events[0].midi)).toEqual([40, 42, 43]);
  });

  it('plays the way the settings say', () => {
    const { transport, sink, run } = setup({ settings: { playAs: 'arpeggio' } });
    transport.start();
    run(10);
    // A bar of eight eighth-notes, one string at a time.
    expect(sink.chords[0].events).toHaveLength(8);
    expect(sink.chords[0].events.map((e) => e.midi).slice(0, 4)).toEqual([40, 47, 52, 47]);
  });
});

describe('silentSink', () => {
  it('keeps time and does nothing else', () => {
    let clock = 5;
    const sink = silentSink(() => clock);
    expect(sink.now()).toBe(5);
    clock = 6;
    expect(sink.now()).toBe(6);
    expect(() => {
      sink.chord([], 0);
      sink.click(0, true);
      sink.stop();
    }).not.toThrow();
  });
});
