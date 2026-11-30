import { describe, expect, it } from 'vitest';
import {
  fretboardPositions,
  getTuning,
  fretWindow,
  fretWindowFingers,
  scaleNotes,
  threeNotesPerString,
  threeNotesPerStringFingers,
  type Tuning,
} from './theory';

const tuning = (id: string): Tuning => {
  const found = getTuning(id);
  if (!found) throw new Error(`no tuning ${id}`);
  return found;
};

const G = 7;
const gMajor = () => scaleNotes('major', 'G', 'sharps').map((note) => note.pitchClass);

describe('scale positions (WASM)', () => {
  it('gives a fret window in tab order', () => {
    const standard = tuning('guitar-6-standard');
    const window = fretWindow(standard, 24, 0, gMajor(), G, 2, 4);
    // The lowest string (6) first, then by fret.
    expect(window.slice(0, 4).map((p) => [p.string, p.fret])).toEqual([
      [6, 2],
      [6, 3],
      [6, 5],
      [5, 2],
    ]);
    expect(window[1]).toMatchObject({ string: 6, fret: 3, pitchClass: G, interval: '1' });
    // The same positions as the fretboard mapping, filtered to the window.
    const inWindow = fretboardPositions(standard, 24, 0, gMajor(), G).filter(
      (p) => p.fret >= 2 && p.fret < 6,
    );
    const key = (p: { string: number; fret: number }) => `${p.string}/${p.fret}`;
    expect(window.map(key).sort()).toEqual(inWindow.map(key).sort());
  });

  it('generates the 3-notes-per-string patterns', () => {
    const patterns = threeNotesPerString(tuning('guitar-6-standard'), 24, 0, gMajor(), G);
    expect(patterns.map((p) => p.degree)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    const first = patterns[0]?.positions ?? [];
    expect(first).toHaveLength(18);
    expect(first.slice(0, 3).map((p) => [p.string, p.fret])).toEqual([
      [6, 3],
      [6, 5],
      [6, 7],
    ]);
    expect(first.slice(0, 3).map((p) => p.interval)).toEqual(['1', '2', '3']);
    const midi = first.map((p) => p.midi);
    expect(midi).toEqual([...midi].sort((a, b) => a - b));

    // On 12 frets the patterns from C and D don't fit and are left out.
    const short = threeNotesPerString(tuning('guitar-6-standard'), 12, 0, gMajor(), G);
    expect(short.map((p) => p.degree)).toEqual([0, 1, 2, 5, 6]);
  });

  it('gives the fingers of a 3-notes-per-string pattern', () => {
    const standard = tuning('guitar-6-standard');
    const patterns = threeNotesPerString(standard, 24, 0, gMajor(), G);
    // The pattern at the open strings: 0-2-3 on the low E, 1-3-5 on the B string.
    const open = threeNotesPerStringFingers(patterns[5].positions, 0);
    expect(open.map((f) => [f.string, f.fret])).toEqual(
      patterns[5].positions.map((p) => [p.string, p.fret]),
    );
    expect(open.slice(0, 3)).toEqual([
      { string: 6, fret: 0, finger: 0 },
      { string: 6, fret: 2, finger: 2 },
      { string: 6, fret: 3, finger: 3 },
    ]);
    expect(open.filter((f) => f.string === 2).map((f) => f.finger)).toEqual([1, 2, 4]);
    // With a capo, its fret is the open string.
    const capo = threeNotesPerString(standard, 24, 2, gMajor(), G)[6].positions;
    expect(threeNotesPerStringFingers(capo, 2)[0]).toEqual({ string: 6, fret: 2, finger: 0 });
    // Out of reach: no finger, as null.
    const wide = [5, 8, 10].map((fret) => ({ string: 6, fret }));
    expect(threeNotesPerStringFingers(wide, 0).map((f) => f.finger)).toEqual([null, null, null]);
  });

  it('gives the fingers of a fret window', () => {
    const standard = tuning('guitar-6-standard');
    const window = fretWindow(standard, 24, 0, gMajor(), G, 2, 4);
    const fingers = fretWindowFingers(window, 0, 2);
    expect(fingers.map((f) => [f.string, f.fret])).toEqual(window.map((p) => [p.string, p.fret]));
    expect(fingers.map((f) => f.finger)).toEqual(window.map((p) => p.fret - 1));
    // A wide one: the hand at its start reaches five frets.
    const wide = fretWindow(standard, 24, 0, gMajor(), G, 2, 8);
    const low = fretWindowFingers(wide, 0, 2).filter((f) => f.string === 6);
    expect(low.map((f) => [f.fret, f.finger])).toEqual([
      [2, 1],
      [3, 2],
      [5, 4],
      [7, null],
      [8, null],
    ]);
    expect(fretWindowFingers([], 0, 5)).toEqual([]);
    expect(() => fretWindowFingers(window, 300, 2)).toThrow(/out of range/);
    expect(() => threeNotesPerStringFingers([{ string: 6, fret: -1 }], 0)).toThrow(
      /not a list of positions/,
    );
  });

  it('throws on invalid input', () => {
    const standard = tuning('guitar-6-standard');
    expect(() => threeNotesPerString(standard, 30, 0, gMajor(), G)).toThrow(/frets/);
    expect(() => fretWindow(standard, 24, 0, [12], G, 0, 4)).toThrow(/not a pitch class/);
    expect(() => fretWindow(standard, 24, 0, gMajor(), G, 0, 300)).toThrow(/out of range/);
  });
});
