// Every look on every neck (ADR-61): what is drawn stays inside its place, and a tint's label
// stays readable in every built-in scheme.
import { describe, expect, it } from 'vitest';
import { BUILT_IN_THEMES, schemesOf } from '../themes';
import { contrastRatio, GRAPHIC_MINIMUM, TEXT_MINIMUM } from '../themes/contrast';
import { DEGREE_TOKENS } from '../themes/tokens';
import { over } from '../../test-color';
import { fretboardLayout, STRING_GAP } from './geometry';
import {
  BOARDS,
  CLASSIC_LOOK,
  DEFAULT_LOOK,
  INLAY_OPACITY,
  isClassic,
  NOTE_COLORS,
  NOTE_SHAPES,
  OUTSIDE_STYLES,
  OUTSIDE_TINT,
  TINT_LABEL_TOKEN,
  type NeckLook,
} from './look';
import {
  edgeShape,
  inlayBlock,
  inlayColumn,
  innerShape,
  noteShape,
  selectionShape,
  type Shape,
} from './shapes';
import type { DotRole, FretboardDot } from './types';

const LOOKS: NeckLook[] = NOTE_COLORS.flatMap((noteColors) =>
  NOTE_SHAPES.flatMap((notes) =>
    OUTSIDE_STYLES.flatMap((outside) =>
      BOARDS.flatMap((board) =>
        // Every mark is alike to the notes.
        (['none', 'shape'] as const).map((position) => ({
          noteColors,
          notes,
          outside,
          board,
          position,
        })),
      ),
    ),
  ),
);

function bounds(shape: Shape) {
  return shape.kind === 'circle'
    ? {
        left: shape.cx - shape.r,
        right: shape.cx + shape.r,
        top: shape.cy - shape.r,
        bottom: shape.cy + shape.r,
      }
    : {
        left: shape.x,
        right: shape.x + shape.width,
        top: shape.y,
        bottom: shape.y + shape.height,
      };
}

describe('looks', () => {
  it('know the classic look from any other', () => {
    expect(isClassic(CLASSIC_LOOK)).toBe(true);
    expect(isClassic({ ...CLASSIC_LOOK })).toBe(true);
    expect(isClassic(DEFAULT_LOOK)).toBe(false);
    expect(LOOKS.filter(isClassic)).toHaveLength(1);
  });

  for (const theme of BUILT_IN_THEMES) {
    for (const scheme of schemesOf(theme)) {
      it(`keep a tint's label at ${TEXT_MINIMUM}:1 in ${theme.name}, ${scheme}`, () => {
        const tokens = theme.schemes[scheme]!;
        const label = tokens[TINT_LABEL_TOKEN as keyof typeof tokens];
        for (const token of [
          ...DEGREE_TOKENS,
          '--fretboard-dot' as const,
          '--fretboard-root' as const,
        ]) {
          const tint = over(tokens[token], tokens['--fretboard-wood'], OUTSIDE_TINT);
          expect(contrastRatio(label, tint), token).toBeGreaterThanOrEqual(TEXT_MINIMUM);
        }
      });

      it(`keep the strings at ${GRAPHIC_MINIMUM}:1 where they cross an inlay in ${theme.name}, ${scheme}`, () => {
        const tokens = theme.schemes[scheme]!;
        for (const opacity of Object.values(INLAY_OPACITY).flatMap((o) => Object.values(o))) {
          const inlay = over(tokens['--fretboard-inlay'], tokens['--fretboard-wood'], opacity);
          expect(
            contrastRatio(tokens['--fretboard-string'], inlay),
            String(opacity),
          ).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM);
        }
      });
    }
  }

  // What isn't the wood (shading, a block, a column) never touches a note's colour, so the
  // `--degree-*` colours keep their 3:1 on the wood (themes/tokens.test.ts).
  it('put the wood around every note on a board that is not flat, or with a mark', () => {
    const layout = fretboardLayout({ strings: 6, frets: 24 });
    for (const look of LOOKS) {
      for (const role of ['root', 'tone', 'dim'] as DotRole[]) {
        const dot: FretboardDot = { string: 3, fret: 12, label: 'A', role, degree: 0 };
        const note = noteShape(dot, look, layout, 0);
        const edge = edgeShape(dot, note, look);
        const where = JSON.stringify({ role, look });
        if (isClassic(look)) expect(edge, where).toBeNull();
        else if (look.board === 'classic' && look.position === 'none') {
          // As before boards: rings of either kind are hollow, with nothing behind them.
          const hollow = role === 'dim' && ['rings', 'grey'].includes(look.outside);
          expect(edge === null, where).toBe(hollow);
        } else {
          expect(bounds(edge!).left, where).toBeLessThanOrEqual(bounds(note).left - 2);
          expect(bounds(edge!).top, where).toBeLessThanOrEqual(bounds(note).top - 2);
        }
      }
    }
  });

  it('keep columns and blocks inside their fret space, clear of the wires', () => {
    for (const frets of [12, 24, 27]) {
      for (const strings of [4, 9]) {
        const right = fretboardLayout({ strings, frets });
        const left = fretboardLayout({ strings, frets, leftHanded: true });
        right.inlays.forEach((inlay, i) => {
          for (const [layout, mark] of [
            [right, inlay],
            [left, left.inlays[i]],
          ] as const) {
            const span = layout.fretSpan(mark.fret);
            const column = inlayColumn(mark, layout);
            expect(column.x).toBeGreaterThanOrEqual(span.x + 2);
            expect(column.x + column.width).toBeLessThanOrEqual(span.x + span.width - 2 + 1e-9);
            const points = [...inlayBlock(mark, layout).matchAll(/([\d.]+) ([\d.]+)/g)].map((m) => [
              Number(m[1]),
              Number(m[2]),
            ]);
            expect(points).toHaveLength(4);
            for (const [x, y] of points) {
              expect(x).toBeGreaterThan(span.x + 2);
              expect(x).toBeLessThan(span.x + span.width - 2);
              expect(y).toBeGreaterThan(layout.boardTop);
              expect(y).toBeLessThan(layout.boardBottom);
            }
            // The long side is the nut's.
            const [near, far] = [points[0], points[1]];
            expect(Math.abs(near[0] - layout.nut.x)).toBeLessThan(Math.abs(far[0] - layout.nut.x));
            expect(near[1]).toBeLessThan(far[1]);
          }
          expect(inlayColumn(left.inlays[i], left).x).toBeCloseTo(
            right.width - inlayColumn(inlay, right).x - inlayColumn(inlay, right).width,
            6,
          );
        });
      }
    }
  });

  it('keep every note, edge and ring on its own string and fret', () => {
    // Half of a stroke, or of the space shared with the neighbour.
    const slack = 0.01;
    // Collected, because an `expect` for each of so many shapes takes seconds.
    const misplaced: string[] = [];
    for (const frets of [12, 22, 24, 27]) {
      for (const leftHanded of [false, true]) {
        for (const capo of [0, 2, frets - 1]) {
          const layout = fretboardLayout({ strings: 9, frets, leftHanded });
          for (let fret = capo; fret <= frets; fret++) {
            for (const role of ['root', 'tone', 'dim'] as DotRole[]) {
              for (const degree of role === 'tone' ? [7] : role === 'root' ? [0] : [0, 7]) {
                const dot: FretboardDot = { string: 4, fret, label: 'A', role, degree };
                const span = layout.fretSpan(fret);
                const y = layout.stringY(4);
                for (const look of LOOKS) {
                  const note = noteShape(dot, look, layout, capo);
                  const ring = selectionShape(dot, dot, look, layout, capo);
                  const edge = edgeShape(dot, note, look);
                  const inPlace = (edge ? [note, edge, ring] : [note, ring]).every((shape) => {
                    const b = bounds(shape);
                    return (
                      b.left > span.x - slack &&
                      b.right < span.x + span.width + slack &&
                      b.top > y - STRING_GAP / 2 &&
                      b.bottom < y + STRING_GAP / 2 &&
                      b.right > b.left
                    );
                  });
                  // A ring goes around its note, never inside it.
                  const around = bounds(ring).left < bounds(note).left;
                  const inner = bounds(innerShape(note));
                  const inside =
                    role !== 'root' || look.notes !== 'tiles' || inner.right > inner.left;
                  if (!inPlace || !around || !inside) {
                    misplaced.push(JSON.stringify({ frets, capo, fret, role, look }));
                  }
                }
              }
            }
          }
        }
      }
    }
    expect(misplaced).toEqual([]);
  });

  it('keep a tile clear of the capo on its fret', () => {
    const layout = fretboardLayout({ strings: 6, frets: 24 });
    const look: NeckLook = { ...CLASSIC_LOOK, notes: 'tiles' };
    const dot: FretboardDot = { string: 1, fret: 3, label: '', role: 'tone', degree: 3 };
    const span = layout.fretSpan(3);
    // The capo bar is the last 10 units of its fret.
    expect(bounds(noteShape(dot, look, layout, 3)).right).toBeLessThan(span.x + span.width - 10);
    expect(bounds(noteShape(dot, look, layout, 0)).right).toBeGreaterThan(span.x + span.width - 10);
  });
});
