import { afterEach, describe, expect, it } from 'vitest';
import {
  type ChordVoicing,
  type ProgressionChordData,
  type ProgressionData,
  type Tuning,
  type VoiceLeading,
  type VoiceLeadingMode,
  getTuning,
  setUserChords,
  voiceLead,
} from './theory';

const tuning = (id: string): Tuning => {
  const found = getTuning(id);
  if (!found) throw new Error(`no tuning ${id}`);
  return found;
};

/** A shape as written, lowest string first: `x32010`. */
const written = (voicing: ChordVoicing | null): string =>
  voicing === null
    ? '-'
    : voicing.strings
        .map((string) =>
          string === null ? 'x' : string.fret < 10 ? `${string.fret}` : `(${string.fret})`,
        )
        .join('');

const shapes = (led: VoiceLeading): string[] => led.chords.map((chord) => written(chord.voicing));

const progression = (key: string, chords: ProgressionChordData[]): ProgressionData => ({
  id: 'test',
  name: 'Test',
  key,
  time: '4/4',
  chords,
});

// I–V–vi–IV in G major.
const pop = progression('G major', [
  { root: '1', chord: 'major', beats: 4 },
  { root: '5', chord: 'major', beats: 4 },
  { root: '6', chord: 'minor', beats: 4 },
  { root: '4', chord: 'major', beats: 4 },
]);

const guitar = () => tuning('guitar-6-standard');

describe('voiceLead (WASM)', () => {
  afterEach(() => {
    setUserChords('');
  });

  it('gives one shape per chord and the change from the one before', () => {
    const led = voiceLead(pop, guitar(), 22, 0);
    expect(led.chords).toHaveLength(4);
    expect(led.window).toBeNull();
    expect(led.chords[0].fromPrevious).toBeNull();
    for (const chord of led.chords) {
      expect(chord.voicing).not.toBeNull();
      expect(chord.locked).toBe(false);
    }
    // G to D share D (pitch class 2).
    const step = led.chords[1].fromPrevious!;
    expect(step.kept).toContain(2);
    expect(step.fretsMoved).toBeGreaterThanOrEqual(0);
    expect(typeof step.cost).toBe('number');
    expect(led.cost).toBeTypeOf('number');
  });

  it('chooses open shapes in Open shapes mode', () => {
    const led = voiceLead(pop, guitar(), 22, 0, { mode: 'open-shapes' });
    expect(shapes(led)).toEqual(['320033', 'xx0232', '022000', 'x32010']);
    expect(led.chords[1].fromPrevious!.held).toContain(4); // the open D string rings on
  });

  it('keeps a locked shape and fits the others around it', () => {
    const pinned = structuredClone(pop);
    pinned.chords[3].shape = [null, null, 10, 12, 13, 12];
    for (const mode of [
      'smoothest',
      'stay-in-position',
      'open-shapes',
      'as-chosen',
    ] as VoiceLeadingMode[]) {
      const led = voiceLead(pinned, guitar(), 22, 0, { mode });
      expect(shapes(led)[3]).toBe('xx(10)(12)(13)(12)');
      expect(led.chords[3].locked).toBe(true);
    }
  });

  it('keeps every shape in one window in Stay in position mode', () => {
    const led = voiceLead(pop, guitar(), 22, 0, { mode: 'stay-in-position', window: 7 });
    expect(led.window).toBe(7);
    for (const chord of led.chords) {
      for (const string of chord.voicing!.strings) {
        if (string && string.fret > 0) {
          expect(string.fret).toBeGreaterThanOrEqual(7);
          expect(string.fret).toBeLessThanOrEqual(11);
        }
      }
    }
  });

  it('passes the voicing constraints to every chord', () => {
    const led = voiceLead(pop, guitar(), 22, 0, { openStrings: false, mutedStrings: false });
    for (const chord of led.chords) {
      expect(chord.voicing!.played).toBe(6);
      expect(chord.voicing!.strings.every((s) => s !== null && s.fret > 0)).toBe(true);
    }
  });

  it('gives no shape to a chord the catalog lacks', () => {
    const odd = structuredClone(pop);
    odd.chords[1].chord = 'no-such-chord';
    const led = voiceLead(odd, guitar(), 22, 0);
    expect(led.chords[1].voicing).toBeNull();
    expect(led.chords[2].fromPrevious).toBeNull();
    expect(led.chords[2].voicing).not.toBeNull();
  });

  it('throws for bad options', () => {
    expect(() => voiceLead(pop, guitar(), 22, 0, { maxSpan: 9 })).toThrow();
    expect(() => voiceLead(pop, guitar(), 22, 3, { mode: 'stay-in-position', window: 2 })).toThrow(
      /window/,
    );
    expect(() =>
      voiceLead(pop, guitar(), 22, 0, { mode: 'loudest' as VoiceLeadingMode }),
    ).toThrow();
  });

  it('voice-leads 16 bars in under 50 ms', () => {
    // 32 chords, two to a bar, 14 of them different: the target of ADR-71.
    const roots = ['1', '6', '2', '5', '3', '6', '2', '5', '4', 'b7', '1', '5/2', '2', 'sub'];
    const ids = ['maj7', 'min7', 'min7', 'dom7', 'min7', 'dom7', 'min9', 'dom9'];
    const long = progression(
      'Bb major',
      Array.from({ length: 32 }, (_, i) => ({
        root: roots[i % roots.length],
        chord: ids[i % ids.length],
        beats: 2,
      })),
    );
    for (const id of [
      'guitar-6-standard',
      'guitar-7-standard',
      'bass-5-standard',
      'guitar-9-standard',
    ]) {
      const neck = tuning(id);
      for (const mode of ['smoothest', 'stay-in-position', 'open-shapes'] as VoiceLeadingMode[]) {
        voiceLead(long, neck, 24, 0, { mode }); // warm up
        const times = Array.from({ length: 3 }, () => {
          const start = performance.now();
          const led = voiceLead(long, neck, 24, 0, { mode });
          const took = performance.now() - start;
          expect(led.chords).toHaveLength(32);
          return took;
        }).sort((a, b) => a - b);
        // The fastest of three: the cost of the work, not of a busy machine.
        expect(times[0], `${id} ${mode}`).toBeLessThan(50);
      }
    }
  });
});
