// Chord diagrams in the neck's look (ADR-68, ADR-70): colours by degree from the core, dots or
// tiles, the board, open strings as notes, and the diagram of before for the plain parts. The
// shapes are the core's own.
import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { CLASSIC_LOOK, DEFAULT_LOOK, type NeckLook } from '../fretboard/look';
import { chordVoicings, getTuning, type ChordVoicing } from '../theory';
import ChordDiagram from './ChordDiagram.svelte';
import {
  BARRE_WIDTH,
  FRET_WIDTH,
  NOTE_EDGE,
  STRING_GAP,
  TILE_RX,
  boardEdges,
  diagramInlays,
  diagramSize,
  diagramWindow,
  fretX,
  isPlainDiagram,
  labelY,
  markerX,
  shapeText,
  stringIndex,
  stringY,
  wireX,
} from './diagram';
import { shapeKey } from './list';

/** The core's shape `key` (`x,3,2,0,1,0`) of `chordId` on C… with this tuning and capo. */
function shape(
  key: string,
  { chordId = 'major', root = 0, tuning = 'guitar-6-standard', capo = 0, maxSpan = 4 } = {},
): ChordVoicing {
  const found = chordVoicings(getTuning(tuning)!, 24, capo, chordId, root, {
    maxSpan,
    limit: 1000,
  }).find((v) => shapeKey(v) === key);
  if (!found) throw new Error(`no ${key}`);
  return found;
}

const openC = () => shape('x,3,2,0,1,0');
/** G major as a barre on the 3rd fret. */
const gBarre = () => shape('3,5,5,4,3,3', { root: 7 });

function draw(voicing: ChordVoicing, props: Record<string, unknown> = {}) {
  return render(ChordDiagram, { voicing, ...props }).container;
}

const all = (c: Element, selector: string) => [...c.querySelectorAll(selector)];
const num = (e: Element | null, name: string) => Number(e!.getAttribute(name));
const look = (part: Partial<NeckLook>): NeckLook => ({ ...CLASSIC_LOOK, ...part });
const DEGREE: NeckLook = look({ noteColors: 'degree' });

/** The bounds of a drawn circle or rect. */
function bounds(e: Element) {
  if (e.localName === 'circle') {
    const [cx, cy, r] = ['cx', 'cy', 'r'].map((a) => num(e, a));
    return { left: cx - r, right: cx + r, top: cy - r, bottom: cy + r };
  }
  const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((a) => num(e, a));
  return { left: x, right: x + w, top: y, bottom: y + h };
}

/** The markup without the ids `$props.id()` gives, which differ from diagram to diagram. */
const markup = (c: Element) => c.innerHTML.replace(/[\w-]+-shading/g, 'ID');

describe('ChordDiagram in a look', () => {
  it('draws as before looks without one, and with plain dots on the classic board', () => {
    expect(isPlainDiagram(undefined)).toBe(true);
    expect(isPlainDiagram(CLASSIC_LOOK)).toBe(true);
    expect(isPlainDiagram(DEFAULT_LOOK)).toBe(false);
    for (const v of [openC(), gBarre()]) {
      for (const props of [{}, { capo: 0, leftHanded: true }]) {
        const before = markup(draw(v, props));
        // The neck's other parts don't reach a diagram.
        for (const plain of [
          CLASSIC_LOOK,
          look({ outside: 'rings', position: 'shape' }),
          look({ outside: 'labels', position: 'ribbons' }),
        ]) {
          expect(markup(draw(v, { ...props, look: plain }))).toBe(before);
        }
      }
    }
    const c = draw(openC(), { look: CLASSIC_LOOK });
    expect(c.querySelector('svg')).not.toHaveAttribute('data-board');
    expect(all(c, '.edge, .inlay, .shading, .open-note')).toHaveLength(0);
    expect(all(c, 'circle.marker[data-marker="open"]')).toHaveLength(2);
    // The wood ends at the outer strings, as ever.
    const wood = c.querySelector('rect.wood')!;
    expect(num(wood, 'y')).toBe(stringY(5, 6));
    expect(num(wood, 'y') + num(wood, 'height')).toBe(stringY(0, 6));
  });

  it('colours every note by its degree from the core, the root square', () => {
    // C: C E G C E. G7 adds F, the ♭7.
    for (const [v, degrees] of [
      [openC(), [0, 4, 7, 0, 4]],
      [shape('3,2,0,0,0,1', { chordId: 'dom7', root: 7 }), [0, 4, 7, 0, 4, 10]],
    ] as const) {
      expect(v.strings.flatMap((s) => (s ? [s.degree] : []))).toEqual(degrees);
      const c = draw(v, { look: DEGREE });
      const notes = all(c, 'g.dot, g.open-note') as SVGGElement[];
      expect(notes).toHaveLength(degrees.length);
      for (const g of notes) {
        const note = v.strings.find((s) => s?.string === Number(g.dataset.string))!;
        expect(g.style.getPropertyValue('--dot-fill')).toMatch(
          new RegExp(`^var\\(--degree-${note.degree}, #[0-9a-f]{6}\\)$`),
        );
        expect(g.dataset.role).toBe(note.degree === 0 ? 'root' : 'tone');
        const outline = g.querySelector('.shape, .ring')!;
        expect(outline.localName).toBe(note.degree === 0 ? 'rect' : 'circle');
      }
      expect(c.querySelector('svg')).toHaveClass('degrees');
    }
    // Plain colours set none: the stylesheet's dot and root colours.
    const plain = draw(openC(), { look: look({ board: 'clean' }) });
    for (const g of all(plain, 'g.dot') as SVGGElement[]) {
      expect(g.style.getPropertyValue('--dot-fill')).toBe('');
    }
  });

  it('draws open strings as rings in their colour, on wood, with their label', () => {
    const v = openC();
    const c = draw(v, { look: DEGREE, label: (n: { interval: string }) => `<${n.interval}>` });
    const window = diagramWindow(v, 0, DEGREE);
    expect(window.openNotes).toBe(true);
    const open = all(c, 'g.open-note') as SVGGElement[];
    // G on the G string (3) and E on the high E string (1); no ○ besides.
    expect(open.map((g) => g.dataset.string)).toEqual(['3', '1']);
    expect(all(c, 'circle.marker')).toHaveLength(0);
    expect(open.map((g) => g.querySelector('text')!.textContent)).toEqual(['<5>', '<3>']);
    const nut = c.querySelector('rect.nut')!;
    const muted = c.querySelector('[data-marker="muted"]')!;
    for (const g of open) {
      const ring = g.querySelector('.ring')!;
      const edge = g.querySelector('.edge')!;
      expect(ring).toHaveAttribute('stroke-width');
      // The wood is around the ring and under it, clear of the nut and inside the drawing.
      const [r, e] = [bounds(ring), bounds(edge)];
      expect(e.left).toBeLessThan(r.left - NOTE_EDGE);
      expect(e.right).toBeLessThan(num(nut, 'x'));
      expect(e.left).toBeGreaterThanOrEqual(0);
      // On its string, in the markers' column.
      const string = Number(g.dataset.string);
      expect((r.top + r.bottom) / 2).toBe(stringY(stringIndex(string, 6), 6));
      expect((r.left + r.right) / 2).toBeCloseTo(markerX(window, false), 6);
      // As tall as a string's space at most, so two open strings don't touch.
      expect(e.bottom - e.top).toBeLessThanOrEqual(STRING_GAP);
    }
    // The × in the same column.
    const xs = muted
      .getAttribute('d')!
      .match(/-?[\d.]+/g)!
      .map(Number)
      .filter((_, i) => i % 2 === 0);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(markerX(window, false), 6);
    // A root on an open string is square: E major's low and high E.
    const e = draw(shape('0,2,2,1,0,0', { root: 4 }), { look: DEGREE });
    const roots = all(e, 'g.open-note[data-role="root"] .ring');
    expect(roots.map((r) => r.localName)).toEqual(['rect', 'rect']);
    // The ring room makes the diagram a little wider, not taller.
    const size = diagramSize(6, 4, true);
    expect(num(c.querySelector('svg'), 'width')).toBe(size.width);
    expect(size.width).toBeGreaterThan(diagramSize(6, 4).width);
    expect(size.height).toBe(diagramSize(6, 4).height);
  });

  it('keeps ○ for open strings with plain colours, whatever the board or notes', () => {
    const c = draw(openC(), { look: look({ notes: 'tiles', board: 'polished' }) });
    expect(all(c, 'g.open-note')).toHaveLength(0);
    expect(all(c, 'circle.marker[data-marker="open"]')).toHaveLength(2);
    expect(diagramWindow(openC(), 0, look({ board: 'polished' })).openNotes).toBe(false);
  });

  it('puts the board past the outer strings and wood around every note, before any note', () => {
    for (const v of [openC(), gBarre()]) {
      for (const notes of ['dots', 'tiles'] as const) {
        const c = draw(v, { look: { ...DEFAULT_LOOK, notes } });
        const wood = bounds(c.querySelector('rect.wood')!);
        expect(wood.top).toBe(boardEdges(6, true).top);
        expect(wood.top).toBe(stringY(5, 6) - STRING_GAP / 2);
        expect(wood.bottom).toBe(stringY(0, 6) + STRING_GAP / 2);
        const dots = all(c, 'g.dot');
        const edges = all(c, '.edge').filter((e) => !e.closest('.open-note'));
        expect(edges).toHaveLength(dots.length);
        dots.forEach((g, i) => {
          const [note, edge] = [bounds(g.querySelector('.shape')!), bounds(edges[i])];
          expect(edge.left).toBeCloseTo(note.left - NOTE_EDGE, 6);
          expect(edge.top).toBeCloseTo(note.top - NOTE_EDGE, 6);
          // On the wood, with its edge.
          expect(edge.top).toBeGreaterThanOrEqual(wood.top - 1e-9);
          expect(edge.bottom).toBeLessThanOrEqual(wood.bottom + 1e-9);
          for (const e of edges) {
            expect(e.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
          }
        });
        // The fret number under the board.
        const label = c.querySelector('.fret-label');
        if (label) {
          expect(num(label, 'y')).toBe(labelY(6, true));
          expect(num(label, 'y') - 6).toBeGreaterThan(wood.bottom);
          expect(num(label, 'y') + 6).toBeLessThanOrEqual(diagramSize(6, 4).height);
        }
      }
    }
  });

  it('draws tiles that fill their fret column between the wires, the root square-cornered', () => {
    const v = gBarre();
    const c = draw(v, { look: look({ notes: 'tiles' }) });
    const window = diagramWindow(v);
    expect(c.querySelector('svg')).toHaveClass('tiles');
    for (const g of all(c, 'g.dot') as SVGGElement[]) {
      const tile = g.querySelector('.shape')!;
      expect(tile.localName).toBe('rect');
      const b = bounds(tile);
      const fret = Number(g.dataset.fret);
      const column = fret - window.firstFret;
      const y = stringY(stringIndex(Number(g.dataset.string), 6), 6);
      // Clear of the wires, its edge too, and inside its string's space.
      expect(b.left - NOTE_EDGE).toBeGreaterThan(wireX(column, window, false));
      expect(b.right + NOTE_EDGE).toBeLessThan(wireX(column + 1, window, false));
      expect(b.right - b.left).toBeGreaterThan(FRET_WIDTH * 0.75);
      expect(b.top - NOTE_EDGE).toBeGreaterThanOrEqual(y - STRING_GAP / 2);
      expect(b.bottom + NOTE_EDGE).toBeLessThanOrEqual(y + STRING_GAP / 2);
      const root = g.dataset.role === 'root';
      expect(num(tile, 'rx')).toBe(root ? 0 : TILE_RX);
      expect(g.querySelectorAll('.inner')).toHaveLength(root ? 1 : 0);
    }
    expect(all(c, '.inner')).toHaveLength(3);
  });

  it('marks the frets of the board by absolute fret: blocks, columns, or none on the classic', () => {
    // An A-shape barre on the 5th fret: frets 5 to 8, the 5th and 7th marked.
    const d = shape('x,5,7,7,7,5', { root: 2 });
    const polished = draw(d, { look: look({ board: 'polished' }) });
    expect(all(polished, 'path.inlay').map((p) => p.getAttribute('data-fret'))).toEqual(['5', '7']);
    const clean = draw(d, { look: look({ board: 'clean' }) });
    const window = diagramWindow(d);
    const columns = all(clean, 'rect.inlay');
    expect(columns.map((p) => p.getAttribute('data-fret'))).toEqual(['5', '7']);
    for (const column of columns) {
      const fret = Number(column.getAttribute('data-fret'));
      const b = bounds(column);
      expect(b.left).toBeGreaterThan(wireX(fret - window.firstFret, window, false));
      expect(b.right).toBeLessThan(wireX(fret - window.firstFret + 1, window, false));
    }
    expect(all(draw(d, { look: look({ noteColors: 'degree' }) }), '.inlay')).toHaveLength(0);
    // The 12th fret's inlay is the double one, stronger: E major on the 12th fret.
    const twelve = draw(shape('12,14,14,13,12,12', { root: 4 }), {
      look: look({ board: 'clean' }),
    });
    const opacities = Object.fromEntries(
      all(twelve, 'rect.inlay').map((r) => [
        r.getAttribute('data-fret'),
        Number(r.getAttribute('fill-opacity')),
      ]),
    );
    expect(Object.keys(opacities)).toEqual(['12', '15']);
    expect(opacities['12']).toBeGreaterThan(opacities['15']);
    // With a capo the frets keep their numbers: capo 2, the C shape as D, frets 3 to 6.
    const capoed = shape('x,5,4,2,3,2', { root: 2, capo: 2 });
    const capo = draw(capoed, { capo: 2, look: look({ board: 'clean' }) });
    expect(all(capo, 'rect.inlay').map((p) => p.getAttribute('data-fret'))).toEqual(['3', '5']);
    expect(diagramInlays(diagramWindow(capoed, 2), false).map((i) => i.fret)).toEqual([3, 5]);
  });

  it('shades the polished board with a gradient of its own, wound strings below', () => {
    const one = draw(openC(), { look: DEFAULT_LOOK });
    const two = draw(openC(), { look: DEFAULT_LOOK });
    const ids = [one, two].map((c) => {
      const gradient = c.querySelector('linearGradient')!;
      expect(c.querySelector('.shading')).toHaveAttribute('fill', `url(#${gradient.id})`);
      return gradient.id;
    });
    expect(ids[0]).not.toBe(ids[1]);
    expect(one.querySelector('svg')).toHaveAttribute('data-board', 'polished');
    // Thicker towards the lowest string; the lower half wound.
    const widths = all(one, 'line.string').map((l) => num(l, 'stroke-width'));
    expect(widths).toEqual([...widths].sort((a, b) => b - a));
    expect(widths[0]).toBeGreaterThan(widths[5]);
    expect(all(one, 'line.winding')).toHaveLength(3);
    // Neither on the other boards.
    for (const board of ['clean', 'classic'] as const) {
      const c = draw(openC(), { look: { ...DEFAULT_LOOK, board } });
      expect(all(c, 'linearGradient, .shading, .winding')).toHaveLength(0);
    }
  });

  it('keeps the barre, with wood on both sides, 3fr and ×', () => {
    const v = gBarre();
    const c = draw(v, { look: DEFAULT_LOOK });
    const [edge, barre] = [c.querySelector('rect.barre-edge')!, c.querySelector('rect.barre')!];
    expect(num(barre, 'width')).toBe(BARRE_WIDTH);
    expect(num(edge, 'width')).toBe(BARRE_WIDTH + 2 * NOTE_EDGE);
    expect(num(edge, 'x') + num(edge, 'width') / 2).toBe(
      fretX(3, diagramWindow(v, 0, DEFAULT_LOOK), false),
    );
    expect(edge.compareDocumentPosition(barre) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const g of all(c, 'g.dot')) {
      expect(barre.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(c.querySelector('.fret-label')?.textContent).toBe('3fr');
    const muted = draw(shape('x,x,0,2,3,2', { root: 2 }), { look: DEFAULT_LOOK });
    expect(all(muted, '[data-marker="muted"]')).toHaveLength(2);
    expect(all(muted, 'g.open-note')).toHaveLength(1);
  });

  it('mirrors everything left-handed: notes, open strings, inlays, the nut', () => {
    const v = shape('x,0,2,2,2,0', { root: 9 });
    const right = draw(v, { look: { ...DEFAULT_LOOK, board: 'clean' } });
    const left = draw(v, { look: { ...DEFAULT_LOOK, board: 'clean' }, leftHanded: true });
    const width = num(right.querySelector('svg'), 'width');
    expect(num(left.querySelector('svg'), 'width')).toBe(width);
    const centre = (c: Element, selector: string) =>
      all(c, selector).map((e) => {
        const b = bounds(e);
        return [(b.left + b.right) / 2, (b.top + b.bottom) / 2];
      });
    for (const selector of ['g.dot .shape', 'g.open-note .ring', 'rect.inlay', '.edge']) {
      const [r, l] = [centre(right, selector), centre(left, selector)];
      expect(l.length).toBeGreaterThan(0);
      l.forEach(([x, y], i) => {
        expect(x).toBeCloseTo(width - r[i][0], 6);
        expect(y).toBe(r[i][1]);
      });
    }
    const nut = left.querySelector('rect.nut')!;
    for (const ring of all(left, '.open-note .edge')) {
      expect(bounds(ring).left).toBeGreaterThan(num(nut, 'x') + num(nut, 'width'));
      expect(bounds(ring).right).toBeLessThanOrEqual(width);
    }
  });

  it('draws the capo as the edge and the capo fret as open strings, in rings', () => {
    const v = shape('x,5,4,2,3,2', { root: 2, capo: 2 });
    const c = draw(v, { capo: 2, look: DEFAULT_LOOK });
    expect(all(c, 'rect.capo')).toHaveLength(1);
    expect(all(c, 'g.open-note').map((g) => g.getAttribute('data-fret'))).toEqual(['2', '2']);
    expect(c.querySelector('.fret-label')?.textContent).toBe('3fr');
    const capo = c.querySelector('rect.capo')!;
    for (const ring of all(c, '.open-note .edge')) {
      expect(bounds(ring).right).toBeLessThan(num(capo, 'x'));
    }
  });

  it.each([
    ['bass-4-standard', 4],
    ['bass-5-standard', 5],
    ['guitar-7-standard', 7],
    ['guitar-9-standard', 9],
  ])('draws %s from the core in every look: %i strings', (id, strings) => {
    const tuning = getTuning(id)!;
    const shapes = chordVoicings(tuning, 24, 0, 'major', 4, { limit: 10 });
    for (const v of shapes) {
      for (const notes of ['dots', 'tiles'] as const) {
        for (const board of ['polished', 'clean', 'classic'] as const) {
          const c = draw(v, { look: { ...DEFAULT_LOOK, notes, board } });
          expect(all(c, 'line.string')).toHaveLength(strings);
          const muted = v.strings.filter((s) => s === null).length;
          const open = v.strings.filter((s) => s?.fret === 0).length;
          expect(all(c, '[data-marker="muted"]')).toHaveLength(muted);
          expect(all(c, 'g.open-note')).toHaveLength(open);
          expect(all(c, 'g.dot')).toHaveLength(strings - muted - open);
          const svg = c.querySelector('svg')!;
          expect(num(svg, 'height')).toBe(diagramSize(strings, 4).height);
          // Everything drawn stays inside the drawing.
          const [w, h] = [num(svg, 'width'), num(svg, 'height')];
          for (const e of all(c, 'rect, circle')) {
            const b = bounds(e);
            expect(b.left).toBeGreaterThanOrEqual(-1);
            expect(b.right).toBeLessThanOrEqual(w + 1);
            expect(b.top).toBeGreaterThanOrEqual(0);
            expect(b.bottom).toBeLessThanOrEqual(h);
          }
        }
      }
    }
  });

  it('keeps the accessible name and role whatever the look', () => {
    const v = openC();
    for (const l of [undefined, CLASSIC_LOOK, DEFAULT_LOOK]) {
      const svg = draw(v, { look: l, ariaLabel: `C: ${shapeText(v)}` }).querySelector('svg')!;
      expect(svg).toHaveAttribute('role', 'img');
      expect(svg).toHaveAttribute('aria-label', 'C: x32010');
      expect(svg.querySelectorAll('[role], [aria-label]')).toHaveLength(0);
    }
  });
});
