import { describe, expect, it } from 'vitest';
import { type ProgressionData, analyzeProgression, keysThatFit } from './theory';

function progression(key: string, chords: [string, string][]): ProgressionData {
  return {
    id: 'test',
    name: 'Test',
    key,
    time: '4/4',
    chords: chords.map(([root, chord]) => ({ root, chord, beats: 2 })),
  };
}

describe('harmonic analysis (WASM)', () => {
  it('gives each chord its function, place and why it is outside the key', () => {
    const analysis = analyzeProgression(
      progression('C major', [
        ['1', 'maj7'],
        ['D', 'dom7'],
        ['5', 'dom7'],
        ['1', 'maj7'],
        ['b6', 'major'],
        ['F#', 'major'],
      ]),
    );
    expect(analysis.chords.map((c) => c.function)).toEqual([
      'tonic',
      'dominant',
      'dominant',
      'tonic',
      'subdominant',
      null,
    ]);
    expect(analysis.chords.map((c) => c.numeral)).toEqual([
      'Imaj7',
      'V7/V',
      'V7',
      'Imaj7',
      '♭VI',
      '♯IV',
    ]);
    expect(analysis.chords[1].place).toEqual({ kind: 'secondary', degree: '5', target: '5' });
    expect(analysis.chords[1].target).toBe('5');
    expect(analysis.chords[1].outside).toEqual({ kind: 'secondary' });
    expect(analysis.chords[0].outside).toBeNull();
    expect(analysis.chords[4].outside).toEqual({ kind: 'borrowed', mode: 'minor', key: 'C minor' });
    expect(analysis.chords[5].outside).toEqual({ kind: 'chromatic' });
  });

  it('finds cadences and patterns with the chords and bars they span', () => {
    const analysis = analyzeProgression(
      progression('C major', [
        ['2', 'min7'],
        ['5', 'dom7'],
        ['1', 'maj7'],
        ['Db', 'dom7'],
        ['1', 'major'],
      ]),
    );
    expect(analysis.patterns).toEqual([
      {
        kind: 'two-five-one',
        cadence: false,
        target: '1',
        firstChord: 0,
        lastChord: 2,
        firstBar: 0,
        lastBar: 1,
      },
      {
        kind: 'authentic',
        cadence: true,
        target: '1',
        firstChord: 1,
        lastChord: 2,
        firstBar: 0,
        lastBar: 1,
      },
    ]);
    expect(analysis.chords[3].place).toEqual({ kind: 'tritone-substitute', target: '1' });
    expect(analysis.chords[3].outside).toEqual({ kind: 'tritone-substitute' });
  });

  it('ranks keys that fit chords typed as symbols', () => {
    const fits = keysThatFit(['Am', 'Dm', 'E7', 'Am'], 2);
    expect(fits.map((f) => f.key)).toEqual(['A minor', 'C major']);
    expect(fits[0].diatonic).toEqual([true, true, false, true]);
    expect(fits[0].diatonicCount).toBe(3);
    expect(fits[0].outside).toEqual(['G♯']);
    expect(keysThatFit(['Gb', 'Cb', 'Db'])[0].key).toBe('G♭ major');
    expect(keysThatFit([])).toEqual([]);
    expect(() => keysThatFit(['C', 'Xyz'])).toThrow(/chord 2/);
  });
});
