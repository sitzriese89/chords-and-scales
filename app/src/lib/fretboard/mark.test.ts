// The marks of a position (ADR-65): their geometry on every kind of neck, and what their tint and
// veil leave of the contrasts in every built-in scheme.
import { describe, expect, it } from 'vitest';
import { over } from '../../test-color';
import { BUILT_IN_THEMES, schemesOf } from '../themes';
import { contrastRatio, DIM_MINIMUM, GRAPHIC_MINIMUM } from '../themes/contrast';
import { DEGREE_TOKENS } from '../themes/tokens';
import { fretboardLayout, STRING_GAP } from './geometry';
import { INLAY_OPACITY, MARK_TINT, VEIL_OPACITY } from './look';
import { bracket, fretRange, outlinePath, playableStrings, ribbons } from './mark';
import type { MarkedString } from './types';

const layoutOf = (options: Partial<Parameters<typeof fretboardLayout>[0]> = {}) =>
  fretboardLayout({ strings: 6, frets: 24, marked: true, ...options });

const run = (string: number, first: number, last: number, notes = [first, last]): MarkedString => ({
  string,
  first,
  last,
  notes,
});

/** Each closed outline of a path as the corners it rounds (the control points of its `Q`s). */
function corners(path: string): { x: number; y: number }[][] {
  return path
    .split('Z')
    .filter(Boolean)
    .map((part) =>
      [...part.matchAll(/Q([-\d.]+) ([-\d.]+)/g)].map((m) => ({ x: +m[1], y: +m[2] })),
    );
}

const box = (points: { x: number; y: number }[]) => ({
  left: Math.min(...points.map((p) => p.x)),
  right: Math.max(...points.map((p) => p.x)),
  top: Math.min(...points.map((p) => p.y)),
  bottom: Math.max(...points.map((p) => p.y)),
});

describe('the marked strings', () => {
  it('are cut to what can be played on the neck', () => {
    const mark = {
      label: '',
      strings: [
        run(3, 5, 8, [5, 7, 8]),
        run(1, 0, 4, [0, 2, 4]),
        run(2, 0, 1),
        run(4, 20, 26, [20, 24, 26]),
        run(5, 25, 27),
        run(0, 5, 8),
        run(7, 5, 8),
      ],
    };
    expect(playableStrings(mark, { strings: 6, frets: 24, capo: 2 })).toEqual([
      run(1, 2, 4, [2, 4]),
      run(3, 5, 8, [5, 7, 8]),
      run(4, 20, 24, [20, 24]),
    ]);
    expect(fretRange([run(1, 5, 8), run(2, 3, 7)])).toEqual({ first: 3, last: 8 });
  });
});

describe('the outline', () => {
  it('is a rectangle around a fret window', () => {
    for (const strings of [4, 9]) {
      for (const leftHanded of [false, true]) {
        const layout = layoutOf({ strings, leftHanded });
        const runs = Array.from({ length: strings }, (_, i) => run(i + 1, 5, 8));
        const [outline, ...more] = corners(outlinePath(runs, layout));
        expect(more).toEqual([]);
        expect(outline).toHaveLength(4);
        const [a, b] = [layout.fretSpan(5), layout.fretSpan(8)];
        const { left, right, top, bottom } = box(outline);
        expect(left).toBeCloseTo(Math.min(a.x, b.x) - 0.5, 1);
        expect(right).toBeCloseTo(Math.max(a.x + a.width, b.x + b.width) + 0.5, 1);
        expect([top, bottom]).toEqual([layout.boardTop - 0.5, layout.boardBottom + 0.5]);
      }
    }
  });

  it('steps from string to string, with a straight side where the frets are the same', () => {
    const layout = layoutOf();
    const path = outlinePath([run(4, 5, 8), run(5, 5, 8), run(6, 3, 7)], layout);
    const [outline, ...more] = corners(path);
    expect(more).toEqual([]);
    // Four corners, and two for the step on each side.
    expect(outline).toHaveLength(8);
    const step = layout.stringY(6) - STRING_GAP / 2;
    expect(outline.filter((p) => p.y === step)).toHaveLength(4);
    // Mirrored when left-handed.
    const left = layoutOf({ leftHanded: true });
    const mirrored = corners(outlinePath([run(4, 5, 8), run(5, 5, 8), run(6, 3, 7)], left))[0];
    const xs = (points: { x: number }[]) => points.map((p) => p.x).sort((a, b) => a - b);
    xs(mirrored).forEach((x, i) =>
      expect(x).toBeCloseTo(layout.width - xs(outline).at(-1 - i)!, 1),
    );
  });

  it('reaches over the nut for an open string, and not for the others', () => {
    for (const leftHanded of [false, true]) {
      const layout = layoutOf({ leftHanded });
      const [outline] = corners(outlinePath([run(1, 0, 3), run(2, 1, 3)], layout));
      const nut = layout.nut.x + layout.nut.width / 2;
      const beyond = (p: { x: number }) => (leftHanded ? p.x > nut : p.x < nut);
      const open = outline.filter(beyond);
      expect(open).toHaveLength(2);
      for (const p of open) expect(p.y).toBeLessThanOrEqual(layout.stringY(1) + STRING_GAP / 2);
      for (const p of outline) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(layout.width);
      }
    }
  });

  it('is split where a string has no notes or neighbours share no fret', () => {
    const layout = layoutOf();
    const parts = (...runs: MarkedString[]) => corners(outlinePath(runs, layout)).length;
    expect(parts(run(1, 5, 8), run(2, 8, 10))).toBe(1);
    expect(parts(run(1, 5, 8), run(2, 9, 12))).toBe(2);
    expect(parts(run(1, 5, 8), run(2, 12, 15))).toBe(2);
    expect(parts(run(1, 9, 12), run(2, 5, 8))).toBe(2);
    expect(parts(run(1, 5, 8), run(3, 5, 8))).toBe(2);
    expect(parts(run(1, 0, 0, [0]), run(2, 1, 3))).toBe(2);
    expect(parts(run(1, 5, 8), run(2, 5, 8), run(4, 5, 8), run(5, 7, 9))).toBe(2);
    expect(outlinePath([], layout)).toBe('');
    // Split outlines stay on their own strings.
    const [first, second] = corners(outlinePath([run(1, 5, 8), run(2, 9, 12)], layout));
    expect(box(first).bottom).toBeLessThan(layout.stringY(2));
    expect(box(second).top).toBeGreaterThan(layout.stringY(1));
  });

  it('never rounds a corner past its sides, on the narrowest frets either', () => {
    const layout = layoutOf({ strings: 9, frets: 27 });
    const runs = Array.from({ length: 9 }, (_, i) => run(i + 1, 26 - (i % 2), 27));
    const path = outlinePath(runs, layout);
    expect(path).not.toMatch(/NaN|Infinity/);
    expect(corners(path)).toHaveLength(1);
  });
});

describe('the ribbons', () => {
  it('go from the first note to the last, with a stop at each', () => {
    const layout = layoutOf();
    const [ribbon, ...more] = ribbons([run(2, 5, 8, [5, 7, 8]), run(3, 5, 5, [5])], layout);
    // One note has nothing to blend to.
    expect(more).toEqual([]);
    expect(ribbon).toMatchObject({ string: 2, y: layout.stringY(2), overNut: false });
    expect(ribbon.x1).toBe(layout.fretCenterX(5));
    expect(ribbon.x2).toBe(layout.fretCenterX(8));
    expect(ribbon.notes.map((n) => n.fret)).toEqual([5, 7, 8]);
    expect(ribbon.notes[0].offset).toBe(0);
    expect(ribbon.x1 + ribbon.notes[1].offset * (ribbon.x2 - ribbon.x1)).toBeCloseTo(
      layout.fretCenterX(7),
      6,
    );
    expect(ribbon.notes[2].offset).toBe(1);
  });

  it('run left to right when left-handed, and fit their string', () => {
    const layout = layoutOf({ leftHanded: true });
    const [ribbon] = ribbons([run(1, 0, 3, [0, 2, 3])], layout);
    expect(ribbon.overNut).toBe(true);
    expect(ribbon.x1).toBeLessThan(ribbon.x2);
    expect(ribbon.notes.map((n) => n.fret)).toEqual([3, 2, 0]);
    expect(ribbon.notes.map((n) => n.offset)).toEqual(
      [...ribbon.notes.map((n) => n.offset)].sort((a, b) => a - b),
    );
    for (const frets of [12, 27]) {
      const [widest] = ribbons([run(1, 5, 8)], layoutOf({ frets }));
      expect(widest.width).toBeGreaterThan(2 * layoutOf({ frets }).dotRadius);
      expect(widest.woodWidth).toBeLessThan(STRING_GAP);
    }
  });

  it('follow the notes, not the frets around them', () => {
    const layout = layoutOf();
    const [ribbon] = ribbons([run(1, 5, 9, [6, 8, 6])], layout);
    expect(ribbon.x1).toBe(layout.fretCenterX(6));
    expect(ribbon.notes.map((n) => n.fret)).toEqual([6, 8]);
  });
});

describe('the bracket', () => {
  const parse = (path: string) => {
    const m = /^M([\d.]+) ([\d.]+)V([\d.]+)H([\d.]+)V([\d.]+)$/.exec(path)!;
    return { x1: +m[1], end: +m[2], line: +m[3], x2: +m[4] };
  };

  it('spans the marked frets above the board, with the label on its middle', () => {
    const layout = layoutOf();
    const runs = [run(1, 8, 12), run(2, 5, 10)];
    const { path, label, text } = bracket(runs, 'Pattern 1, frets 5–12', layout);
    const { x1, x2, line, end } = parse(path);
    const [first, last] = [layout.fretSpan(5), layout.fretSpan(12)];
    expect(x1).toBeCloseTo(first.x + 1, 1);
    expect(x2).toBeCloseTo(last.x + last.width - 1, 1);
    expect(end).toBeLessThan(layout.boardTop);
    expect(line).toBe(text.y);
    expect(text.x).toBeCloseTo((x1 + x2) / 2, 1);
    expect(label.y).toBeGreaterThanOrEqual(0);
    expect(label.y + label.height).toBeLessThan(layout.boardTop);
  });

  it('shows under a label wider than it, which stays inside the drawing', () => {
    for (const leftHanded of [false, true]) {
      for (const frets of [12, 27]) {
        const layout = layoutOf({ frets, leftHanded });
        for (const [first, last] of [
          [0, 0],
          [0, 1],
          [12, 12],
          [frets, frets],
        ]) {
          const { path, label } = bracket([run(1, first, last)], 'Pattern 10, frets 10–27', layout);
          const { x1, x2, line } = parse(path);
          expect(x2).toBeGreaterThan(x1);
          expect(label.x).toBeGreaterThanOrEqual(0);
          expect(label.x + label.width).toBeLessThanOrEqual(layout.width);
          const covered = x2 - x1 < label.width + 20;
          expect(line > label.y + label.height, `${first}-${last}`).toBe(covered);
        }
      }
    }
  });

  it('centres a label wider than the drawing', () => {
    const layout = layoutOf({ neckWidth: 200, frets: 12 });
    const { label } = bracket([run(1, 3, 4)], 'x'.repeat(80), layout);
    expect(label.x + label.width / 2).toBeCloseTo(layout.width / 2, 6);
  });
});

describe('what a mark leaves of the contrast', () => {
  /** What every note colour and wire behind the tint keeps; alone on the wood they have 3:1. */
  const TINTED_MINIMUM = 2.5;
  const notes = [...DEGREE_TOKENS, '--fretboard-dot', '--fretboard-root'] as const;

  for (const theme of BUILT_IN_THEMES) {
    for (const scheme of schemesOf(theme)) {
      const tokens = theme.schemes[scheme]!;
      const wood = tokens['--fretboard-wood'];
      const tinted = (under: string) => over(tokens['--fretboard-focus'], under, MARK_TINT);

      it(`keeps strings, wires, outline and notes on the tint in ${theme.name}, ${scheme}`, () => {
        expect(contrastRatio(tokens['--fretboard-string'], tinted(wood))).toBeGreaterThanOrEqual(
          GRAPHIC_MINIMUM,
        );
        for (const token of ['--fretboard-fret', '--fretboard-focus', ...notes] as const) {
          expect(contrastRatio(tokens[token], tinted(wood)), token).toBeGreaterThanOrEqual(
            TINTED_MINIMUM,
          );
        }
        // Strings also cross inlays in it.
        for (const opacity of Object.values(INLAY_OPACITY).flatMap((o) => Object.values(o))) {
          const inlay = over(tokens['--fretboard-inlay'], wood, opacity);
          expect(
            contrastRatio(tokens['--fretboard-string'], tinted(inlay)),
            `inlay ${opacity}`,
          ).toBeGreaterThanOrEqual(TINTED_MINIMUM);
        }
        // And the tint is seen.
        expect(contrastRatio(tinted(wood), wood)).toBeGreaterThan(1.09);
      });

      it(`keeps the notes under the veil visible in ${theme.name}, ${scheme}`, () => {
        for (const surface of ['--surface', '--surface-raised'] as const) {
          const veiled = (color: string) => over(tokens[surface], color, VEIL_OPACITY);
          for (const token of notes) {
            expect(
              contrastRatio(veiled(tokens[token]), veiled(wood)),
              `${token} under ${surface}`,
            ).toBeGreaterThanOrEqual(DIM_MINIMUM);
          }
        }
      });
    }
  }
});
