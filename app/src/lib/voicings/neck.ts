/**
 * The Chords page's neck (SPEC §5.3, ADR-68): every note of the chosen chord across the neck,
 * coloured from the chord's root, and the shape chosen in the voicing browser in full with the
 * rest stepped back and its region marked. Positions and pitches come from the core's fretboard
 * mapping (`chordOverlay`) and the shape from the voicing generator; this only decides how each
 * note is drawn and which frets are marked.
 */
import { chordOverlay } from '../chords/overlay';
import type { FretboardDot, MarkedPosition, MarkedString } from '../fretboard';
import { instrumentTuning } from '../instrument/tuning';
import type { Settings } from '../settings';
import { chordNotes, type ChordVoicing, type Tuning } from '../theory';
import { shapeText } from './diagram';
import type { VoicedChord } from './list';

type NeckSettings = Pick<Settings, 'accidentals' | 'labels' | 'instrument'>;

export interface ChordNeckView {
  tuning: Tuning;
  frets: number;
  capo: number;
  /**
   * The chord's notes on the whole neck, the root a square. With a shape chosen, the notes
   * outside it are `dim`, drawn in the look's `outside` style.
   */
  dots: FretboardDot[];
  /** The chosen shape's region (`shapeMark`); `null` without a shape or for open strings only. */
  mark: MarkedPosition | null;
  /** The sounding pitch of every dot (a MIDI number), by `string:fret`, for playing a click. */
  pitches: Map<string, number>;
}

const key = (p: { string: number; fret: number }): string => `${p.string}:${p.fret}`;

/**
 * The neck for `chord` on the instrument in `settings`, with `voicing` chosen or not. Labels are
 * the chord's own (`♭7` of G7), and colours count from its root, so a 3rd has one colour in
 * every chord (ADR-68). A slash chord's bass isn't voiced by its shapes and isn't drawn.
 */
export function chordNeckView(
  settings: NeckSettings,
  chord: VoicedChord,
  voicing: ChordVoicing | null,
): ChordNeckView {
  const tuning = instrumentTuning(settings.instrument);
  const { frets, capo } = settings.instrument;
  const overlay = chordOverlay({
    tuning,
    frets,
    capo,
    labels: settings.labels,
    chord: chordNotes(chord.chordId, chord.root, settings.accidentals),
    scale: null,
  });
  const inShape = new Set(
    (voicing?.strings ?? []).flatMap((note) => (note === null ? [] : [key(note)])),
  );
  const dots = voicing
    ? overlay.dots.map((dot): FretboardDot =>
        inShape.has(key(dot)) ? dot : { ...dot, role: 'dim' },
      )
    : overlay.dots;
  return {
    tuning,
    frets,
    capo,
    dots,
    mark: voicing ? shapeMark(voicing, capo) : null,
    pitches: new Map(overlay.positions.map((p) => [key(p), p.midi])),
  };
}

/**
 * The region of a shape, as the neck marks it in the look's `position` (ADR-68): its fretted
 * frets, from the lowest to the highest, on every string from its lowest sounding string to its
 * highest, muted strings between them included. Open strings (the capo fret, with a capo) are
 * outside it. A shape of open strings only has no region. A shape has one note per string, so
 * ribbons have nothing to blend and show the bracket alone. It carries the core's finger of
 * every sounding note, open strings' 0 included, which the look's *Fingers* shows as on the
 * Scales page (ADR-67, ADR-74).
 *
 * The label is the shape and its frets: `353433, frets 3–5`, `x02220, fret 2`.
 */
export function shapeMark(voicing: ChordVoicing, capo = 0): MarkedPosition | null {
  const sounding = voicing.strings.flatMap((note) => (note === null ? [] : [note]));
  const fretted = sounding.filter((note) => note.fret > capo);
  if (fretted.length === 0) return null;
  const first = Math.min(...fretted.map((note) => note.fret));
  const last = Math.max(...fretted.map((note) => note.fret));
  const highest = Math.min(...sounding.map((note) => note.string));
  const lowest = Math.max(...sounding.map((note) => note.string));
  const strings: MarkedString[] = [];
  for (let string = highest; string <= lowest; string++) {
    const notes = fretted.filter((note) => note.string === string).map((note) => note.fret);
    strings.push({ string, first, last, notes });
  }
  const frets = first === last ? `fret ${first}` : `frets ${first}–${last}`;
  const fingers = sounding.map(({ string, fret, finger }) => ({ string, fret, finger }));
  return { strings, fingers, label: `${shapeText(voicing)}, ${frets}` };
}

/**
 * Where to scroll a neck that scrolls sideways so that `target` (its left and right edge, in the
 * scrolled content's pixels) is in view, `margin` pixels in from the edge where there is room:
 * `scrollLeft` as it is when it is in view already, the target's left edge when it is wider
 * than the view.
 */
export function scrollToShow(
  view: { scrollLeft: number; width: number; scrollWidth: number },
  target: { left: number; right: number },
  margin = 16,
): number {
  const max = Math.max(0, view.scrollWidth - view.width);
  const clamp = (x: number) => Math.min(Math.max(0, x), max);
  const { scrollLeft, width } = view;
  if (target.left >= scrollLeft && target.right <= scrollLeft + width) return scrollLeft;
  if (target.right - target.left + 2 * margin > width || target.left < scrollLeft) {
    return clamp(target.left - margin);
  }
  return clamp(target.right - width + margin);
}
