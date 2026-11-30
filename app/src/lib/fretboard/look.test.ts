// Every look on every neck (ADR-61): what is drawn stays inside its place, and a tint's label
// stays readable in every built-in scheme.
import { describe, expect, it } from 'vitest';
import { BUILT_IN_THEMES, schemesOf } from '../themes';
import { contrastRatio, parseHex, TEXT_MINIMUM } from '../themes/contrast';
import { DEGREE_TOKENS } from '../themes/tokens';
import { fretboardLayout, STRING_GAP } from './geometry';
import {
  CLASSIC_LOOK,
  DEFAULT_LOOK,
  isClassic,
  NOTE_COLORS,
  NOTE_SHAPES,
  OUTSIDE_STYLES,
  OUTSIDE_TINT,
  TINT_LABEL_TOKEN,
  type NeckLook,
} from './look';
import { edgeShape, innerShape, noteShape, selectionShape, type Shape } from './shapes';
import type { DotRole, FretboardDot } from './types';

const LOOKS: NeckLook[] = NOTE_COLORS.flatMap((noteColors) =>
  NOTE_SHAPES.flatMap((notes) => OUTSIDE_STYLES.map((outside) => ({ noteColors, notes, outside }))),
);

/** `color` at `alpha` over `under`, as a renderer blends sRGB. */
function over(color: string, under: string, alpha: number): string {
  const [a, b] = [parseHex(color), parseHex(under)];
  const channel = (i: number) => Math.round((a[i] * alpha + b[i] * (1 - alpha)) * 255);
  return `#${[0, 1, 2].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`;
}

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
    }
  }

  it('keep every note, edge and ring on its own string and fret', () => {
    // Half of a stroke, or of the space shared with the neighbour.
    const slack = 0.01;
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
                  const where = JSON.stringify({ frets, capo, fret, role, look });
                  for (const shape of [note, edgeShape(note), ring]) {
                    const b = bounds(shape);
                    expect(b.left, where).toBeGreaterThan(span.x - slack);
                    expect(b.right, where).toBeLessThan(span.x + span.width + slack);
                    expect(b.top, where).toBeGreaterThan(y - STRING_GAP / 2);
                    expect(b.bottom, where).toBeLessThan(y + STRING_GAP / 2);
                    expect(b.right - b.left, where).toBeGreaterThan(0);
                  }
                  // A ring goes around its note, never inside it.
                  expect(bounds(ring).left).toBeLessThan(bounds(note).left);
                  if (role === 'root' && look.notes === 'tiles') {
                    expect(bounds(innerShape(note)).right).toBeGreaterThan(
                      bounds(innerShape(note)).left,
                    );
                  }
                }
              }
            }
          }
        }
      }
    }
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
