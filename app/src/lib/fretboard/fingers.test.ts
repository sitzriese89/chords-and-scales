// Finger lanes (ADR-67): tints that leave wires and strings on the board, badges that stay in their
// fret space and off the labels, on every kind of neck, and what that means for the contrasts.
import { describe, expect, it } from 'vitest';
import { over } from '../../test-color';
import { BUILT_IN_THEMES, schemesOf } from '../themes';
import { contrastRatio, TEXT_MINIMUM } from '../themes/contrast';
import { BADGE_OUTLINE, BADGE_RADIUS, badgeCenter, fingerTint } from './fingers';
import { CAPO_GAP, capoWidth, fretboardLayout, STRING_GAP } from './geometry';
import { CLASSIC_LOOK, FINGER_TINTS, NOTE_SHAPES, type NeckLook } from './look';
import { edgeShape, noteShape, selectionShape, selectionWood, type Shape } from './shapes';
import type { FretboardDot } from './types';

const NECKS = [12, 22, 24, 27].flatMap((frets) =>
  [false, true].flatMap((leftHanded) =>
    [4, 9].map((strings) => ({
      frets,
      leftHanded,
      layout: fretboardLayout({ strings, frets, leftHanded, marked: true }),
    })),
  ),
);
const LOOKS = NOTE_SHAPES.map((notes): NeckLook => ({
  ...CLASSIC_LOOK,
  notes,
  position: 'fingers',
}));
const SIZE = BADGE_RADIUS + BADGE_OUTLINE / 2;

const halfWidth = (shape: Shape) => (shape.kind === 'circle' ? shape.r : shape.width / 2);

describe("a finger's tint", () => {
  /** The corners of each closed part of the path, control points included. */
  const parts = (path: string) =>
    path
      .split('Z')
      .filter(Boolean)
      .map((part) => {
        const points: { x: number; y: number }[] = [];
        let [x, y] = [0, 0];
        for (const [, command, args] of part.matchAll(/([MVHQ])([^MVHQ]+)/g)) {
          const n = args.trim().split(' ').map(Number);
          if (command === 'H') x = n[0];
          else if (command === 'V') y = n[0];
          else [x, y] = n.slice(-2);
          points.push({ x, y });
        }
        return {
          left: Math.min(...points.map((p) => p.x)),
          right: Math.max(...points.map((p) => p.x)),
          top: Math.min(...points.map((p) => p.y)),
          bottom: Math.max(...points.map((p) => p.y)),
        };
      });

  it('fills a fret space but for the wires and the string, on every neck', () => {
    for (const { frets, layout } of NECKS) {
      for (let fret = 1; fret <= frets; fret++) {
        const span = layout.fretSpan(fret);
        const y = layout.stringY(2);
        // The widest string and wire there are.
        const string = 2.8;
        const wire = 3;
        const [above, below, ...more] = parts(fingerTint({ string: 2, fret }, layout, string));
        expect(more).toEqual([]);
        for (const half of [above, below]) {
          expect(half.left).toBeGreaterThanOrEqual(span.x + wire / 2 + 1);
          expect(half.right).toBeLessThanOrEqual(span.x + span.width - wire / 2 - 1);
          expect(half.right - half.left).toBeGreaterThan(10);
          expect(half.bottom - half.top).toBeGreaterThan(10);
        }
        expect(above.top).toBeGreaterThan(y - STRING_GAP / 2);
        expect(above.bottom).toBeLessThanOrEqual(y - string / 2 - 1);
        expect(below.top).toBeGreaterThanOrEqual(y + string / 2 + 1);
        expect(below.bottom).toBeLessThan(y + STRING_GAP / 2);
      }
    }
  });

  it('keeps clear of the ring of a selected note', () => {
    for (const { frets, layout } of NECKS) {
      for (const look of LOOKS) {
        const dot: FretboardDot = { string: 2, fret: frets, label: '', role: 'tone', degree: 3 };
        const ring = selectionShape(dot, dot, look, layout, 0);
        // The ring is 3 wide.
        expect(halfWidth(selectionWood(ring)) - halfWidth(ring)).toBeGreaterThan(1.5);
      }
    }
  });
});

describe("a note's badge", () => {
  it('stays in its fret space, clear of wires, capo, labels and other notes', () => {
    const misplaced: string[] = [];
    for (const { frets, leftHanded, layout } of NECKS) {
      for (const look of LOOKS) {
        for (const capo of [0, 2, frets - 1]) {
          for (let fret = capo; fret <= frets; fret++) {
            for (const role of ['root', 'tone'] as const) {
              const dot: FretboardDot = { string: 2, fret, label: 'A♯', role, degree: 0 };
              const note = noteShape(dot, look, layout, capo);
              const { x, y } = badgeCenter(dot, note, layout, capo);
              const span = layout.fretSpan(fret);
              const line = layout.stringY(2);
              const inSpace =
                x - SIZE >= span.x &&
                x + SIZE <= span.x + span.width - (leftHanded ? 0 : 1.5) + 1e-9 &&
                x - SIZE >= span.x + (leftHanded ? 1.5 : 0) - 1e-9 &&
                y - SIZE >= line - STRING_GAP / 2 - 1e-9;
              // The label's capitals, centred on the string, are 0.72em high.
              const font = layout.dotRadius * (look.notes === 'tiles' ? 1.1 : 0.95);
              const offLabel = y + SIZE <= line - 0.36 * font;
              // On its own note: it overlaps it at the corner away from the nut.
              const beside = (x - layout.fretCenterX(fret)) * (leftHanded ? -1 : 1);
              const edge = edgeShape(dot, note, look)!;
              const onNote =
                beside - SIZE < halfWidth(edge) &&
                y + SIZE > line - (note.kind === 'circle' ? note.r : note.height / 2);
              const offCapo =
                capo === 0 ||
                fret !== capo ||
                span.width / 2 - beside - SIZE >= capoWidth(span.width) + CAPO_GAP - 1e-9;
              if (!inSpace || !offLabel || !onNote || !offCapo) {
                misplaced.push(
                  JSON.stringify({ frets, leftHanded, notes: look.notes, capo, fret, role }),
                );
              }
            }
          }
        }
      }
    }
    expect(misplaced).toEqual([]);
  });

  it('is on the side away from the nut, mirrored when left-handed', () => {
    const dot: FretboardDot = { string: 1, fret: 5, label: '', role: 'tone', degree: 3 };
    const at = (leftHanded: boolean) => {
      const layout = fretboardLayout({ strings: 6, frets: 24, leftHanded, marked: true });
      const { x } = badgeCenter(dot, noteShape(dot, LOOKS[0], layout, 0), layout, 0);
      return x - layout.fretCenterX(5);
    };
    expect(at(false)).toBeGreaterThan(0);
    expect(at(true)).toBeCloseTo(-at(false), 9);
  });
});

describe('what finger lanes leave of the contrast', () => {
  for (const theme of BUILT_IN_THEMES) {
    for (const scheme of schemesOf(theme)) {
      const tokens = theme.schemes[scheme]!;
      const wood = tokens['--fretboard-wood'];

      it(`keeps the number readable in ${theme.name}, ${scheme}`, () => {
        expect(contrastRatio(wood, tokens['--fretboard-nut'])).toBeGreaterThanOrEqual(TEXT_MINIMUM);
      });

      it(`keeps each finger's tint apart from the one before in ${theme.name}, ${scheme}`, () => {
        const steps = [0, ...FINGER_TINTS].map((alpha) =>
          over(tokens['--fretboard-focus'], wood, alpha),
        );
        steps.slice(1).forEach((step, i) => {
          expect(contrastRatio(step, steps[i]), `finger ${i + 1}`).toBeGreaterThan(1.1);
        });
      });
    }
  }
});
