/**
 * How a neck is drawn, part by part (ADR-61): independent choices, set in ⚙ Settings, saved as
 * the `[neck]` table and passed to `Fretboard` as one object. A look chooses styles; the colours
 * come from the theme (ADR-40).
 *
 * To add a choice: its values and key here, its value in `CLASSIC_LOOK` and `DEFAULT_LOOK`, one
 * line each in `readNeckLook` and `neckLookDoc` (`settings/schema.ts`), and its control in
 * `shell/NeckLookSettings.svelte`. The settings and the sheet's snapshots follow.
 */

/** Notes coloured by their degree (`--degree-<n>`), or plain (`--fretboard-dot`/`-root`). */
export const NOTE_COLORS = ['degree', 'plain'] as const;
/** Notes as dots, or as tiles that fill their fret space. */
export const NOTE_SHAPES = ['dots', 'tiles'] as const;
/**
 * Notes outside the position (`dim` dots): hollow rings in the note's colour, small filled
 * points, tints of it with the note's label, or grey rings.
 */
export const OUTSIDE_STYLES = ['rings', 'points', 'labels', 'grey'] as const;

/**
 * The board behind the notes: shaded with block inlays, heavier wires and wound strings; flat
 * and light with the marked frets as columns; or flat with inlay dots.
 */
export const BOARDS = ['polished', 'clean', 'classic'] as const;

/**
 * How the position to play is marked: a tinted outline around it; a band along each string that
 * blends between the notes' colours; only the bracket above the neck; the outline with a veil
 * over the rest of the neck; each note's finger, as a number and a tint of its fret space; or not
 * at all. All but the last have the bracket. `Fretboard` marks only what its caller passes as
 * `mark`.
 */
export const POSITION_MARKS = [
  'shape',
  'ribbons',
  'bracket',
  'spotlight',
  'fingers',
  'none',
] as const;

export interface NeckLook {
  noteColors: (typeof NOTE_COLORS)[number];
  notes: (typeof NOTE_SHAPES)[number];
  outside: (typeof OUTSIDE_STYLES)[number];
  board: (typeof BOARDS)[number];
  position: (typeof POSITION_MARKS)[number];
}

/**
 * The neck as it was before looks (ADR-56): what `Fretboard` draws without a look, and what an
 * item of the sheet that stores none, or not every key, is drawn with.
 */
export const CLASSIC_LOOK: Readonly<NeckLook> = Object.freeze({
  noteColors: 'plain',
  notes: 'dots',
  outside: 'grey',
  board: 'classic',
  position: 'none',
});

/** The look of a new `settings.toml`. */
export const DEFAULT_LOOK: Readonly<NeckLook> = Object.freeze({
  noteColors: 'degree',
  notes: 'dots',
  outside: 'rings',
  board: 'polished',
  position: 'shape',
});

// Fallbacks for the degree palette until the theme defines it (ADR-11).
const DEGREE_FALLBACKS = [
  '#c0392b',
  '#7d3c98',
  '#d35400',
  '#1f618d',
  '#1e8449',
  '#9a7d0a',
  '#6c3483',
  '#117a65',
  '#a04000',
  '#2874a6',
  '#7e5109',
  '#922b21',
];

/** The colour of a note `degree` semitones above the root (0–11): its `--degree-<n>` token. */
export function degreeColor(degree: number): string {
  const n = ((Math.round(degree) % 12) + 12) % 12;
  return `var(--degree-${n}, ${DEGREE_FALLBACKS[n]})`;
}

/** Whether `look` is the classic one in every part. */
export function isClassic(look: NeckLook): boolean {
  return (Object.keys(CLASSIC_LOOK) as (keyof NeckLook)[]).every(
    (key) => look[key] === CLASSIC_LOOK[key],
  );
}

/**
 * The opacity of a `labels` note's colour over the wood. Low enough for its label
 * (`TINT_LABEL_TOKEN`) to keep 4.5:1 in every built-in scheme (`look.test.ts`); the outline
 * carries most of the colour.
 */
export const OUTSIDE_TINT = 0.09;
/** The colour token of a `labels` note's label. */
export const TINT_LABEL_TOKEN = '--fretboard-nut';

/**
 * The opacity of a marked fret's inlay colour over the wood, by board: low enough for the
 * strings that cross it to keep 3:1 in every built-in scheme (`look.test.ts`).
 */
export const INLAY_OPACITY = {
  polished: { single: 0.55, double: 0.85 },
  clean: { single: 0.35, double: 0.65 },
} as const;

/**
 * The opacity of a mark's tint (`--fretboard-focus`) over the board. Low enough for the strings on
 * it to keep 3:1, and the wires and the outline 2.5:1, in every built-in scheme (`mark.test.ts`);
 * the outline carries the mark.
 */
export const MARK_TINT = 0.1;
/**
 * The opacity of the veil over the neck around a spotlit position. A coloured note under it keeps
 * 1.5:1 in every built-in scheme (`mark.test.ts`); grey rings have just that and stay above it.
 */
export const VEIL_OPACITY = 0.55;
/** The opacity of a ribbon's colours over the wood. */
export const RIBBON_OPACITY = 0.5;
/**
 * The opacity of a fret space's tint (`--fretboard-focus`) for fingers 1 to 4. Nothing drawn in a
 * theme colour touches it (ADR-67), so the steps are as strong as they need to be to be told apart
 * (`fingers.test.ts`).
 */
export const FINGER_TINTS = [0.12, 0.24, 0.36, 0.48] as const;
