import { afterEach, describe, expect, it } from 'vitest';
import {
  type KeyChord,
  type KeyMode,
  borrowedChords,
  borrowedFrom,
  formatNumeral,
  circleOfFifths,
  circlePlace,
  keyChords,
  parentKey,
  pivotChords,
  relatedKeys,
  secondaryDominants,
  setUserChords,
  spellChordInKey,
} from './theory';

/** `numeral tones` per chord: `V7/ii A C♯ E G`. */
const table = (chords: KeyChord[]) =>
  chords.map((chord) => `${chord.numeralText} ${chord.tones.map((t) => t.name).join(' ')}`);

describe('key relationships (WASM)', () => {
  afterEach(() => {
    setUserChords('');
  });

  it('lays out the circle of fifths with both names at six o’clock', () => {
    const tonics = (mode: KeyMode) =>
      circleOfFifths(mode)
        .map((place) => place.map((key) => key.split(' ')[0]).join('/'))
        .join(' ');
    expect(tonics('major')).toBe('C G D A E B F♯/G♭ D♭ A♭ E♭ B♭ F');
    expect(tonics('minor')).toBe('A E B F♯ C♯ G♯ D♯/E♭ B♭ F C G D');
    expect(tonics('locrian')).toBe('B F♯ C♯ G♯ D♯ A♯ E♯/F C G D A E');
    expect(circleOfFifths('major')[6]).toEqual(['F♯ major', 'G♭ major']);
    expect(circlePlace('Db major')).toBe(7);
    expect(circlePlace('C# major')).toBe(7);
    expect(circlePlace('a minor')).toBe(0);
  });

  it('lists related keys and a mode’s parent', () => {
    expect(relatedKeys('C major')).toEqual([
      { relation: 'relative', key: 'A minor' },
      { relation: 'dominant', key: 'G major' },
      { relation: 'dominant-relative', key: 'E minor' },
      { relation: 'subdominant', key: 'F major' },
      { relation: 'subdominant-relative', key: 'D minor' },
      { relation: 'parallel', key: 'C minor' },
    ]);
    expect(relatedKeys('C# major')[1]).toEqual({ relation: 'dominant', key: 'A♭ major' });
    expect(parentKey('C Dorian')).toBe('B♭ major');
    expect(parentKey('B Locrian')).toBe('C major');
  });

  it('gives a key’s chords with numerals, places and chord ids', () => {
    const chords = keyChords('Eb major', 'sevenths');
    expect(table(chords)).toEqual([
      'Imaj7 E♭ G B♭ D',
      'ii7 F A♭ C E♭',
      'iii7 G B♭ D F',
      'IVmaj7 A♭ C E♭ G',
      'V7 B♭ D F A♭',
      'vi7 C E♭ G B♭',
      'viiø7 D F A♭ C',
    ]);
    const ii = chords[1];
    expect(ii.place).toEqual({ kind: 'degree', degree: '2' });
    expect(ii.chordId).toBe('min7');
    expect(ii.numeral).toMatchObject({ number: 2, lowercase: true, seventh: '7', text: 'ii7' });
    expect(ii.target).toBeNull();
    expect(ii.diatonic).toBe(true);
    expect(ii.tones[1]).toEqual({ interval: '♭3', name: 'A♭', pitchClass: 8, fallback: false });
    // The place reads back through spellChordInKey.
    expect(
      spellChordInKey(
        'Eb major',
        ii.place,
        ii.tones.map((t) => t.interval),
        'sharps',
      ).map((note) => note.name),
    ).toEqual(['F', 'A♭', 'C', 'E♭']);
  });

  it('names chords from the current catalog', () => {
    setUserChords(`
[[chord]]
id = "my-minor"
name = "My minor"
symbol = "mymin"
intervals = ["1", "b3", "5"]
`);
    expect(keyChords('C major', 'triads')[1].chordId).toBe('my-minor');
  });

  it('finds pivot chords with their numeral in each key', () => {
    expect(
      pivotChords('C major', 'G major', 'triads').map(
        ({ from, to }) => `${from.numeralText}=${to.numeralText}`,
      ),
    ).toEqual(['I=IV', 'iii=vi', 'V=I', 'vi=ii']);
    const far = pivotChords('B major', 'Cb major', 'triads')[0];
    expect(far.from.tones.map((t) => t.name)).toEqual(['B', 'D♯', 'F♯']);
    expect(far.to.tones.map((t) => t.name)).toEqual(['C♭', 'E♭', 'G♭']);
  });

  it('spells secondary dominants and borrowed chords by their place', () => {
    const secondary = secondaryDominants('C major', 'sevenths', 'flats');
    expect(table(secondary)[0]).toBe('V7/ii A C♯ E G');
    expect(secondary[0].place).toEqual({ kind: 'secondary', degree: '5', target: '2' });
    expect(secondary[0].target?.text).toBe('ii');
    expect(secondary[0].chordId).toBe('dom7');
    expect(secondary[0].diatonic).toBe(false);
    expect(borrowedFrom('C major')).toBe('minor');
    expect(borrowedFrom('A minor')).toBe('major');
    const borrowed = borrowedChords('C major', 'minor', 'triads', 'sharps');
    expect(table(borrowed)).toEqual([
      'i C E♭ G',
      'ii° D F A♭',
      '♭III E♭ G B♭',
      'iv F A♭ C',
      'v G B♭ D',
      '♭VI A♭ C E♭',
      '♭VII B♭ D F',
    ]);
    expect(borrowed[5].place).toEqual({ kind: 'degree', degree: 'b6' });
    expect(borrowed[5].numeral.accidental).toBe(-1);
  });

  it('gives each chord its place as the root of a progression chord', () => {
    const roots = (chords: KeyChord[]) => chords.map((chord) => chord.root);
    expect(roots(keyChords('C major', 'triads'))).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    const borrowed = borrowedChords('C major', 'minor', 'triads', 'flats');
    expect(roots(borrowed)).toContain('b6');
    expect(roots(secondaryDominants('C major', 'sevenths', 'flats'))).toContain('5/2');
    // Root and chord id are what a progression chord is made of: the core reads them back.
    const flatSix = borrowed.find((chord) => chord.numeralText === '♭VI')!;
    expect(formatNumeral(flatSix.root, flatSix.chordId!, 'C major')).toBe('♭VI');
  });

  it('throws on bad input', () => {
    expect(() => keyChords('H major', 'triads')).toThrow();
    expect(() => relatedKeys('C bluesy')).toThrow();
    expect(() => circleOfFifths('blues' as KeyMode)).toThrow(/mode must be one of/);
    expect(() => borrowedChords('C major', 'blues' as KeyMode, 'triads', 'sharps')).toThrow(
      /mode must be one of/,
    );
  });
});
