// The Chords page's neck (ADR-68): the chord's notes from the real WASM core, the chosen shape in
// full and the rest stepped back, and the shape's marked region and label.
import { describe, expect, it } from 'vitest';
import { defaultSettings, type Settings } from '../settings';
import type { ChordVoicing, VoicedString } from '../theory';
import { shapeKey, voicingList } from './list';
import { chordNeckView, scrollToShow, shapeMark } from './neck';

const G7 = { root: 'G', chordId: 'dom7' };

function settingsWith(change: (s: Settings) => void = () => {}): Settings {
  const settings = defaultSettings();
  change(settings);
  return settings;
}

/** One of the core's shapes of `chord`, by its frets (`3,5,3,4,3,3`). */
function coreShape(settings: Settings, chord: typeof G7, frets: string): ChordVoicing {
  const found = voicingList(settings, chord, 500).find((v) => shapeKey(v) === frets);
  if (!found) throw new Error(`no shape ${frets}`);
  return found;
}

/**
 * A shape for the mark's rules, lowest string first: `x 3 x 4 5 3` on as many strings as it
 * has. Only strings and frets matter to the mark.
 */
function shape(frets: string): ChordVoicing {
  const parts = frets.split(' ');
  const strings = parts.map((part, i): VoicedString | null =>
    part === 'x'
      ? null
      : {
          string: parts.length - i,
          fret: Number(part),
          midi: 0,
          pitchClass: 0,
          interval: '1',
          degree: 0,
          finger: null,
        },
  );
  return {
    strings,
    bass: '1',
    omitted: [],
    lowestFret: null,
    span: 0,
    played: strings.filter(Boolean).length,
    barre: null,
    score: 0,
  };
}

const positions = (dots: { string: number; fret: number }[]) =>
  dots.map((d) => `${d.string}:${d.fret}`).sort();

describe('chordNeckView', () => {
  it("shows every note of the chord across the neck, coloured and labelled from the chord's root", () => {
    const view = chordNeckView(settingsWith(), G7, null);
    const byRole = (role: string) =>
      new Set(view.dots.filter((d) => d.role === role).map((d) => d.label));
    expect(byRole('root')).toEqual(new Set(['G']));
    expect(byRole('tone')).toEqual(new Set(['B', 'D', 'F']));
    expect(byRole('dim')).toEqual(new Set());
    // A G is the root here, whatever the Scales page's scale: degree 0. F is the ♭7.
    const degrees = new Map(view.dots.map((d) => [d.label, d.degree]));
    expect(Object.fromEntries(degrees)).toEqual({ G: 0, B: 4, D: 7, F: 10 });
    // Every fret of every string that holds one of the four notes, nothing else: 24 frets and
    // the open string hold each pitch class about twice.
    expect(view.dots.every((d) => d.fret >= 0 && d.fret <= 24)).toBe(true);
    expect(view.dots.length).toBeGreaterThan(40);
    expect(view.mark).toBeNull();
    // Each dot plays its own pitch: G on the low E string's 3rd fret is MIDI 43.
    expect(view.pitches.get('6:3')).toBe(43);
  });

  it("labels the chord's intervals with the interval setting", () => {
    const view = chordNeckView(
      settingsWith((s) => (s.labels = 'intervals')),
      G7,
      null,
    );
    expect(new Set(view.dots.map((d) => d.label))).toEqual(new Set(['1', '3', '5', '♭7']));
  });

  it('shows a chosen shape in full and the other notes in the outside style; unchoosing brings them back', () => {
    const settings = settingsWith();
    const none = chordNeckView(settings, G7, null);
    const barre = coreShape(settings, G7, '3,5,3,4,3,3');
    const chosen = chordNeckView(settings, G7, barre);

    const full = chosen.dots.filter((d) => d.role !== 'dim');
    expect(positions(full)).toEqual(['1:3', '2:3', '3:4', '4:3', '5:5', '6:3']);
    expect(positions(full.filter((d) => d.role === 'root'))).toEqual(['1:3', '6:3']);
    // The same notes are there, only stepped back.
    expect(positions(chosen.dots)).toEqual(positions(none.dots));
    expect(chosen.dots.filter((d) => d.role === 'dim').length).toBe(none.dots.length - 6);
    expect(chosen.mark?.label).toBe('353433, frets 3–5');

    expect(chordNeckView(settings, G7, null)).toEqual(none);
  });

  it('follows the instrument: strings, frets and capo', () => {
    const settings = settingsWith((s) => {
      s.instrument = { kind: 'bass', strings: 4, tuning: 'bass-4-standard', frets: 12, capo: 2 };
    });
    const view = chordNeckView(settings, G7, null);
    expect(view.tuning.notes).toHaveLength(4);
    expect(Math.max(...view.dots.map((d) => d.string))).toBe(4);
    expect(Math.max(...view.dots.map((d) => d.fret))).toBeLessThanOrEqual(12);
    expect(view.capo).toBe(2);
  });
});

describe('shapeMark', () => {
  it("marks a shape's fretted frets on all its strings: 355433, frets 3–5", () => {
    const mark = shapeMark(shape('3 5 5 4 3 3'));
    expect(mark?.label).toBe('355433, frets 3–5');
    expect(mark?.strings).toEqual([
      { string: 1, first: 3, last: 5, notes: [3] },
      { string: 2, first: 3, last: 5, notes: [3] },
      { string: 3, first: 3, last: 5, notes: [4] },
      { string: 4, first: 3, last: 5, notes: [5] },
      { string: 5, first: 3, last: 5, notes: [5] },
      { string: 6, first: 3, last: 5, notes: [3] },
    ]);
  });

  it("carries the core's finger of every sounding note, open strings and none included", () => {
    const settings = settingsWith();
    const c = coreShape(settings, { root: 'C', chordId: 'major' }, 'x,3,2,0,1,0');
    expect(shapeMark(c)?.fingers).toEqual([
      { string: 5, fret: 3, finger: 3 },
      { string: 4, fret: 2, finger: 2 },
      { string: 3, fret: 0, finger: 0 },
      { string: 2, fret: 1, finger: 1 },
      { string: 1, fret: 0, finger: 0 },
    ]);
    const f = coreShape(settings, { root: 'F', chordId: 'major' }, '1,3,3,2,1,1');
    expect(shapeMark(f)?.fingers?.map((n) => n.finger)).toEqual([1, 3, 4, 2, 1, 1]);
    // A note the core gives no finger keeps none: nothing is worked out here.
    expect(shapeMark(shape('x 3 2 0 1 0'))?.fingers?.map((n) => n.finger)).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
    // The neck shows them only with Fingers: the view passes the mark, the look decides.
    const view = chordNeckView(settings, { root: 'C', chordId: 'major' }, c);
    expect(view.mark?.fingers).toHaveLength(5);
  });

  it('leaves open strings outside the region and outer muted strings out', () => {
    const mark = shapeMark(shape('x 3 2 0 1 0'));
    expect(mark?.label).toBe('x32010, frets 1–3');
    expect(mark?.strings).toEqual([
      { string: 1, first: 1, last: 3, notes: [] },
      { string: 2, first: 1, last: 3, notes: [1] },
      { string: 3, first: 1, last: 3, notes: [] },
      { string: 4, first: 1, last: 3, notes: [2] },
      { string: 5, first: 1, last: 3, notes: [3] },
    ]);
  });

  it('keeps inner muted strings inside the region', () => {
    const mark = shapeMark(shape('x 3 x 4 5 x'));
    expect(mark?.strings.map((s) => s.string)).toEqual([2, 3, 4, 5]);
    expect(mark?.strings.find((s) => s.string === 4)).toEqual({
      string: 4,
      first: 3,
      last: 5,
      notes: [],
    });
    expect(mark?.label).toBe('x3x45x, frets 3–5');
  });

  it('names one fret and spaced shapes as players write them', () => {
    expect(shapeMark(shape('x 0 2 2 2 0'))?.label).toBe('x02220, fret 2');
    expect(shapeMark(shape('x 10 12 12 11 x'))?.label).toBe('x 10 12 12 11 x, frets 10–12');
  });

  it('has no mark for a shape of open strings only', () => {
    expect(shapeMark(shape('0 0 0 0 0 0'))).toBeNull();
    // With a capo the capo fret is the open string.
    expect(shapeMark(shape('2 2 2 2'), 2)).toBeNull();
  });

  it('counts the capo fret as open', () => {
    const mark = shapeMark(shape('x 2 4 4 4 2'), 2);
    expect(mark?.label).toBe('x24442, fret 4');
    expect(mark?.strings.map((s) => [s.string, s.first, s.last, s.notes])).toEqual([
      [1, 4, 4, []],
      [2, 4, 4, [4]],
      [3, 4, 4, [4]],
      [4, 4, 4, [4]],
      [5, 4, 4, []],
    ]);
  });

  it('marks every string of a 9-string shape that sounds', () => {
    const mark = shapeMark(shape('x x 7 9 9 8 7 7 x'));
    expect(mark?.strings.map((s) => s.string)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(mark?.label).toBe('xx799877x, frets 7–9');
  });
});

describe('scrollToShow', () => {
  const view = { scrollLeft: 0, width: 400, scrollWidth: 1000 };

  it('leaves a shape in view where it is', () => {
    expect(scrollToShow(view, { left: 100, right: 300 })).toBe(0);
    expect(scrollToShow({ ...view, scrollLeft: 300 }, { left: 350, right: 600 })).toBe(300);
  });

  it('scrolls right to a shape past the view, and left to one before it', () => {
    expect(scrollToShow(view, { left: 600, right: 700 })).toBe(316);
    expect(scrollToShow({ ...view, scrollLeft: 500 }, { left: 200, right: 300 })).toBe(184);
  });

  it('shows the left edge of a shape wider than the view, and stays within the scroll range', () => {
    expect(scrollToShow(view, { left: 500, right: 980 })).toBe(484);
    expect(scrollToShow(view, { left: 900, right: 1000 })).toBe(600);
    expect(scrollToShow({ ...view, scrollLeft: 300 }, { left: 5, right: 60 })).toBe(0);
  });
});
