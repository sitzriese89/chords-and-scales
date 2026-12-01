// Finger lanes (ADR-67): where the tint of a fret space and the badge of a note are. Pure geometry
// in the drawing's units, like `geometry.ts`; which finger plays what comes from the caller.
import { CAPO_GAP, capoWidth, STRING_GAP, type FretboardLayout } from './geometry';
import type { Shape } from './shapes';
import type { FretPosition } from './types';

/** From a tint to the middle of the fret wires beside it, and to the next string's space. */
const WIRE_GAP = 3;
const SPACE_GAP = 1;
/** Board on each side of the string that crosses a tint. */
const STRING_CLEAR = 2;
const TINT_RX = 5;
/** Radius of a badge and the width of its outline. */
export const BADGE_RADIUS = 5.75;
export const BADGE_OUTLINE = 1;
/** Half of the widest fret wire. */
const WIRE_HALF = 1.5;
/** From a note's side to the centre of its badge, where the fret space is wide enough. */
const BADGE_OFFSET = 2;

/**
 * The tint of a fret space as a path: all of it but the wires and the string, which stay on the
 * board and keep their contrast however strong the tint is.
 */
export function fingerTint(
  { string, fret }: FretPosition,
  layout: FretboardLayout,
  stringWidth: number,
): string {
  const span = layout.fretSpan(fret);
  const [left, right] = [span.x + WIRE_GAP, span.x + span.width - WIRE_GAP];
  const y = layout.stringY(string);
  const n = (value: number) => value.toFixed(2);
  /** The half above the string (-1) or below it (1). */
  const half = (side: -1 | 1) => {
    const inner = n(y + side * (stringWidth / 2 + STRING_CLEAR));
    const edge = y + side * (STRING_GAP / 2 - SPACE_GAP);
    const outer = n(edge);
    const corner = n(edge - side * TINT_RX);
    return (
      `M${n(left)} ${inner}V${corner}Q${n(left)} ${outer} ${n(left + TINT_RX)} ${outer}` +
      `H${n(right - TINT_RX)}Q${n(right)} ${outer} ${n(right)} ${corner}V${inner}Z`
    );
  };
  return half(-1) + half(1);
}

/**
 * The centre of the badge of `note`: at its upper corner away from the nut, inside its fret space,
 * clear of the wire or the capo, and high enough to leave the note's label free.
 */
export function badgeCenter(
  { string, fret }: FretPosition,
  note: Shape,
  layout: FretboardLayout,
  capoFret: number,
): { x: number; y: number } {
  const size = BADGE_RADIUS + BADGE_OUTLINE / 2;
  const { width } = layout.fretSpan(fret);
  const edge = capoFret > 0 && fret === capoFret ? capoWidth(width) + CAPO_GAP : WIRE_HALF;
  const half = note.kind === 'circle' ? note.r : note.width / 2;
  const offset = Math.min(half + BADGE_OFFSET, width / 2 - edge - size);
  const away = layout.nut.x > layout.fretCenterX(1) ? -1 : 1;
  return {
    x: layout.fretCenterX(fret) + away * offset,
    y: layout.stringY(string) - STRING_GAP / 2 + size,
  };
}
