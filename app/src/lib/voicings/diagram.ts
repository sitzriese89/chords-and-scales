/**
 * Where a chord diagram draws a voicing (ADR-37, ADR-49, ADR-60): which frets the window shows, what
 * its starting edge is, and the x of every fret and the y of every string. The diagram lies
 * like the neck: strings run across, the lowest at the bottom, the nut (or capo) on the left
 * and the frets counting up to the right; left-handed it is mirrored, the nut on the right.
 * In the neck's look (ADR-68, ADR-70) it also places the board's marked frets, the notes' tiles
 * and the open strings' rings.
 * Geometry only: the voicing, its frets and its labels come from the core (`chordVoicings`,
 * ADR-35).
 */
import { inlayFrets } from '../fretboard/geometry';
import type { NeckLook } from '../fretboard/look';
import type { ChordVoicing, VoicingBarre } from '../theory';

/** Fret columns a diagram shows at least. */
export const MIN_FRETS = 4;
/** Space between two strings. */
export const STRING_GAP = 18;
/** Width of one fret column. */
export const FRET_WIDTH = 24;
/** Room on the nut's side for the muted and open markers. */
export const NUT_SIDE = 22;
/** Room past the last fret. */
export const END_SIDE = 6;
/** Room above the highest string. */
export const TOP = 10;
/** Room below the lowest string, for the lowest fret's number. */
export const BOTTOM = 24;
/** Radius of a dot. */
export const DOT_RADIUS = 7.5;
/**
 * Width of a barre's bar: under a quarter of a dot and thinner than the nut, so it joins its
 * dots without hiding them and isn't taken for a second nut (ADR-60).
 */
export const BARRE_WIDTH = 3.5;
/** How far the muted and open markers' centres sit from the starting edge's wire. */
export const MARKER_OFFSET = 10;
/** Half the width of a muted or open marker. */
export const MARKER_RADIUS = 3.5;
/**
 * Room on the nut's side when open strings are notes (ADR-70): a ring as large as a dot, with its
 * wood edge, clear of the nut.
 */
export const OPEN_NOTE_SIDE = 24;
/** How far an open string's note, and a ×, sits from the starting edge's wire then. */
export const OPEN_NOTE_OFFSET = 14;
/** Radius of an open string's ring, to the middle of its stroke: a dot's size outside. */
export const OPEN_NOTE_RADIUS = 6.6;
/** Width of an open string's ring. */
export const OPEN_NOTE_STROKE = 1.8;
/** The wood around every note, and on both sides of a barre, of a diagram in a look. */
export const NOTE_EDGE = 1.5;
/** A tile's room from the wires of its column, and from the next string's space. */
export const TILE_PAD_X = 2.5;
export const TILE_PAD_Y = 2;
/** The rounding of a tile that isn't the root's, whose corners are square. */
export const TILE_RX = 4;
/** From a root tile's edge to its inner outline. */
export const TILE_INNER = 2.25;

/** What the diagram's starting edge (left, or right when left-handed) is. */
export type DiagramStart = 'nut' | 'capo' | 'fret';

export interface DiagramWindow {
  /** The fret of the first column (absolute, ADR-18). */
  firstFret: number;
  /** How many fret columns are drawn. */
  frets: number;
  /**
   * `nut`: the window starts at the nut. `capo`: it starts at the capo, which plays the nut's
   * part. `fret`: it starts higher up the neck.
   */
  start: DiagramStart;
  /** The fret under the first column, written as `fretLabel` (`3fr`); `null` at the nut. */
  label: number | null;
  /**
   * Whether open strings are drawn as notes, rings in their colour with their label (ADR-70),
   * which take more room beside the starting edge; else as ○.
   */
  openNotes: boolean;
}

/**
 * Whether `look` draws a diagram as before looks (ADR-68): plain colours, dots and the classic
 * board. The look's other parts (the notes outside a position, how it is marked) are the neck's;
 * a diagram has neither.
 */
export function isPlainDiagram(look: NeckLook | undefined): boolean {
  return (
    look === undefined ||
    (look.noteColors === 'plain' && look.notes === 'dots' && look.board === 'classic')
  );
}

/** Whether `look` draws open strings as notes: with degree colours (ADR-68). */
export function hasOpenNotes(look: NeckLook | undefined): boolean {
  return look?.noteColors === 'degree';
}

/**
 * The fret window for `voicing` on a neck with a capo on `capo` (0 = none), in `look`. A shape
 * whose fretted notes all lie within `MIN_FRETS` frets of the nut (or the capo) is drawn from
 * there; any other starts at its lowest fretted fret, numbered. Frets keep their numbers with a
 * capo, so the first fret above the capo is numbered too.
 */
export function diagramWindow(voicing: ChordVoicing, capo = 0, look?: NeckLook): DiagramWindow {
  const openNotes = hasOpenNotes(look);
  const fretted = voicing.strings.flatMap((s) => (s !== null && s.fret > capo ? [s.fret] : []));
  const lowest = fretted.length > 0 ? Math.min(...fretted) : capo + 1;
  const highest = fretted.length > 0 ? Math.max(...fretted) : capo + 1;
  if (highest <= capo + MIN_FRETS) {
    return {
      firstFret: capo + 1,
      frets: MIN_FRETS,
      start: capo === 0 ? 'nut' : 'capo',
      label: capo === 0 ? null : capo + 1,
      openNotes,
    };
  }
  return {
    firstFret: lowest,
    frets: Math.max(MIN_FRETS, highest - lowest + 1),
    start: 'fret',
    label: lowest,
    openNotes,
  };
}

/** The room beside the starting edge: more when open strings are notes. */
export function nutSide(openNotes: boolean): number {
  return openNotes ? OPEN_NOTE_SIDE : NUT_SIDE;
}

/**
 * The size of a diagram for `strings` strings and `frets` fret columns; a little wider when its
 * open strings are notes.
 */
export function diagramSize(
  strings: number,
  frets: number,
  openNotes = false,
): { width: number; height: number } {
  return {
    width: nutSide(openNotes) + frets * FRET_WIDTH + END_SIDE,
    height: TOP + (strings - 1) * STRING_GAP + BOTTOM,
  };
}

/**
 * The y of a string, by its index in the voicing (0 = the lowest string): the lowest string at
 * the bottom and the highest at the top, as the neck draws them. Not mirrored left-handed.
 */
export function stringY(index: number, strings: number): number {
  return TOP + (strings - 1 - index) * STRING_GAP;
}

/** Right-handed x to drawn x: left-handed the diagram is mirrored, the nut on the right. */
function mirror(x: number, window: DiagramWindow, leftHanded: boolean): number {
  return leftHanded ? diagramSize(1, window.frets, window.openNotes).width - x : x;
}

/**
 * The x of the wire at the start of fret column `column` (0 = the nut, capo or first fret's
 * edge; `window.frets` = the far end).
 */
export function wireX(column: number, window: DiagramWindow, leftHanded: boolean): number {
  return mirror(nutSide(window.openNotes) + column * FRET_WIDTH, window, leftHanded);
}

/** The x of the middle of a fret's column. */
export function fretX(fret: number, window: DiagramWindow, leftHanded: boolean): number {
  return mirror(
    nutSide(window.openNotes) + (fret - window.firstFret + 0.5) * FRET_WIDTH,
    window,
    leftHanded,
  );
}

/**
 * The x of the muted and open markers: at the strings' end, just beyond the starting edge (the
 * nut, the capo or the first fret's wire). Open strings' notes, where they are drawn, sit there
 * too, a little further out.
 */
export function markerX(window: DiagramWindow, leftHanded: boolean): number {
  const offset = window.openNotes ? OPEN_NOTE_OFFSET : MARKER_OFFSET;
  return mirror(nutSide(window.openNotes) - offset, window, leftHanded);
}

/** What the first column's fret number says: the fret, marked as one (`3fr`, ADR-60). */
export function fretLabel(fret: number): string {
  return `${fret}fr`;
}

/**
 * Where a barre's bar goes: upright in its fret's column, from the middle of its highest
 * string to the middle of its lowest, a narrow bar its dots sit on (ADR-60).
 */
export function barreRect(
  barre: VoicingBarre,
  strings: number,
  window: DiagramWindow,
  leftHanded: boolean,
): { x: number; y: number; width: number; height: number } {
  const ys = [barre.lowestString, barre.highestString].map((s) =>
    stringY(stringIndex(s, strings), strings),
  );
  return {
    x: fretX(barre.fret, window, leftHanded) - BARRE_WIDTH / 2,
    y: Math.min(...ys),
    width: BARRE_WIDTH,
    height: Math.abs(ys[1] - ys[0]),
  };
}

/**
 * The board's top and bottom edge. Before looks it ends at the outer strings; in a look
 * (`framed`) it reaches half a string's space beyond them, so every note and its edge lie on the
 * wood.
 */
export function boardEdges(strings: number, framed: boolean): { top: number; bottom: number } {
  const pad = framed ? STRING_GAP / 2 : 0;
  return { top: stringY(strings - 1, strings) - pad, bottom: stringY(0, strings) + pad };
}

/**
 * The y of the lowest fret's number: under the lowest string, below its column, and below the
 * board where that reaches past the string.
 */
export function labelY(strings: number, framed = false): number {
  return framed ? boardEdges(strings, true).bottom + 8 : stringY(0, strings) + DOT_RADIUS + 8;
}

/** A marked fret in the window (3, 5, 7, 9, 12 and their octaves; 12 and 24 double). */
export interface DiagramInlay {
  fret: number;
  double: boolean;
  /** The column's left edge and width, between its wires. */
  x: number;
  width: number;
}

/**
 * The marked frets the window shows, by absolute fret (ADR-18), as on the neck: a shape on the
 * 5th fret has the 5th fret's inlay, with a capo too.
 */
export function diagramInlays(window: DiagramWindow, leftHanded: boolean): DiagramInlay[] {
  const last = window.firstFret + window.frets - 1;
  return inlayFrets(last)
    .filter(({ fret }) => fret >= window.firstFret)
    .map(({ fret, double }) => {
      const column = fret - window.firstFret;
      const [a, b] = [wireX(column, window, leftHanded), wireX(column + 1, window, leftHanded)];
      return { fret, double, x: Math.min(a, b), width: Math.abs(b - a) };
    });
}

/** Room between a clean board's column and the wires beside it, so these stay on the wood. */
const COLUMN_INSET = 2;
/** A polished board's block: its part of the column, its inset from the board's edges, slant. */
const BLOCK_WIDTH = 0.5;
const BLOCK_INSET = 0.2;
const BLOCK_SLANT = 3;

/** A marked fret's column on the clean board: its fret column between the wires. */
export function inlayColumn(inlay: DiagramInlay): { x: number; width: number } {
  return { x: inlay.x + COLUMN_INSET, width: inlay.width - 2 * COLUMN_INSET };
}

/**
 * A marked fret's block on the polished board, as a path, as the neck draws it: half its column,
 * well inside the board, its long side towards the nut.
 */
export function inlayBlock(
  inlay: DiagramInlay,
  board: { top: number; bottom: number },
  leftHanded: boolean,
): string {
  const middle = inlay.x + inlay.width / 2;
  const half = ((leftHanded ? 1 : -1) * inlay.width * BLOCK_WIDTH) / 2;
  const [near, far] = [middle + half, middle - half];
  const height = board.bottom - board.top;
  const top = board.top + height * BLOCK_INSET;
  const bottom = board.bottom - height * BLOCK_INSET;
  const corners = [
    [near, top],
    [far, top + BLOCK_SLANT],
    [far, bottom - BLOCK_SLANT],
    [near, bottom],
  ];
  return `M${corners.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L')}Z`;
}

/** A note's outline in a diagram: a circle, or a rectangle (a root's square, a tile). */
export type DiagramShape =
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx: number };

/**
 * The outline of a fretted note at (`cx`, `cy`): a dot, a square for the root, as ever; or a
 * tile that fills its fret column between the wires, square-cornered for the root.
 */
export function noteShape(cx: number, cy: number, root: boolean, tiles: boolean): DiagramShape {
  if (tiles) {
    const [w, h] = [FRET_WIDTH - 2 * TILE_PAD_X, STRING_GAP - 2 * TILE_PAD_Y];
    return {
      kind: 'rect',
      x: cx - w / 2,
      y: cy - h / 2,
      width: w,
      height: h,
      rx: root ? 0 : TILE_RX,
    };
  }
  const r = DOT_RADIUS;
  return root
    ? { kind: 'rect', x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, rx: 1.5 }
    : { kind: 'circle', cx, cy, r };
}

/** An open string's ring, to the middle of its stroke, at (`cx`, `cy`): square for the root. */
export function openNoteShape(cx: number, cy: number, root: boolean): DiagramShape {
  const r = OPEN_NOTE_RADIUS;
  return root
    ? { kind: 'rect', x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, rx: 1 }
    : { kind: 'circle', cx, cy, r };
}

/** `shape` with `by` more on every side (less, if negative); square corners stay square. */
export function growShape(shape: DiagramShape, by: number): DiagramShape {
  if (shape.kind === 'circle') return { ...shape, r: shape.r + by };
  return {
    kind: 'rect',
    x: shape.x - by,
    y: shape.y - by,
    width: shape.width + 2 * by,
    height: shape.height + 2 * by,
    rx: shape.rx > 0 ? Math.max(0, shape.rx + by) : 0,
  };
}

/**
 * A finger's badge on a diagram (ADR-74): the radius of its disc and the width of its outline,
 * so that it is `FINGER_SIZE` from its centre to its outer edge.
 */
export const FINGER_RADIUS = 3.9;
export const FINGER_OUTLINE = 0.7;
export const FINGER_SIZE = FINGER_RADIUS + FINGER_OUTLINE / 2;
/** Board kept free between a badge and the wood edge of a note on the next fret. */
const FINGER_GAP = 0.75;

/** Whether `look` shows the fingers that play a shape: the *Fingers* mark (ADR-67, ADR-74). */
export function showsFingers(look: NeckLook | undefined): boolean {
  return look?.position === 'fingers';
}

/**
 * The centre of the finger badge of the fretted note at (`cx`, `cy`): at its upper corner away
 * from the starting edge (the nut, mirrored when left-handed), its top on the middle between its
 * string and the one above, over the fret wire beside it but clear of a note on the next fret and
 * its edge. So it covers neither a neighbouring note nor the note's own label; it does cover a
 * little of the note's rim, as on the neck (ADR-67).
 */
export function fingerBadge(cx: number, cy: number, leftHanded: boolean): { x: number; y: number } {
  const offset = FRET_WIDTH - (DOT_RADIUS + NOTE_EDGE) - FINGER_SIZE - FINGER_GAP;
  return { x: cx + (leftHanded ? -offset : offset), y: cy - STRING_GAP / 2 + FINGER_SIZE };
}

/**
 * The fingering of a shape as it is said, lowest string first: `x 3 2 0 1 0` (`x` muted, `0`
 * open). `null` when a played note has no finger: a shape too wide for the hand has no fingering
 * (ADR-69), and nothing is guessed.
 */
export function fingerText(voicing: ChordVoicing): string | null {
  const parts = voicing.strings.map((s) =>
    s === null ? 'x' : s.finger === null ? null : String(s.finger),
  );
  return parts.every((part) => part !== null) ? parts.join(' ') : null;
}

/** A voicing's index in `strings` for a fretboard string number (1 = the highest). */
export function stringIndex(string: number, strings: number): number {
  return strings - string;
}

/**
 * A shape as players write it, lowest string first, `x` for a muted string: `x32010`; with a
 * fret of 10 or more, spaced: `x 10 12 12 11 x`. A `separator` joins the strings instead
 * (`x,3,2,0,1,0`). The voicing list names its shapes with it (their accessible names), and
 * the sheet titles a stored shape with it.
 */
export function shapeText(voicing: ChordVoicing, separator?: string): string {
  const parts = voicing.strings.map((s) => (s === null ? 'x' : String(s.fret)));
  return parts.join(separator ?? (parts.some((p) => p.length > 1) ? ' ' : ''));
}
