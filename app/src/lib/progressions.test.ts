import { afterEach, describe, expect, it } from 'vitest';
import {
  type ProgressionData,
  formatNashville,
  formatNumeral,
  parallelProgression,
  parseNashville,
  parseNumeral,
  parseProgressions,
  progressionView,
  setUserChords,
  transposeProgression,
  transposeProgressionTo,
  writeProgressions,
} from './theory';

const turnaround: ProgressionData = {
  id: 'turnaround',
  name: 'Turnaround',
  key: 'C major',
  time: '4/4',
  chords: [
    { root: '1', chord: 'maj7', beats: 4, shape: [null, 3, 2, 0, 0, 0] },
    { root: '5/2', chord: 'dom7', beats: 4 },
    { root: '2', chord: 'min7', beats: 2 },
    { root: 'sub', chord: 'dom7', beats: 2, bass: '5' },
    { root: 'Ab', chord: 'major', beats: 4 },
  ],
};

describe('progressions (WASM)', () => {
  afterEach(() => {
    setUserChords('');
  });

  it('shows each chord as a numeral, a Nashville number and a symbol spelled by key', () => {
    const view = progressionView(turnaround, 'sharps', 'standard');
    expect(view.bars).toBe(4);
    expect(view.totalBeats).toBe(16);
    expect(view.chords.map((c) => c.start)).toEqual([0, 4, 8, 10, 12]);
    expect(view.chords.map((c) => c.numeral)).toEqual(['Imaj7', 'V7/ii', 'ii7', 'subV7', '♭VI']);
    expect(view.chords.map((c) => c.nashville)).toEqual(['1maj7', '6⁷', '2m⁷', '♭2⁷/5', '♭6']);
    expect(view.chords.map((c) => c.symbol)).toEqual(['Cmaj7', 'A7', 'Dm7', 'D♭7/G', 'A♭']);
    expect(view.chords[3].root).toEqual({ name: 'D♭', fallback: false });
    expect(view.chords[3].bass).toEqual({ name: 'G', fallback: false });
    expect(view.chords[0].bass).toBeNull();
  });

  it('transposes by semitones and to a tonic, keeping places', () => {
    const up = transposeProgression(turnaround, 3);
    expect(up.key).toBe('Eb major');
    expect(up.chords.map((c) => c.root)).toEqual(['1', '5/2', '2', 'sub', 'Cb']);
    expect(up.chords[0].shape).toBeUndefined();
    expect(progressionView(up, 'sharps', 'standard').chords.map((c) => c.symbol)).toEqual([
      'E♭maj7',
      'C7',
      'Fm7',
      'F♭7/B♭',
      'C♭',
    ]);
    expect(transposeProgressionTo(turnaround, 'D')?.key).toBe('D major');
    expect(transposeProgressionTo(turnaround, 'B##')).toBeUndefined();
  });

  it('switches to the parallel key, keeping degrees', () => {
    const minor = parallelProgression(turnaround, 'minor');
    expect(minor?.key).toBe('C minor');
    expect(minor?.chords.map((c) => [c.root, c.chord])).toEqual([
      ['1', 'min7'],
      ['5/2', 'dom7'],
      ['2', 'min7b5'],
      ['sub', 'dom7'],
      ['Ab', 'major'],
    ]);
    expect(parallelProgression({ ...turnaround, key: 'Dbb major' }, 'minor')).toBeUndefined();
  });

  it('writes progressions.toml and reads it back', () => {
    const text = writeProgressions([turnaround]);
    expect(text).toContain('version = 1');
    expect(text).toContain('[[progression.chord]]');
    const report = parseProgressions(text);
    expect(report.error).toBeNull();
    expect(report.warnings).toEqual([]);
    expect(report.progressions).toEqual([turnaround]);
  });

  it('reports bad files and bad values without throwing', () => {
    expect(parseProgressions('version = 9').error).toMatch(/version 9/);
    expect(parseProgressions('not toml =').error).toMatch(/TOML/);
    const report = parseProgressions(
      'version = 1\n[[progression]]\nid = "x"\nkey = "H major"\n[[progression.chord]]\nroot = "9"\nchord = "major"\n',
    );
    expect(report.progressions).toHaveLength(1);
    expect(report.progressions[0].key).toBe('C major');
    expect(report.progressions[0].chords).toEqual([]);
    expect(report.warnings.map((w) => [w.progression, w.chord])).toEqual([
      [0, null],
      [0, 0],
    ]);
    expect(report.warnings[1].message).toMatch(/^progression 1 \("x"\), chord 1: "9"/);
  });

  it('refuses to write progressions that would not read back', () => {
    expect(() => writeProgressions([turnaround, turnaround])).toThrow(/turnaround/);
    expect(() => writeProgressions([{ ...turnaround, key: 'H major' }])).toThrow(/key/);
    expect(() =>
      writeProgressions([{ ...turnaround, chords: [{ root: '9', chord: 'major', beats: 4 }] }]),
    ).toThrow(/chord 1/);
  });

  it('parses numerals and Nashville numbers, with the position of a bad part', () => {
    expect(parseNumeral('V7/vi')).toEqual({ ok: true, root: '5/6', chordId: 'dom7' });
    expect(parseNumeral('♭VII')).toEqual({ ok: true, root: 'b7', chordId: 'major' });
    expect(parseNumeral('viiø7')).toEqual({ ok: true, root: '7', chordId: 'min7b5' });
    expect(parseNumeral('subV7/ii')).toEqual({ ok: true, root: 'sub/2', chordId: 'dom7' });
    expect(parseNumeral('V7b99')).toMatchObject({ ok: false, position: 1 });
    const bad = parseNumeral('V/viii');
    expect(bad.ok === false && bad.message).toMatch(/"viii"/);

    expect(parseNashville('5⁷')).toEqual({ ok: true, root: '5', chordId: 'dom7' });
    expect(parseNashville('1/3')).toEqual({ ok: true, root: '1', chordId: 'major', bass: '3' });
    expect(parseNashville('8')).toMatchObject({ ok: false, position: 0 });
  });

  it('formats one chord as a numeral or a Nashville number', () => {
    expect(formatNumeral('5/6', 'dom7', 'A minor')).toBe('V7/VI');
    expect(formatNumeral('G#', 'dim7', 'A minor')).toBe('♯vii°7');
    expect(formatNumeral('G#', 'dim7', 'A harmonic minor')).toBe('vii°7');
    expect(formatNashville('6', 'minor', undefined, 'C major')).toBe('6m');
    expect(formatNashville('1', 'major', 'E', 'C major')).toBe('1/3');
    expect(() => formatNumeral('1', 'nope', 'C major')).toThrow(/nope/);
  });

  it('names user chords', () => {
    setUserChords(
      '[[chord]]\nid = "quartal"\nname = "Quartal"\nsymbol = "q"\nintervals = ["1", "4", "b7"]\n',
    );
    expect(parseNumeral('IVq')).toEqual({ ok: true, root: '4', chordId: 'quartal' });
    expect(formatNumeral('4', 'quartal', 'C major')).toBe('IVq');
  });
});
