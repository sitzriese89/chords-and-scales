// The outline of each note on the neck and of the ring around a selected one, by look (ADR-61).
// Pure geometry in the drawing's units, like `geometry.ts`.
import { STRING_GAP, type FretboardLayout } from './geometry';
import type { NeckLook } from './look';
import type { FretboardDot, FretPosition } from './types';

export type Shape =
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx: number };

/** Room kept free between a tile and the fret wires of its space. */
const TILE_PAD = 2.5;
/** Room kept free above and below a tile, between it and the next string's space. */
const TILE_GAP = 3;
const TILE_RX = 6;
const DOT_RX = 2.5;
/** Space between a dot's edge and its selection ring. */
const RING_GAP = 2;
/** The same for a tile, whose ring must stay within its fret space. */
const TILE_RING_GAP = 1;
/** Width of the wood-coloured edge around a filled note. */
const EDGE = 2;
/** From a root tile's edge to its inner outline. */
const INNER_INSET = 2.5;

/** The note's degree as the index of its `--degree-<n>` token. */
export function degreeIndex(dot: FretboardDot): number {
  return ((Math.round(dot.degree) % 12) + 12) % 12;
}

/** A root, in the position or dimmed outside it. */
export function isRootNote(dot: FretboardDot): boolean {
  return dot.role === 'root' || (dot.role === 'dim' && degreeIndex(dot) === 0);
}

function isTile(dot: FretboardDot, look: NeckLook): boolean {
  return dot.role === 'dim' ? look.outside === 'labels' : look.notes === 'tiles';
}

/** Grey rings are round whatever the note, as before looks; every other style shows the root. */
function isSquare(dot: FretboardDot, look: NeckLook): boolean {
  return isRootNote(dot) && !(dot.role === 'dim' && look.outside === 'grey');
}

function dotShape(cx: number, cy: number, r: number, square: boolean, rx = DOT_RX): Shape {
  return square
    ? { kind: 'rect', x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, rx }
    : { kind: 'circle', cx, cy, r };
}

/** The outline of `dot`: a dot (a square for a root) or a tile (square-cornered for a root). */
export function noteShape(
  dot: FretboardDot,
  look: NeckLook,
  layout: FretboardLayout,
  capoFret: number,
): Shape {
  const cx = layout.fretCenterX(dot.fret);
  const cy = layout.stringY(dot.string);
  if (isTile(dot, look)) {
    const full = layout.fretSpan(dot.fret).width / 2 - TILE_PAD;
    // A tint among dots is as wide as a dot. So is a tile on the capo's fret, where the capo
    // takes part of the space.
    const narrow = look.notes === 'dots' || (capoFret > 0 && dot.fret === capoFret);
    const half = narrow ? Math.min(layout.dotRadius, full) : full;
    const height = STRING_GAP - 2 * TILE_GAP;
    return {
      kind: 'rect',
      x: cx - half,
      y: cy - height / 2,
      width: 2 * half,
      height,
      rx: isRootNote(dot) ? 0 : TILE_RX,
    };
  }
  const r =
    dot.role !== 'dim'
      ? layout.dotRadius
      : look.outside === 'points'
        ? layout.pointRadius
        : layout.dimRadius;
  return dotShape(cx, cy, r, isSquare(dot, look));
}

/** `shape` with `by` more on every side; rounded corners grow with it, square ones stay. */
function grow(shape: Shape, by: number): Shape {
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

/** The thin edge behind a filled note. */
export function edgeShape(shape: Shape): Shape {
  return grow(shape, EDGE);
}

/** The outline inside a root tile. */
export function innerShape(shape: Shape): Shape {
  return grow(shape, -INNER_INSET);
}

/**
 * The ring around a selected position (ADR-38), in the shape of its dot: around a full-size dot
 * whatever the dot's size, or around its tile. An empty position's is a circle.
 */
export function selectionShape(
  at: FretPosition,
  dot: FretboardDot | undefined,
  look: NeckLook,
  layout: FretboardLayout,
  capoFret: number,
): Shape {
  if (dot && isTile(dot, look)) return grow(noteShape(dot, look, layout, capoFret), TILE_RING_GAP);
  return dotShape(
    layout.fretCenterX(at.fret),
    layout.stringY(at.string),
    layout.dotRadius + RING_GAP,
    dot !== undefined && isSquare(dot, look),
    4,
  );
}
