// How the position to play is marked on the neck (ADR-61, ADR-65): the outline around its
// strings' runs, the ribbons along them and the bracket above the neck. Pure geometry in the
// drawing's units, like `geometry.ts`; which frets are marked comes from the caller.
import { STRING_GAP, type FretboardLayout } from './geometry';
import type { MarkedPosition, MarkedString } from './types';

/**
 * How far the outline is outside the fret spaces it goes around, so that it neither touches the
 * edge of a tile inside it nor the outline of one beside it.
 */
const OUTSET = 0.5;
const OUTLINE_RX = 9;
/** A ribbon's width beyond a dot's, and that of the wood behind it. */
const RIBBON_PAD = 7;
const RIBBON_EDGE = 2;
/** The label on the bracket. Its width is estimated: nothing can be measured in an export. */
const LABEL_CHAR = 6.4;
const LABEL_PAD = 18;
const LABEL_HEIGHT = 17;
/** From the label and from the bracket's ends down to the board. */
const LABEL_GAP = 8;
const BRACKET_GAP = 3;
/** The least of the bracket's line on each side of a label on it. */
const BRACKET_SHOWN = 10;
/** Kept free between the label and the drawing's edge. */
const LABEL_MARGIN = 4;

/** The marked strings as far as they are on the neck and can be played, by string. */
export function playableStrings(
  mark: MarkedPosition,
  neck: { strings: number; frets: number; capo: number },
): MarkedString[] {
  const runs = new Map<number, MarkedString>();
  for (const { string, first, last, notes } of mark.strings) {
    const from = Math.max(first, neck.capo);
    const to = Math.min(last, neck.frets);
    if (string < 1 || string > neck.strings || from > to) continue;
    runs.set(string, {
      string,
      first: from,
      last: to,
      notes: notes.filter((fret) => fret >= from && fret <= to),
    });
  }
  return [...runs.values()].sort((a, b) => a.string - b.string);
}

/** The lowest and highest marked fret. */
export function fretRange(runs: readonly MarkedString[]): { first: number; last: number } {
  return {
    first: Math.min(...runs.map((run) => run.first)),
    last: Math.max(...runs.map((run) => run.last)),
  };
}

/** Left and right edge of the frets `first` to `last`, whichever way the neck points. */
function extent(
  { first, last }: { first: number; last: number },
  layout: FretboardLayout,
): { left: number; right: number } {
  const a = layout.fretSpan(first);
  const b = layout.fretSpan(last);
  return { left: Math.min(a.x, b.x), right: Math.max(a.x + a.width, b.x + b.width) };
}

type Point = readonly [x: number, y: number];

/** A closed path through `corners`, rounded. */
function roundedPath(corners: readonly Point[]): string {
  const around = (i: number) => corners[(i + corners.length) % corners.length];
  const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const at = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const parts = corners.map((corner, i) => {
    const [before, after] = [around(i - 1), around(i + 1)];
    const r = Math.min(OUTLINE_RX, distance(corner, before) / 2, distance(corner, after) / 2);
    const towards = (to: Point): Point => {
      const k = r / distance(corner, to);
      return [corner[0] + (to[0] - corner[0]) * k, corner[1] + (to[1] - corner[1]) * k];
    };
    return `${i ? 'L' : 'M'}${at(towards(before))}Q${at(corner)} ${at(towards(after))}`;
  });
  return `${parts.join('')}Z`;
}

/**
 * The outline around the marked frets, stepped from string to string. Strings that aren't next
 * to each other, or share no fret, get outlines of their own.
 */
export function outlinePath(runs: readonly MarkedString[], layout: FretboardLayout): string {
  const strips = runs.map((run) => ({ string: run.string, ...extent(run, layout) }));
  const groups: (typeof strips)[] = [];
  for (const strip of strips) {
    const group = groups.at(-1);
    const above = group?.at(-1);
    const joined =
      above !== undefined &&
      strip.string === above.string + 1 &&
      Math.min(above.right, strip.right) - Math.max(above.left, strip.left) > 1;
    if (joined) group!.push(strip);
    else groups.push([strip]);
  }
  return groups
    .map((group) => {
      const top = (i: number) =>
        layout.stringY(group[i].string) - STRING_GAP / 2 - (i === 0 ? OUTSET : 0);
      const bottom = (i: number) =>
        layout.stringY(group[i].string) + STRING_GAP / 2 + (i === group.length - 1 ? OUTSET : 0);
      // Down the right side, up the left one.
      const right = group.flatMap((strip, i): Point[] => [
        [strip.right + OUTSET, top(i)],
        [strip.right + OUTSET, bottom(i)],
      ]);
      const left = group.flatMap((strip, i): Point[] => [
        [strip.left - OUTSET, top(i)],
        [strip.left - OUTSET, bottom(i)],
      ]);
      const points = [...right, ...left.reverse()];
      // Only the corners: strings that start or end on the same fret share a straight side.
      const same = (a: Point, b: Point) => Math.abs(a[0] - b[0]) < 0.01;
      const corners = points.filter((p, i) => {
        const before = points[(i + points.length - 1) % points.length];
        const after = points[(i + 1) % points.length];
        return !(same(before, p) && same(p, after));
      });
      return roundedPath(corners);
    })
    .join('');
}

export interface Ribbon {
  string: number;
  y: number;
  /** The centres of the leftmost and the rightmost note. */
  x1: number;
  x2: number;
  /** Width of the band, and of the wood behind it. */
  width: number;
  woodWidth: number;
  /** The notes from left to right, and where they are along the ribbon (0 to 1). */
  notes: { fret: number; offset: number }[];
  /** Whether it reaches from an open string over the nut. */
  overNut: boolean;
}

/** A ribbon for each string with two notes or more; one note has nothing to blend to. */
export function ribbons(runs: readonly MarkedString[], layout: FretboardLayout): Ribbon[] {
  return runs.flatMap((run): Ribbon[] => {
    const notes = [...new Set(run.notes)]
      .map((fret) => ({ fret, x: layout.fretCenterX(fret) }))
      .sort((a, b) => a.x - b.x);
    if (notes.length < 2) return [];
    const x1 = notes[0].x;
    const x2 = notes[notes.length - 1].x;
    const width = 2 * layout.dotRadius + RIBBON_PAD;
    return [
      {
        string: run.string,
        y: layout.stringY(run.string),
        x1,
        x2,
        width,
        woodWidth: width + RIBBON_EDGE,
        notes: notes.map(({ fret, x }) => ({ fret, offset: (x - x1) / (x2 - x1) })),
        overNut: notes.some(({ fret }) => fret === 0),
      },
    ];
  });
}

export interface Bracket {
  path: string;
  /** The label's pill. */
  label: { x: number; y: number; width: number; height: number; rx: number };
  text: { x: number; y: number };
}

/**
 * The bracket over the marked frets and its label. The label sits on the bracket's line, or above
 * it if the line is too short to show beside it, and is kept inside the drawing.
 */
export function bracket(
  runs: readonly MarkedString[],
  label: string,
  layout: FretboardLayout,
): Bracket {
  const { left, right } = extent(fretRange(runs), layout);
  const [x1, x2] = [left + 1, right - 1];
  const width = label.length * LABEL_CHAR + LABEL_PAD;
  const y = layout.boardTop - LABEL_GAP - LABEL_HEIGHT;
  const middle = y + LABEL_HEIGHT / 2;
  const fits = x2 - x1 >= width + 2 * BRACKET_SHOWN;
  const line = fits ? middle : layout.boardTop - LABEL_GAP + 1;
  const end = layout.boardTop - BRACKET_GAP;
  const room = width / 2 + LABEL_MARGIN;
  // A label wider than the drawing is centred on it.
  const center =
    2 * room > layout.width
      ? layout.width / 2
      : Math.min(Math.max((x1 + x2) / 2, room), layout.width - room);
  const at = (n: number) => n.toFixed(2);
  return {
    path: `M${at(x1)} ${at(end)}V${at(line)}H${at(x2)}V${at(end)}`,
    label: { x: center - width / 2, y, width, height: LABEL_HEIGHT, rx: LABEL_HEIGHT / 2 },
    text: { x: center, y: middle },
  };
}
