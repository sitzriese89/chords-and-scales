import { afterEach, describe, expect, it } from 'vitest';
import {
  type CapoOption,
  type ChordVoicing,
  type ProgressionChordData,
  type ProgressionData,
  type Tuning,
  capoOptions,
  getTuning,
  setUserChords,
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

const progression = (key: string, chords: ProgressionChordData[]): ProgressionData => ({
  id: 'test',
  name: 'Test',
  key,
  time: '4/4',
  chords,
});

/** I–V–vi–IV in `key`. */
const pop = (key: string): ProgressionData =>
  progression(key, [
    { root: '1', chord: 'major', beats: 4 },
    { root: '5', chord: 'major', beats: 4 },
    { root: '6', chord: 'minor', beats: 4 },
    { root: '4', chord: 'major', beats: 4 },
  ]);

const guitar = () => tuning('guitar-6-standard');

const at = (options: CapoOption[], capo: number): CapoOption => {
  const found = options.find((option) => option.capo === capo);
  if (!found) throw new Error(`no capo ${capo}`);
  return found;
};

describe('capoOptions (WASM)', () => {
  afterEach(() => {
    setUserChords('');
  });

  it('ranks every capo from 0 to 7, best first', () => {
    const ranked = capoOptions(pop('G major'), guitar(), 22, 'sharps', 'standard');
    expect(ranked.map((option) => option.capo).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    for (let i = 1; i < ranked.length; i++) {
      const [a, b] = [ranked[i - 1], ranked[i]];
      expect(a.missing * 1e6 + a.cost).toBeLessThanOrEqual(b.missing * 1e6 + b.cost);
    }
    const best = ranked[0];
    expect(best.capo).toBe(0);
    expect(best.shapeKey).toBe('G major');
    expect(best.shapes).toEqual(['G', 'D', 'Em', 'C']);
    expect(best.leading.chords.map((chord) => written(chord.voicing))).toEqual([
      '320033',
      'xx0232',
      '022000',
      'x32010',
    ]);
    expect(best.barres).toBe(0);
    expect(best.missing).toBe(0);
    expect(best.openStrings).toBeGreaterThan(0);
    expect(best.widest).toBeGreaterThan(0);
  });

  it('names the shapes as played behind a capo', () => {
    const ranked = capoOptions(pop('Eb major'), guitar(), 22, 'sharps', 'standard');
    expect([1, 3]).toContain(ranked[0].capo);
    const three = at(ranked, 3);
    expect(three.shapeKey).toBe('C major');
    expect(three.shapes).toEqual(['C', 'G', 'Am', 'F']);
    for (const chord of three.leading.chords) {
      for (const string of chord.voicing!.strings) {
        if (string) expect(string.fret).toBeGreaterThanOrEqual(3);
      }
    }
    expect(at(ranked, 0).shapes).toEqual(['E♭', 'B♭', 'Cm', 'A♭']);
    expect(at(ranked, 0).cost).toBeGreaterThan(ranked[0].cost);
  });

  it('names the shapes in the chosen symbol style', () => {
    const jazz = progression('Bb major', [
      { root: '1', chord: 'maj7', beats: 4 },
      { root: '6', chord: 'min7', beats: 4 },
    ]);
    const three = at(capoOptions(jazz, guitar(), 22, 'flats', 'jazz'), 3);
    expect(three.shapes).toEqual(['GΔ7', 'Em7']);
  });

  it('passes the voicing constraints to every capo', () => {
    const ranked = capoOptions(pop('G major'), guitar(), 22, 'sharps', 'standard', {
      mutedStrings: false,
    });
    for (const option of ranked) {
      for (const chord of option.leading.chords) {
        expect(chord.voicing?.played ?? 6).toBe(6);
      }
    }
  });

  it('counts a chord the catalog lacks as missing', () => {
    const odd = pop('G major');
    odd.chords[1].chord = 'no-such-chord';
    for (const option of capoOptions(odd, guitar(), 22, 'sharps', 'standard')) {
      expect(option.missing).toBe(1);
      expect(option.shapes[1]).toBeNull();
      expect(option.leading.chords[1].voicing).toBeNull();
    }
  });

  it('throws for a bad neck or options', () => {
    expect(() => capoOptions(pop('G major'), guitar(), 8, 'sharps', 'standard')).toThrow();
    expect(() =>
      capoOptions(pop('G major'), guitar(), 22, 'sharps', 'standard', { maxSpan: 9 }),
    ).toThrow();
  });

  it('ranks 16 bars at every capo in under 200 ms', () => {
    // 32 chords, two to a bar, 14 of them different: eight Open shapes searches.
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
    for (const id of ['guitar-6-standard', 'bass-5-standard', 'guitar-9-standard']) {
      const neck = tuning(id);
      capoOptions(long, neck, 24, 'flats', 'standard'); // warm up
      const times = Array.from({ length: 3 }, () => {
        const start = performance.now();
        const ranked = capoOptions(long, neck, 24, 'flats', 'standard');
        const took = performance.now() - start;
        expect(ranked).toHaveLength(8);
        return took;
      }).sort((a, b) => a - b);
      // The fastest of three: the cost of the work, not of a busy machine.
      expect(times[0], id).toBeLessThan(200);
    }
  });
});
