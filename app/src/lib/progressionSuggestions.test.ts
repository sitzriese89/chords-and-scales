import { describe, expect, it } from 'vitest';
import { type ProgressionData, chordScales, chordSubstitutes, nextChords } from './theory';

function progression(key: string, chords: [string, string][]): ProgressionData {
  return {
    id: 'test',
    name: 'Test',
    key,
    time: '4/4',
    chords: chords.map(([root, chord]) => ({ root, chord, beats: 4 })),
  };
}

describe('progression suggestions (WASM)', () => {
  it('gives substitutes with their reasons and patterns', () => {
    const p = progression('C major', [
      ['2', 'min7'],
      ['5', 'dom7'],
      ['1', 'maj7'],
    ]);
    const subs = chordSubstitutes(p, 1);
    expect(subs.map((s) => s.kind)).toEqual([
      'tritone',
      'same-function',
      'two-five',
      'backdoor',
      'backdoor',
      'altered',
    ]);
    const tritone = subs[0];
    expect(tritone.chords).toEqual([
      {
        chord: { root: 'sub', chord: 'dom7', beats: 4 },
        numeral: 'subV7',
        function: 'dominant',
        outside: { kind: 'tritone-substitute' },
      },
    ]);
    expect(tritone.tag).toBe('jazzy');
    expect(tritone.reason).toMatch(/^Tritone substitute/);
    const split = subs[2];
    expect(split.chords.map((c) => [c.numeral, c.chord.beats])).toEqual([
      ['ii7', 2],
      ['V7', 2],
    ]);
    expect(split.patterns).toEqual(['two-five-one', 'authentic']);
    expect(subs[4].chords[0].numeral).toBe('♭VII7');
    expect(subs[4].patterns).toEqual(['backdoor']);
  });

  it('reads a typed chord as the analysis does', () => {
    const p = progression('C major', [
      ['D', 'dom7'],
      ['5', 'major'],
    ]);
    expect(chordSubstitutes(p, 0)[0].chords[0].numeral).toBe('subV7/V');
    expect(nextChords(p, 0).map((n) => [n.chord.numeral, n.patterns])).toEqual([
      ['V7', ['secondary-resolution', 'half']],
    ]);
  });

  it('gives next chords with the cadences they make', () => {
    const p = progression('C major', [
      ['2', 'min7'],
      ['5', 'dom7'],
    ]);
    const next = nextChords(p, 1);
    expect(next.map((n) => n.chord.numeral)).toEqual(['Imaj7', 'vi7']);
    expect(next[0].patterns).toEqual(['two-five-one', 'authentic']);
    expect(next[1].patterns).toEqual(['deceptive']);
    expect(next[0].chord.chord).toEqual({ root: '1', chord: 'maj7', beats: 4 });
    expect(next[0].chord.function).toBe('tonic');
    expect(next[0].chord.outside).toBeNull();
  });

  it('ranks chord-scales', () => {
    const p = progression('C major', [
      ['5/6', 'dom7'],
      ['6', 'minor'],
      ['5', 'dom7'],
    ]);
    const [first] = chordScales(p, 0, 'sharps', 1);
    expect(first).toEqual({
      scaleId: 'phrygian-dominant',
      name: first.name,
      root: 'E',
      rootPitchClass: 4,
      notes: ['E', 'F', 'G♯', 'A', 'B', 'C', 'D'],
      outside: ['G♯'],
    });
    expect(chordScales(p, 2, 'sharps').map((s) => s.scaleId)[0]).toBe('mixolydian');
    expect(chordScales(p, 2, 'sharps').length).toBeLessThanOrEqual(6);
  });

  it('throws for a chord that is not there', () => {
    const p = progression('C major', [['1', 'major']]);
    expect(() => chordSubstitutes(p, 1)).toThrow(/no chord 1/);
    expect(() => nextChords(p, 3)).toThrow(/no chord 3/);
    expect(() => chordScales(p, 1, 'flats')).toThrow(/no chord 1/);
  });
});
