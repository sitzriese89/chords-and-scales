import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import Fretboard from './Fretboard.svelte';
import {
  BOARDS,
  CLASSIC_LOOK,
  DEFAULT_LOOK,
  FINGER_TINTS,
  OUTSIDE_STYLES,
  OUTSIDE_TINT,
  POSITION_MARKS,
  VEIL_OPACITY,
  type NeckLook,
} from './look';
import type { FretboardDot, FretPosition, MarkedPosition } from './types';

const dots: FretboardDot[] = [
  { string: 6, fret: 5, label: 'A', role: 'root', degree: 0 },
  { string: 6, fret: 8, label: 'C', role: 'tone', degree: 3 },
  { string: 5, fret: 7, label: 'E', role: 'tone', degree: 7 },
  { string: 4, fret: 5, label: 'G', role: 'dim', degree: 10 },
  { string: 1, fret: 0, label: 'E', role: 'tone', degree: 7 },
];

function dotEl(container: Element, string: number, fret: number): Element {
  const el = container.querySelector(`.dot[data-string="${string}"][data-fret="${fret}"]`);
  if (!el) throw new Error(`no dot at string ${string}, fret ${fret}`);
  return el;
}

/** Centre x of a dot, read from its shape (a circle's centre, or the middle of the square). */
function dotX(container: Element, string: number, fret: number): number {
  const shape = dotEl(container, string, fret).querySelector('.shape')!;
  if (shape.tagName === 'circle') return Number(shape.getAttribute('cx'));
  return Number(shape.getAttribute('x')) + Number(shape.getAttribute('width')) / 2;
}

function viewBoxWidth(container: Element): number {
  return Number(container.querySelector('svg')!.getAttribute('viewBox')!.split(' ')[2]);
}

describe('Fretboard', () => {
  it.each([
    [4, 12],
    [6, 24],
    [9, 27],
  ])('renders %i strings × %i frets', (strings, frets) => {
    const { container } = render(Fretboard, { strings, frets });
    expect(container.querySelectorAll('line.string')).toHaveLength(strings);
    expect(container.querySelectorAll('line.fret')).toHaveLength(frets);
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(strings);
    for (const row of rows) {
      // Open string plus every fret.
      expect(row.querySelectorAll('[role="gridcell"]')).toHaveLength(frets + 1);
    }
  });

  it('draws single and double inlays', () => {
    const { container } = render(Fretboard, { strings: 6, frets: 24 });
    expect(container.querySelectorAll('.inlay[data-fret="5"]')).toHaveLength(1);
    expect(container.querySelectorAll('.inlay[data-fret="12"]')).toHaveLength(2);
    expect(container.querySelectorAll('.inlay[data-fret="24"]')).toHaveLength(2);
    expect(container.querySelectorAll('.inlay[data-fret="4"]')).toHaveLength(0);
  });

  it('mirrors x positions when left-handed', () => {
    const right = render(Fretboard, { strings: 6, frets: 24, dots });
    const width = viewBoxWidth(right.container);
    const rx = dots.map((d) => dotX(right.container, d.string, d.fret));
    right.unmount();

    const left = render(Fretboard, { strings: 6, frets: 24, dots, leftHanded: true });
    expect(viewBoxWidth(left.container)).toBe(width);
    dots.forEach((d, i) => {
      expect(dotX(left.container, d.string, d.fret)).toBeCloseTo(width - rx[i], 6);
    });
    // The nut side flips: the open string is now right of fret 5.
    expect(dotX(left.container, 1, 0)).toBeGreaterThan(dotX(left.container, 6, 5));
  });

  it('draws the root as a square and other notes as circles', () => {
    const { container } = render(Fretboard, { strings: 6, frets: 24, dots });
    expect(dotEl(container, 6, 5).querySelector('.shape')!.tagName).toBe('rect');
    expect(dotEl(container, 6, 8).querySelector('.shape')!.tagName).toBe('circle');
    expect(dotEl(container, 5, 7).querySelector('.shape')!.tagName).toBe('circle');
  });

  it('draws dimmed notes smaller', () => {
    const { container } = render(Fretboard, { strings: 6, frets: 24, dots });
    const dim = Number(dotEl(container, 4, 5).querySelector('circle')!.getAttribute('r'));
    const tone = Number(dotEl(container, 6, 8).querySelector('circle')!.getAttribute('r'));
    expect(dim).toBeLessThan(tone);
  });

  it('draws dimmed notes as rings without a label, still named for assistive tech', () => {
    const { container } = render(Fretboard, { strings: 6, frets: 24, dots });
    const dim = dotEl(container, 4, 5);
    expect(dim.querySelector('circle.shape')).not.toBeNull();
    expect(dim.querySelector('text')).toBeNull();
    expect(dim).toHaveTextContent('');
    // Other dots keep their labels.
    expect(dotEl(container, 6, 8).querySelector('text.label')).toHaveTextContent('C');
    expect(
      screen.getByRole('gridcell', { name: 'String 4, fret 5, G, dimmed' }),
    ).toBeInTheDocument();
  });

  it('uses the roomier ADR-56 neck: 36 units between strings, dots up to 13', () => {
    const { container } = render(Fretboard, { strings: 6, frets: 12, dots });
    const ys = [...container.querySelectorAll('line.string')].map((l) =>
      Number(l.getAttribute('y1')),
    );
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBe(36);
    const cell = container.querySelector('[data-cell="1:3"]')!;
    expect(cell.getAttribute('height')).toBe('36');
    // A full-size dot on a 12-fret neck.
    expect(dotEl(container, 6, 8).querySelector('circle')!.getAttribute('r')).toBe('13');
  });

  it('draws one dot per position, the last one given', () => {
    const { container } = render(Fretboard, {
      strings: 6,
      frets: 24,
      dots: [
        { string: 2, fret: 3, label: 'X', role: 'tone', degree: 2 },
        { string: 2, fret: 3, label: 'Y', role: 'root', degree: 0 },
        { string: 7, fret: 3, label: 'Z', role: 'tone', degree: 2 },
      ],
    });
    expect(container.querySelectorAll('.dot')).toHaveLength(1);
    expect(dotEl(container, 2, 3)).toHaveTextContent('Y');
  });

  it('shows the labels it is given', () => {
    render(Fretboard, { strings: 6, frets: 24, dots });
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByText('C')).toBeInTheDocument();
    // G is dimmed: a ring without a label.
    expect(screen.queryByText('G')).toBeNull();
  });

  it('colours by degree token only when asked', () => {
    const plain = render(Fretboard, { strings: 6, frets: 24, dots });
    expect((dotEl(plain.container, 6, 8) as SVGElement).style.getPropertyValue('--dot-fill')).toBe(
      '',
    );
    plain.unmount();

    const { container } = render(Fretboard, {
      strings: 6,
      frets: 24,
      dots,
      look: { ...CLASSIC_LOOK, noteColors: 'degree' },
    });
    const fill = (el: Element) => (el as SVGElement).style.getPropertyValue('--dot-fill');
    expect(fill(dotEl(container, 6, 8))).toMatch(/^var\(--degree-3,/);
    expect(fill(dotEl(container, 6, 5))).toMatch(/^var\(--degree-0,/);
    // Grey outside notes keep the dim colour.
    expect(fill(dotEl(container, 4, 5))).toBe('');
  });

  it('names every position for assistive tech', () => {
    render(Fretboard, { strings: 6, frets: 24, dots });
    expect(screen.getByRole('grid', { name: 'Fretboard' })).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: 'String 6, fret 5, A, root' })).toBeInTheDocument();
    expect(
      screen.getByRole('gridcell', { name: 'String 4, fret 5, G, dimmed' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: 'String 1, open, E' })).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: 'String 3, fret 2' })).toBeInTheDocument();
  });

  it('rings selected positions in the shape of their dot, and names them selected', () => {
    const { container } = render(Fretboard, {
      strings: 6,
      frets: 24,
      capo: 1,
      dots,
      selected: [
        { string: 6, fret: 5 },
        { string: 6, fret: 8 },
        { string: 3, fret: 2 },
        // Off the neck or below the capo: not drawn.
        { string: 7, fret: 2 },
        { string: 2, fret: 0 },
      ],
    });
    const rings = [...container.querySelectorAll<SVGElement>('.selection')];
    expect(rings.map((r) => [r.dataset.string, r.dataset.fret, r.tagName])).toEqual([
      ['6', '5', 'rect'],
      ['6', '8', 'circle'],
      ['3', '2', 'circle'],
    ]);
    expect(
      screen.getByRole('gridcell', { name: 'String 6, fret 5, A, root, selected' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('gridcell', { name: 'String 3, fret 2, selected' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: 'String 5, fret 7, E' })).toBeInTheDocument();
  });

  it('emits the clicked position', async () => {
    const onactivate = vi.fn();
    render(Fretboard, { strings: 6, frets: 24, dots, onactivate });
    await fireEvent.click(screen.getByRole('gridcell', { name: 'String 5, fret 7, E' }));
    expect(onactivate).toHaveBeenCalledExactlyOnceWith({ string: 5, fret: 7 });
    await fireEvent.click(screen.getByRole('gridcell', { name: 'String 2, fret 11' }));
    expect(onactivate).toHaveBeenLastCalledWith({ string: 2, fret: 11 });
  });

  it('has one tab stop, starting on the root', () => {
    render(Fretboard, { strings: 6, frets: 24, dots });
    const stops = screen.getAllByRole('gridcell').filter((c) => c.getAttribute('tabindex') === '0');
    expect(stops).toHaveLength(1);
    expect(stops[0]).toHaveAccessibleName('String 6, fret 5, A, root');
  });

  it('moves with arrow keys and activates with Enter and Space', async () => {
    const onactivate = vi.fn();
    render(Fretboard, { strings: 6, frets: 24, dots, onactivate });
    const root = screen.getByRole('gridcell', { name: 'String 6, fret 5, A, root' });
    root.focus();

    await fireEvent.keyDown(root, { key: 'ArrowRight' });
    const next = screen.getByRole('gridcell', { name: 'String 6, fret 6' });
    expect(next).toHaveFocus();
    expect(next).toHaveAttribute('tabindex', '0');
    expect(root).toHaveAttribute('tabindex', '-1');

    await fireEvent.keyDown(next, { key: 'ArrowUp' });
    const up = screen.getByRole('gridcell', { name: 'String 5, fret 6' });
    expect(up).toHaveFocus();

    await fireEvent.keyDown(up, { key: 'Enter' });
    expect(onactivate).toHaveBeenLastCalledWith({ string: 5, fret: 6 });
    await fireEvent.keyDown(up, { key: ' ' });
    expect(onactivate).toHaveBeenCalledTimes(2);

    await fireEvent.keyDown(up, { key: 'Home' });
    expect(screen.getByRole('gridcell', { name: 'String 5, open' })).toHaveFocus();
  });

  it('mirrors left/right arrow keys when left-handed', async () => {
    render(Fretboard, { strings: 6, frets: 24, dots, leftHanded: true });
    const root = screen.getByRole('gridcell', { name: 'String 6, fret 5, A, root' });
    root.focus();
    await fireEvent.keyDown(root, { key: 'ArrowRight' });
    expect(screen.getByRole('gridcell', { name: 'String 6, fret 4' })).toHaveFocus();
  });

  it('shades frets below the capo and leaves them out of the grid', () => {
    const { container } = render(Fretboard, {
      strings: 6,
      frets: 24,
      capo: 3,
      dots: [...dots, { string: 3, fret: 2, label: 'A', role: 'tone', degree: 0 }],
    });
    expect(container.querySelector('.capo')).not.toBeNull();
    expect(screen.queryAllByRole('gridcell', { name: /^String 1, (open|fret [12])(,|$)/ })).toEqual(
      [],
    );
    expect(screen.getByRole('gridcell', { name: 'String 1, fret 3' })).toBeInTheDocument();
    // The open-string dot and the dot below the capo are not drawn.
    expect(container.querySelector('.dot[data-fret="0"]')).toBeNull();
    expect(container.querySelector('.dot[data-fret="2"]')).toBeNull();
    for (const row of screen.getAllByRole('row')) {
      expect(row.querySelectorAll('[role="gridcell"]')).toHaveLength(24 - 3 + 1);
    }
  });
});

describe('Fretboard looks (ADR-61)', () => {
  /** A root and a third outside the position, and one of each in it. */
  const notes: FretboardDot[] = [
    ...dots,
    { string: 2, fret: 10, label: 'A', role: 'dim', degree: 12 },
  ];
  const draw = (look?: Partial<NeckLook>, props: Record<string, unknown> = {}) =>
    render(Fretboard, {
      strings: 6,
      frets: 24,
      dots: notes,
      ...(look ? { look: { ...CLASSIC_LOOK, ...look } } : {}),
      ...props,
    }).container;
  const shape = (container: Element, string: number, fret: number) =>
    dotEl(container, string, fret).querySelector('.shape')!;
  const num = (el: Element, name: string) => Number(el.getAttribute(name));
  const fill = (el: Element) => (el as SVGElement).style.getPropertyValue('--dot-fill');

  it('draws the classic look without one', () => {
    const none = render(Fretboard, { strings: 6, frets: 24, dots: notes });
    const html = none.container.innerHTML;
    none.unmount();
    expect(draw({})!.innerHTML).toBe(html);
    // As before looks: nothing behind the notes, the outside root a grey ring like the others.
    expect(html).not.toMatch(/class="(edge|inner)/);
  });

  it('draws outside notes as rings in their colour, the root square', () => {
    const container = draw({ ...DEFAULT_LOOK, board: 'classic' });
    expect(fill(dotEl(container, 4, 5))).toMatch(/^var\(--degree-10,/);
    expect(fill(dotEl(container, 2, 10))).toMatch(/^var\(--degree-0,/);
    expect(dotEl(container, 4, 5)).toHaveClass('rings');
    expect(shape(container, 4, 5).tagName).toBe('circle');
    expect(shape(container, 2, 10).tagName).toBe('rect');
    expect(dotEl(container, 4, 5).querySelector('text')).toBeNull();
    // Hollow notes have no edge on the classic board, filled ones do.
    expect(dotEl(container, 4, 5).querySelector('.edge')).toBeNull();
    expect(dotEl(container, 6, 8).querySelector('.edge')).not.toBeNull();
  });

  it('draws outside notes as small filled points with an edge', () => {
    const container = draw({ outside: 'points' });
    expect(num(shape(container, 4, 5), 'r')).toBe(num(shape(container, 6, 8), 'r') / 2);
    expect(shape(container, 2, 10).tagName).toBe('rect');
    const edge = dotEl(container, 4, 5).querySelector('circle.edge')!;
    expect(num(edge, 'r')).toBeGreaterThan(num(shape(container, 4, 5), 'r'));
    expect(dotEl(container, 4, 5).querySelector('text')).toBeNull();
  });

  it('draws outside notes as tints with their label, the root square-cornered', () => {
    const container = draw({ outside: 'labels', noteColors: 'degree' });
    const tint = shape(container, 4, 5);
    expect(tint.getAttribute('fill-opacity')).toBe(String(OUTSIDE_TINT));
    expect(num(tint, 'rx')).toBeGreaterThan(0);
    expect(num(shape(container, 2, 10), 'rx')).toBe(0);
    expect(dotEl(container, 4, 5)).toHaveTextContent('G');
    // Opaque wood under the tint, so its contrast is the one look.test.ts measures.
    expect(dotEl(container, 4, 5).querySelector('rect.edge')!.getAttribute('width')).toBe(
      tint.getAttribute('width'),
    );
    // Among dots a tint is as wide as a dot.
    expect(num(tint, 'width')).toBeCloseTo(2 * num(shape(container, 6, 8), 'r'), 6);
  });

  it('gives plain outside notes the plain colours, the root its own', () => {
    for (const outside of ['rings', 'points', 'labels'] as const) {
      const container = draw({ outside });
      expect(fill(dotEl(container, 4, 5)), outside).toMatch(/^var\(--fretboard-dot,/);
      expect(fill(dotEl(container, 2, 10)), outside).toMatch(/^var\(--fretboard-root,/);
      expect(fill(dotEl(container, 6, 8)), outside).toBe('');
    }
  });

  it('draws grey outside notes as before, whatever the rest', () => {
    const classic = draw();
    const container = draw({ ...DEFAULT_LOOK, outside: 'grey', board: 'classic' });
    for (const [string, fret] of [
      [4, 5],
      [2, 10],
    ]) {
      expect(dotEl(container, string, fret).outerHTML).toBe(dotEl(classic, string, fret).outerHTML);
    }
  });

  it('draws tiles that fill their fret space, the root with square corners and an outline', () => {
    const container = draw({ notes: 'tiles' });
    const cell = container.querySelector('[data-cell="6:8"]')!;
    const tile = shape(container, 6, 8);
    expect(num(tile, 'x')).toBeCloseTo(num(cell, 'x') + 2.5, 6);
    expect(num(tile, 'width')).toBeCloseTo(num(cell, 'width') - 5, 6);
    expect(num(tile, 'rx')).toBe(6);
    expect(num(shape(container, 6, 5), 'rx')).toBe(0);
    expect(dotEl(container, 6, 5).querySelector('rect.inner')).not.toBeNull();
    expect(dotEl(container, 6, 8).querySelector('.inner')).toBeNull();
    expect(dotEl(container, 6, 8)).toHaveTextContent('C');
    // Tints fill it too.
    const tint = shape(draw({ notes: 'tiles', outside: 'labels' }), 4, 5);
    expect(num(tint, 'width')).toBeCloseTo(
      num(container.querySelector('[data-cell="4:5"]')!, 'width') - 5,
      6,
    );
  });

  it('keeps the same names for assistive tech in every look', () => {
    const names = (container: Element) =>
      [...container.querySelectorAll('[role="gridcell"]')].map((c) => c.getAttribute('aria-label'));
    const classic = names(draw());
    expect(classic).toContain('String 2, fret 10, A, dimmed');
    for (const outside of OUTSIDE_STYLES) {
      expect(names(draw({ ...DEFAULT_LOOK, notes: 'tiles', outside }))).toEqual(classic);
    }
  });

  it('rings a selected note in its shape', () => {
    const selected = [
      { string: 6, fret: 5 },
      { string: 6, fret: 8 },
      { string: 2, fret: 10 },
      { string: 4, fret: 5 },
      { string: 3, fret: 2 },
    ];
    const rings = (look: Partial<NeckLook>) =>
      [...draw(look, { selected }).querySelectorAll('.selection')].map((r) =>
        r.tagName === 'rect' ? (num(r, 'rx') > 4 ? 'rounded' : 'square') : 'circle',
      );
    expect(rings({})).toEqual(['square', 'circle', 'circle', 'circle', 'circle']);
    expect(rings(DEFAULT_LOOK)).toEqual(['square', 'circle', 'square', 'circle', 'circle']);
    expect(rings({ notes: 'tiles', outside: 'labels' })).toEqual([
      'square',
      'rounded',
      'square',
      'rounded',
      'circle',
    ]);
  });

  it('draws a narrower neck when asked', () => {
    const container = draw({}, { neckWidth: 700, frets: 12 });
    expect(viewBoxWidth(container)).toBeLessThan(800);
  });

  it('draws the classic board as before: inlay dots, nothing on the wood or the wires', () => {
    for (const container of [draw(), draw({ ...DEFAULT_LOOK, board: 'classic' })]) {
      expect(container.querySelectorAll('circle.inlay')).toHaveLength(12);
      expect(container.querySelector('defs, .shading, .glint, .binding, .winding')).toBeNull();
      expect(container.querySelector('.polished, .clean')).toBeNull();
      expect(container.querySelector('.nut')!.hasAttribute('rx')).toBe(false);
    }
  });

  it('draws the polished board: shaded, with blocks, glinting wires, edges and wound strings', () => {
    for (const [strings, frets] of [
      [4, 12],
      [6, 24],
      [9, 27],
    ]) {
      const container = draw({ board: 'polished' }, { strings, frets, capo: 2 });
      const svg = container.querySelector('svg')!;
      expect(svg).toHaveClass('polished');
      const board = container.querySelector('.board')!;
      const shading = container.querySelector('.shading')!;
      // Over the board only: there is no wood under the open strings.
      for (const name of ['x', 'y', 'width', 'height']) {
        expect(num(shading, name)).toBe(num(board, name));
      }
      const id = container.querySelector('linearGradient')!.id;
      expect(shading.getAttribute('fill')).toBe(`url(#${id})`);
      const marked = frets === 12 ? 5 : frets === 24 ? 10 : 11;
      expect(container.querySelectorAll('path.inlay')).toHaveLength(marked);
      expect(container.querySelector('path.inlay[data-fret="12"]')).not.toBeNull();
      expect(container.querySelectorAll('.glint')).toHaveLength(frets);
      expect(container.querySelectorAll('.binding')).toHaveLength(2);
      const wound = [...container.querySelectorAll('.winding')].map((w) => num(w, 'data-string'));
      expect(Math.max(...wound)).toBe(strings);
      expect(wound).toHaveLength(Math.ceil(strings / 2));
      for (const s of wound) {
        const string = container.querySelector(`.string[data-string="${s}"]`)!;
        const winding = container.querySelector(`.winding[data-string="${s}"]`)!;
        expect(num(winding, 'stroke-width')).toBeLessThan(num(string, 'stroke-width'));
      }
    }
  });

  it('gives every polished neck in the page its own gradient', () => {
    const ids = [draw({ board: 'polished' }), draw({ board: 'polished' })].map(
      (c) => c.querySelector('linearGradient')!.id,
    );
    expect(new Set(ids).size).toBe(2);
  });

  it('mirrors the blocks when left-handed and keeps the light where it is', () => {
    const right = draw({ board: 'polished' });
    const left = draw({ board: 'polished' }, { leftHanded: true });
    const width = viewBoxWidth(right);
    const block = (c: Element) =>
      [
        ...c
          .querySelector('path.inlay[data-fret="3"]')!
          .getAttribute('d')!
          .matchAll(/[ML]([\d.]+)/g),
      ].map((m) => Number(m[1]));
    block(left).forEach((x, i) => expect(x).toBeCloseTo(width - block(right)[i], 1));
    for (const container of [right, left]) {
      const [wire, glint] = ['.fret', '.glint'].map((s) => num(container.querySelector(s)!, 'x1'));
      expect(glint).toBeLessThan(wire);
    }
  });

  it('draws the clean board: marked frets as columns, thinner strings', () => {
    const container = draw({ board: 'clean' });
    expect(container.querySelector('svg')).toHaveClass('clean');
    expect(container.querySelector('defs, .shading, .glint, .binding, .winding')).toBeNull();
    const columns = [...container.querySelectorAll('rect.inlay')];
    expect(columns.map((c) => num(c, 'data-fret'))).toEqual([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
    const board = container.querySelector('.board')!;
    for (const c of columns) expect(num(c, 'height')).toBe(num(board, 'height'));
    const opacity = (fret: number) =>
      num(container.querySelector(`rect.inlay[data-fret="${fret}"]`)!, 'fill-opacity');
    expect(opacity(12)).toBeGreaterThan(opacity(9));
    const string = (c: Element) =>
      num(c.querySelector('.string[data-string="6"]')!, 'stroke-width');
    expect(string(container)).toBeCloseTo(string(draw()) * 0.8, 6);
  });

  it('puts the wood behind every note on a polished or clean board', () => {
    for (const board of BOARDS.filter((b) => b !== 'classic')) {
      for (const outside of OUTSIDE_STYLES) {
        const container = draw({ noteColors: 'degree', outside, board });
        for (const note of container.querySelectorAll('g.dot')) {
          expect(note.firstElementChild, `${board} ${outside}`).toHaveClass('edge');
        }
      }
    }
  });
});

describe('Fretboard marks (ADR-65)', () => {
  const mark: MarkedPosition = {
    label: 'Pattern 1, frets 5–8',
    strings: [
      { string: 6, first: 5, last: 8, notes: [5, 8] },
      { string: 5, first: 7, last: 7, notes: [7] },
    ],
  };
  const draw = (look: Partial<NeckLook>, props: Record<string, unknown> = {}) =>
    render(Fretboard, {
      strings: 6,
      frets: 24,
      dots,
      mark,
      look: { ...DEFAULT_LOOK, ...look },
      ...props,
    }).container;
  const height = (container: Element) =>
    Number(container.querySelector('svg')!.getAttribute('viewBox')!.split(' ')[3]);
  /** Whether `a` is painted before (under) `b`. */
  const before = (a: Element | null, b: Element | null) =>
    Boolean(a!.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING);
  const MARKS = POSITION_MARKS.filter((position) => position !== 'none');
  const PARTS =
    '.mark-tint, .mark-outline, .veil, .ribbons, .bracket, .focus-ring, .in-range, .finger-tints, .fingers';

  it('draws the same neck as ever without a mark, whatever the look says', () => {
    for (const look of [CLASSIC_LOOK, { ...DEFAULT_LOOK, board: 'classic' } as NeckLook]) {
      const html = (position: NeckLook['position'], to: MarkedPosition | null) =>
        // Ids are unique, so not the same.
        draw({ ...look, position }, { mark: to }).innerHTML.replace(/id="[^"]*"/g, '');
      const plain = html('none', null);
      expect(html('none', mark)).toBe(plain);
      for (const position of MARKS) {
        expect(html(position, null), position).toBe(plain);
        // Nothing of it on the neck.
        const off = [
          { string: 9, first: 5, last: 8, notes: [5] },
          { string: 1, first: 25, last: 27, notes: [25] },
        ];
        expect(html(position, { label: 'Off', strings: off }), position).toBe(plain);
        expect(html(position, { label: 'Empty', strings: [] }), position).toBe(plain);
      }
      expect(plain).not.toMatch(/bracket|mark-|veil|ribbon|focus-ring|in-range|marked/);
    }
  });

  it('draws the parts of each mark, all with the bracket and bold fret numbers', () => {
    const plain = draw({ position: 'none' });
    expect(plain.querySelector(PARTS)).toBeNull();
    const parts = {
      shape: ['.mark-tint', '.mark-outline'],
      ribbons: ['.ribbons'],
      bracket: [],
      spotlight: ['.veil', '.mark-outline'],
      // Without fingers; below with.
      fingers: [],
    };
    for (const position of MARKS) {
      const container = draw({ position });
      for (const part of ['.mark-tint', '.mark-outline', '.veil', '.ribbons']) {
        const drawn = container.querySelector(part) !== null;
        expect(drawn, `${position} ${part}`).toBe(
          (parts[position as keyof typeof parts] as string[]).includes(part),
        );
      }
      expect(container.querySelector('.bracket text')).toHaveTextContent('Pattern 1, frets 5–8');
      expect(height(container)).toBeGreaterThan(height(plain));
      const bold = [...container.querySelectorAll('.fret-number.in-range')].map(
        (n) => n.textContent,
      );
      expect(bold.sort()).toEqual(['5', '6', '7', '8']);
      // One number per fret.
      const numbers = [...container.querySelectorAll('.fret-number')].map((n) => n.textContent);
      expect(new Set(numbers).size).toBe(numbers.length);
    }
  });

  it('never covers the notes of the position, and only the spotlight covers the others', () => {
    const inside = (container: Element) => dotEl(container, 6, 5);
    const outside = (container: Element) => dotEl(container, 4, 5);
    for (const position of MARKS) {
      const container = draw({ position });
      for (const part of container.querySelectorAll(
        '.mark-tint, .mark-outline, .veil, .ribbons, .bracket',
      )) {
        expect(before(part, inside(container)), position).toBe(true);
      }
      expect(before(container.querySelector('.bracket'), container.querySelector('.cell'))).toBe(
        true,
      );
    }
    for (const style of OUTSIDE_STYLES) {
      const container = draw({ position: 'spotlight', outside: style });
      // Grey rings are as faint as they may be, so they stay over the veil.
      expect(before(outside(container), container.querySelector('.veil')), style).toBe(
        style !== 'grey',
      );
    }
  });

  it('leaves the marked frets out of the veil', () => {
    const container = draw({ position: 'spotlight' });
    const veil = container.querySelector('.veil')!;
    const outline = container.querySelector('.mark-outline')!.getAttribute('d')!;
    expect(veil.getAttribute('fill-rule')).toBe('evenodd');
    expect(veil.getAttribute('fill-opacity')).toBe(String(VEIL_OPACITY));
    expect(veil.getAttribute('d')!.endsWith(outline)).toBe(true);
  });

  it("blends a ribbon between its notes' colours, over the nut for an open string", () => {
    const open: MarkedPosition = {
      label: 'Frets 0–8',
      strings: [
        ...mark.strings,
        { string: 1, first: 0, last: 3, notes: [0, 3] },
        { string: 2, first: 0, last: 3, notes: [] },
      ],
    };
    const stops = (container: Element, string: number) => {
      const ribbon = container.querySelector(`.ribbon[data-string="${string}"]`)!;
      const id = /^url\(#(.*)\)$/.exec(ribbon.getAttribute('stroke')!)![1];
      return [...container.querySelectorAll(`[id="${id}"] stop`)].map((s) =>
        (s as SVGElement).getAttribute('style'),
      );
    };
    for (const leftHanded of [false, true]) {
      const props = {
        mark: open,
        leftHanded,
        dots: [...dots, { string: 1, fret: 3, label: 'G', role: 'tone', degree: 10 }],
      };
      const container = draw({ position: 'ribbons' }, props);
      const drawn = [...container.querySelectorAll('.ribbon')].map((r) =>
        r.getAttribute('data-string'),
      );
      // Not for a string with one note or none.
      expect(drawn).toEqual(['1', '6']);
      const colors = leftHanded ? [3, 0] : [0, 3];
      stops(container, 6).forEach((style, i) =>
        expect(style).toContain(`var(--degree-${colors[i]},`),
      );
      expect(container.querySelectorAll('.ribbons .nut')).toHaveLength(1);
      const plain = draw({ position: 'ribbons', noteColors: 'plain' }, props);
      const tokens = ['--fretboard-root', '--fretboard-dot'];
      stops(plain, 6).forEach((style, i) =>
        expect(style).toContain(`var(${tokens[leftHanded ? 1 - i : i]},`),
      );
    }
  });

  it('gives every neck its own ribbon gradients', () => {
    const ids = [draw({ position: 'ribbons' }), draw({ position: 'ribbons' })].flatMap((c) =>
      [...c.querySelectorAll('.ribbons linearGradient')].map((g) => g.id),
    );
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it('puts the wood behind every note, on a classic board too', () => {
    for (const position of MARKS) {
      const container = draw({ ...CLASSIC_LOOK, position });
      for (const note of container.querySelectorAll('g.dot')) {
        expect(note.firstElementChild, position).toHaveClass('edge');
      }
    }
  });

  it('marks only what can be played: nothing behind the capo or past the last fret', () => {
    const numbers = (props: Record<string, unknown>) =>
      [...draw({}, props).querySelectorAll('.in-range')]
        .map((n) => Number(n.textContent))
        .sort((a, b) => a - b);
    expect(numbers({ capo: 7 })).toEqual([7, 8]);
    expect(
      numbers({ frets: 12, mark: { ...mark, strings: [{ ...mark.strings[0], last: 20 }] } }),
    ).toEqual([5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('keeps the names, the grid and its one tab stop', () => {
    const cells = (container: Element) =>
      [...container.querySelectorAll('[role="gridcell"]')].map((c) => [
        c.getAttribute('aria-label'),
        c.getAttribute('tabindex'),
      ]);
    const plain = cells(draw({ position: 'none' }));
    for (const position of MARKS) {
      const container = draw({ position });
      expect(cells(container)).toEqual(plain);
      // Decoration: not for a screen reader.
      for (const part of container.querySelectorAll(PARTS)) {
        if (part.classList.contains('in-range')) continue;
        expect(part.getAttribute('aria-hidden'), part.getAttribute('class')!).toBe('true');
      }
    }
  });

  it('has a focus ring of its own on the focused cell, which moves with it', async () => {
    const container = draw({});
    const ringed = () => container.querySelectorAll('.focus-ring');
    const start = screen.getByRole('gridcell', { name: 'String 6, fret 5, A, root' });
    start.focus();
    expect(ringed()).toHaveLength(1);
    expect(start.nextElementSibling).toHaveClass('focus-ring');
    // On wood, and as large as the cell.
    const [casing, ring] = ringed()[0].querySelectorAll('rect');
    expect(casing).toHaveClass('casing');
    for (const name of ['x', 'y', 'width', 'height']) {
      expect(ring.getAttribute(name)).toBe(start.getAttribute(name));
    }
    await fireEvent.keyDown(start, { key: 'ArrowRight' });
    const next = screen.getByRole('gridcell', { name: 'String 6, fret 6' });
    expect(next).toHaveFocus();
    expect(ringed()).toHaveLength(1);
    expect(next.nextElementSibling).toHaveClass('focus-ring');
  });
});

describe('Fretboard finger lanes (ADR-67)', () => {
  const notes: FretboardDot[] = [
    ...dots,
    { string: 2, fret: 2, label: 'C♯', role: 'tone', degree: 4 },
  ];
  const mark: MarkedPosition = {
    label: 'Frets 0–8',
    strings: [1, 2, 4, 5, 6].map((string) => ({ string, first: 0, last: 8, notes: [] })),
    fingers: [
      { string: 6, fret: 5, finger: 1 },
      { string: 6, fret: 8, finger: 4 },
      { string: 5, fret: 7, finger: null },
      { string: 2, fret: 2, finger: 2 },
      { string: 1, fret: 0, finger: 0 },
      // A dimmed note, no note, and off the neck.
      { string: 4, fret: 5, finger: 1 },
      { string: 3, fret: 5, finger: 1 },
      { string: 9, fret: 5, finger: 1 },
    ],
  };
  const draw = (props: Record<string, unknown> = {}) =>
    render(Fretboard, {
      strings: 6,
      frets: 24,
      dots: notes,
      mark,
      look: { ...DEFAULT_LOOK, position: 'fingers' },
      ...props,
    }).container;
  const at = (element: Element) =>
    `${element.getAttribute('data-string')}:${element.getAttribute('data-fret')}`;
  const badges = (container: Element) =>
    Object.fromEntries(
      [...container.querySelectorAll('.finger')].map((badge) => [at(badge), badge.textContent]),
    );
  const tints = (container: Element) =>
    [...container.querySelectorAll('.finger-tint')].map((tint) => [
      at(tint),
      Number(tint.getAttribute('fill-opacity')),
    ]);
  const names = (container: Element) =>
    [...container.querySelectorAll('[role="gridcell"]')].map((c) => c.getAttribute('aria-label')!);
  const before = (a: Element, b: Element) =>
    Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  it('gives each note with a finger its number, and the pressed ones a tint', () => {
    const container = draw();
    expect(badges(container)).toEqual({ '6:5': '1', '6:8': '4', '2:2': '2', '1:0': '0' });
    expect(tints(container)).toEqual([
      ['6:5', FINGER_TINTS[0]],
      ['6:8', FINGER_TINTS[3]],
      ['2:2', FINGER_TINTS[1]],
    ]);
    expect(container.querySelector('.mark-outline, .mark-tint, .veil')).toBeNull();
    expect(container.querySelector('.bracket')).not.toBeNull();
  });

  it('draws nothing of it with another mark, or without one', () => {
    for (const position of POSITION_MARKS.filter((p) => p !== 'fingers')) {
      const container = draw({ look: { ...DEFAULT_LOOK, position } });
      expect(container.querySelector('.finger, .finger-tint'), position).toBeNull();
    }
    expect(draw({ mark: null }).querySelector('.finger, .finger-tint')).toBeNull();
    expect(draw({ mark: { ...mark, fingers: undefined } }).querySelector('.finger')).toBeNull();
  });

  it('draws tints under wires and strings, badges over everything', () => {
    const container = draw({ selected: [{ string: 6, fret: 5 }] });
    const group = container.querySelector('.finger-tints')!;
    for (const over of ['.fret', '.string', '.dot']) {
      for (const element of container.querySelectorAll(over)) {
        expect(before(group, element)).toBe(true);
      }
    }
    const numbers = container.querySelector('.fingers')!;
    for (const under of ['.dot', '.selection', '.cell']) {
      for (const element of container.querySelectorAll(under)) {
        expect(before(element, numbers)).toBe(true);
      }
    }
    for (const part of [group, numbers]) expect(part.getAttribute('aria-hidden')).toBe('true');
  });

  it('puts wood under the ring of a selected note on a tint', () => {
    const edges = (selected: FretPosition[]) =>
      draw({ selected }).querySelectorAll('.finger-tints .edge').length;
    expect(edges([])).toBe(0);
    expect(
      edges([
        { string: 6, fret: 5 },
        { string: 1, fret: 0 },
        { string: 3, fret: 5 },
      ]),
    ).toBe(1);
  });

  it('says the finger in the name of the cell, only with this mark', () => {
    const spoken = names(draw({ selected: [{ string: 6, fret: 8 }] }));
    expect(spoken).toContain('String 6, fret 5, A, root, finger 1');
    expect(spoken).toContain('String 6, fret 8, C, finger 4, selected');
    expect(spoken).toContain('String 5, fret 7, E');
    expect(spoken).toContain('String 4, fret 5, G, dimmed');
    // "open" is in the name already.
    expect(spoken).toContain('String 1, open, E');
    expect(spoken.filter((name) => name.includes('finger'))).toHaveLength(3);
    const plain = names(draw({ look: CLASSIC_LOOK }));
    for (const position of POSITION_MARKS.filter((p) => p !== 'fingers')) {
      expect(names(draw({ look: { ...DEFAULT_LOOK, position } })), position).toEqual(plain);
    }
  });

  it('calls an open string on the capo fret open', () => {
    const container = draw({
      capo: 2,
      mark: { ...mark, fingers: [{ string: 2, fret: 2, finger: 0 }] },
    });
    expect(badges(container)).toEqual({ '2:2': '0' });
    expect(tints(container)).toEqual([]);
    expect(names(container)).toContain('String 2, fret 2, C♯, open');
  });
});
