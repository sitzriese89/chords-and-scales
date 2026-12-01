/**
 * A position on the neck.
 *
 * - `string`: 1-based. String 1 is the highest-pitched string and is drawn at the top; the
 *   lowest-pitched string has the highest number.
 * - `fret`: the absolute fret on the neck. 0 is the open string; with a capo on fret 2 the
 *   lowest playable position is fret 2.
 */
export interface FretPosition {
  string: number;
  fret: number;
}

/**
 * What a dot is; how it is drawn is the neck's look (ADR-61).
 *
 * - `root`: the root, always square (shape, not only colour, sets it apart).
 * - `tone`: any other note, a circle or a tile with rounded corners.
 * - `dim`: a de-emphasized note, outside the position or behind a chord overlay. Its `degree`
 *   says whether it is a root.
 */
export type DotRole = 'root' | 'tone' | 'dim';

/** A note to show on the fretboard. Everything in it is computed by the caller. */
export interface FretboardDot extends FretPosition {
  /** Visible text, already computed by the core (a note name, an interval or ''). */
  label: string;
  role: DotRole;
  /**
   * Semitones above the root, 0–11 (0 = root, 3 = minor third, 7 = fifth). Picks the
   * `--degree-<n>` colour when the look colours by degree.
   */
  degree: number;
}

/** The frets to mark on one string, absolute like a `FretPosition`'s. */
export interface MarkedString {
  string: number;
  first: number;
  last: number;
  /** The frets with a note of the position, all within `first` to `last`. */
  notes: number[];
}

/** The finger that plays a note: 1–4, 0 for an open string, `null` for none. */
export interface FingeredPosition extends FretPosition {
  finger: number | null;
}

/** The position to mark on the neck, computed by the caller. Strings without a run have none. */
export interface MarkedPosition {
  strings: MarkedString[];
  /** Which finger plays which note, for a look that shows it. */
  fingers?: FingeredPosition[];
  /** The text on the bracket: `Pattern 1, frets 5–10`. */
  label: string;
}
