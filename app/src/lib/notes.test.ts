import { describe, expect, it } from 'vitest';
import {
  type Accidentals,
  type ChordPlace,
  type KeyMode,
  formatInterval,
  formatNote,
  formatNoteName,
  intervalLabel,
  intervalSemitones,
  keyInfo,
  listKeys,
  noteFromParts,
  noteParts,
  parallelKey,
  parseNote,
  pitchClassOf,
  relativeKey,
  spellChordInKey,
  spellInKey,
  spellPitchClass,
} from './theory';

const twelve = (f: (n: number) => string) => Array.from({ length: 12 }, (_, n) => f(n)).join(' ');

describe('notes (WASM)', () => {
  it('splits a note into pitch class and octave and puts it back together', () => {
    expect(noteParts(parseNote('E2'))).toEqual({ pitchClass: 4, octave: 2 });
    expect(noteParts(parseNote('B0'))).toEqual({ pitchClass: 11, octave: 0 });
    expect(noteParts(0)).toEqual({ pitchClass: 0, octave: -1 });
    expect(noteFromParts(4, 2)).toBe(parseNote('E2'));
    expect(noteFromParts(0, 4)).toBe(60);
    for (let midi = 0; midi <= 127; midi++) {
      const { pitchClass, octave } = noteParts(midi);
      expect(noteFromParts(pitchClass, octave)).toBe(midi);
    }
    expect(() => noteParts(128)).toThrow(/not a MIDI note/);
    expect(() => noteFromParts(12, 4)).toThrow(/not a pitch class/);
    expect(() => noteFromParts(8, 9)).toThrow(/outside the MIDI range/);
    expect(() => noteFromParts(0, -2)).toThrow(/outside the MIDI range/);
  });

  it('parses ASCII and Unicode note names to the same pitch class', () => {
    expect(pitchClassOf('C')).toBe(0);
    expect(pitchClassOf('C#')).toBe(1);
    expect(pitchClassOf('C♯')).toBe(1);
    expect(pitchClassOf('Db')).toBe(1);
    expect(pitchClassOf('D♭')).toBe(1);
    expect(pitchClassOf('Ebb')).toBe(pitchClassOf('E𝄫'));
    expect(pitchClassOf('B#')).toBe(0);
  });

  it('formats note names for display, keeping the spelling', () => {
    expect(formatNoteName('db')).toBe('D♭');
    expect(formatNoteName('F#')).toBe('F♯');
    expect(formatNoteName('Fx')).toBe('F𝄪');
  });

  it('spells by the sharp/flat preference, except the root', () => {
    expect(twelve((pc) => spellPitchClass(pc, 'sharps'))).toBe('C C♯ D D♯ E F F♯ G G♯ A A♯ B');
    expect(twelve((pc) => spellPitchClass(pc, 'flats'))).toBe('C D♭ D E♭ E F G♭ G A♭ A B♭ B');
    expect(twelve((pc) => spellPitchClass(pc, 'sharps', 'Db'))).toBe(
      'C D♭ D D♯ E F F♯ G G♯ A A♯ B',
    );
  });

  it('converts notes with octaves to and from MIDI numbers', () => {
    expect(parseNote('E2')).toBe(40);
    expect(parseNote('C4')).toBe(60);
    expect(parseNote('B♭-1')).toBe(10);
    expect(formatNote(61, 'sharps')).toBe('C♯4');
    expect(formatNote(61, 'flats')).toBe('D♭4');
    expect(formatNote(40, 'flats')).toBe('E2');
  });

  it('reads and labels intervals', () => {
    expect(intervalSemitones('b3')).toBe(3);
    expect(intervalSemitones('♯4')).toBe(6);
    expect(intervalSemitones('13')).toBe(21);
    expect(formatInterval('bb7')).toBe('𝄫7');
    expect(formatInterval('#11')).toBe('♯11');
    expect(twelve(intervalLabel)).toBe('1 ♭2 2 ♭3 3 4 ♭5 5 ♭6 6 ♭7 7');
    expect(intervalLabel(13)).toBe('♭9');
  });

  it('throws errors for invalid input instead of panicking', () => {
    expect(() => pitchClassOf('H')).toThrow(/not a note name/);
    expect(() => formatNoteName('C#b')).toThrow(/not a note name/);
    expect(() => spellPitchClass(12, 'sharps')).toThrow(/not a pitch class/);
    expect(() => spellPitchClass(-1, 'sharps')).toThrow(/not a pitch class/);
    expect(() => spellPitchClass(0, 'sharps', 'X')).toThrow(/not a note name/);
    expect(() => spellPitchClass(0, 'natural' as Accidentals)).toThrow(/sharps.*flats/);
    expect(() => parseNote('E')).toThrow(/not a note/);
    expect(() => parseNote('A9')).toThrow(/outside the MIDI range/);
    expect(() => formatNote(128, 'sharps')).toThrow(/not a MIDI note/);
    expect(() => intervalSemitones('b1')).toThrow(/not an interval/);
    expect(() => intervalLabel(128)).toThrow(/not an interval/);
    // The module keeps working after an error.
    expect(pitchClassOf('A')).toBe(9);
  });
});

describe('keys and spelling by key (WASM)', () => {
  it('describes a key: signature, scale on consecutive letters, enharmonic partner', () => {
    expect(keyInfo('Eb major')).toEqual({
      name: 'E♭ major',
      tonic: 'E♭',
      mode: 'major',
      scaleId: 'major',
      signature: { fifths: -3, notes: ['B♭', 'E♭', 'A♭'] },
      scale: ['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D'],
      enharmonic: null,
    });
    expect(keyInfo('F# major').scale).toEqual(['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯']);
    expect(keyInfo('db major').enharmonic).toBe('C♯ major');
    expect(keyInfo('A harmonic minor')).toMatchObject({
      mode: 'harmonic-minor',
      scaleId: 'harmonic-minor',
      signature: { fifths: 0, notes: [] },
      scale: ['A', 'B', 'C', 'D', 'E', 'F', 'G♯'],
    });
    expect(keyInfo('A minor').scaleId).toBe('aeolian');
  });

  it('lists the 15 keys of a mode and finds relative and parallel keys', () => {
    expect(listKeys('major').map((key) => key.replace(' major', ''))).toEqual(
      'C♭ G♭ D♭ A♭ E♭ B♭ F C G D A E B F♯ C♯'.split(' '),
    );
    expect(listKeys('minor')).toHaveLength(15);
    expect(listKeys('minor')[0]).toBe('A♭ minor');
    expect(listKeys('dorian')[7]).toBe('D Dorian');
    expect(relativeKey('C major', 'minor')).toBe('A minor');
    expect(relativeKey('Eb major', 'minor')).toBe('C minor');
    expect(relativeKey('C## major', 'harmonic-minor')).toBeUndefined();
    expect(parallelKey('C major', 'minor')).toBe('C minor');
  });

  it('spells by key, not by the sharp/flat preference', () => {
    const inEb = [3, 5, 7, 8, 10, 0, 2].map((pc) => spellInKey(pc, 'Eb major', 'sharps').name);
    expect(inEb.join(' ')).toBe('E♭ F G A♭ B♭ C D');
    expect(twelve((pc) => spellInKey(pc, 'C major', 'sharps').name)).toBe(
      'C D♭ D E♭ E F F♯ G A♭ A B♭ B',
    );
    expect(spellInKey(6, 'Db major', 'sharps')).toEqual({ name: 'G♭', fallback: false });
    // Past a double sharp the preference names it, flagged.
    expect(spellInKey(8, 'C## major', 'flats')).toEqual({ name: 'A♭', fallback: true });
  });

  it('spells chords from their place in the key', () => {
    const chord = (key: string, place: ChordPlace, labels: string[]) =>
      spellChordInKey(key, place, labels, 'sharps')
        .map((note) => note.name)
        .join(' ');
    const dominant7 = ['1', '3', '5', 'b7'];
    expect(chord('Eb major', { kind: 'degree', degree: '2' }, ['1', 'b3', '5', 'b7'])).toBe(
      'F A♭ C E♭',
    );
    expect(chord('C major', { kind: 'degree', degree: 'b6' }, ['1', '3', '5'])).toBe('A♭ C E♭');
    expect(chord('C major', { kind: 'secondary', degree: '5', target: '2' }, dominant7)).toBe(
      'A C♯ E G',
    );
    expect(chord('Eb major', { kind: 'secondary', degree: '5', target: '2' }, dominant7)).toBe(
      'C E G B♭',
    );
    expect(chord('C major', { kind: 'tritone-substitute', target: '1' }, dominant7)).toBe(
      'D♭ F A♭ C♭',
    );
  });

  it('throws errors for bad keys, places and labels', () => {
    expect(() => keyInfo('C')).toThrow(/not a key/);
    expect(() => keyInfo('B## major')).toThrow(/double sharp or flat/);
    expect(() => listKeys('blues' as KeyMode)).toThrow(/mode must be one of/);
    expect(() => spellInKey(12, 'C major', 'sharps')).toThrow(/not a pitch class/);
    const triad = ['1', '3', '5'];
    expect(() =>
      spellChordInKey('C major', { kind: 'degree', degree: '8' }, triad, 'sharps'),
    ).toThrow(/not a degree/);
    expect(() =>
      spellChordInKey('C major', { kind: 'pivot' } as unknown as ChordPlace, triad, 'sharps'),
    ).toThrow(/not a chord place/);
    expect(() =>
      spellChordInKey('C major', { kind: 'degree', degree: '1' }, ['1', 'b1'], 'sharps'),
    ).toThrow(/not an interval/);
    // The module keeps working after an error.
    expect(keyInfo('G major').signature.fifths).toBe(1);
  });
});
