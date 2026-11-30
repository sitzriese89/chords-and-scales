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

export interface NeckLook {
  noteColors: (typeof NOTE_COLORS)[number];
  notes: (typeof NOTE_SHAPES)[number];
  outside: (typeof OUTSIDE_STYLES)[number];
  board: (typeof BOARDS)[number];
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
});

/** The look of a new `settings.toml`. */
export const DEFAULT_LOOK: Readonly<NeckLook> = Object.freeze({
  noteColors: 'degree',
  notes: 'dots',
  outside: 'rings',
  board: 'polished',
});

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
