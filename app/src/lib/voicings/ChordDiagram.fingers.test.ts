// Finger numbers on chord diagrams (ADR-67, ADR-69, ADR-74): with the look's *Fingers* mark each
// fretted note the core gives a finger has a badge, clear of its label and of every other note,
// and the diagram's name adds the fingering. The shapes and fingers are the core's own.
import { render } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK, POSITION_MARKS, type NeckLook } from '../fretboard/look';
import { chordVoicings, getTuning, type ChordVoicing } from '../theory';
import ChordDiagram from './ChordDiagram.svelte';
import { FINGER_OUTLINE, FINGER_RADIUS, FINGER_SIZE, fingerText, showsFingers } from './diagram';
import { shapeKey } from './list';

const FINGERS: NeckLook = { ...DEFAULT_LOOK, position: 'fingers' };

interface Options {
  chordId?: string;
  root?: number;
  tuning?: string;
  capo?: number;
  maxSpan?: number;
}

/** The core's shapes of `chordId` on `root`, best first. */
function shapes({
  chordId = 'major',
  root = 0,
  tuning = 'guitar-6-standard',
  capo = 0,
  maxSpan = 4,
}: Options = {}): ChordVoicing[] {
  return chordVoicings(getTuning(tuning)!, 24, capo, chordId, root, { maxSpan, limit: 1000 });
}

/** One of the core's shapes, by its key (`x,3,2,0,1,0`). */
function shape(key: string, options: Options = {}): ChordVoicing {
  const found = shapes(options).find((v) => shapeKey(v) === key);
  if (!found) throw new Error(`no ${key}`);
  return found;
}

function draw(voicing: ChordVoicing, props: Record<string, unknown> = {}) {
  return render(ChordDiagram, { voicing, ariaLabel: 'C: shape', ...props }).container;
}

const num = (e: Element, name: string) => Number(e.getAttribute(name));

/** The badges as `string:fret=finger`, lowest string first. */
const badges = (c: Element) =>
  [...c.querySelectorAll<SVGGElement>('.fingers .finger')].map(
    (g) => `${g.dataset.string}:${g.dataset.fret}=${g.textContent!.trim()}`,
  );

const name = (c: Element) => c.querySelector('svg')!.getAttribute('aria-label');

describe('finger numbers on chord diagrams', () => {
  it("draws the core's fingers with Fingers, and names them lowest string first", () => {
    const c = draw(shape('x,3,2,0,1,0'), { look: FINGERS, ariaLabel: 'C: x32010' });
    expect(name(c)).toBe('C: x32010, fingers x 3 2 0 1 0');
    // Fretted notes only: the open strings' 0 is said by their rings, and in the name.
    expect(badges(c)).toEqual(['5:3=3', '4:2=2', '2:1=1']);
    expect(c.querySelector('.fingers')).toHaveAttribute('aria-hidden', 'true');
    // No tint on a diagram.
    expect(c.querySelector('.finger-tint')).toBeNull();
    const circle = c.querySelector('.finger circle')!;
    expect(num(circle, 'r')).toBe(FINGER_RADIUS);
    expect(num(circle, 'stroke-width')).toBe(FINGER_OUTLINE);
  });

  it('shows no fingers, nor says them, in any other mark or without a look', () => {
    const c = shape('x,3,2,0,1,0');
    expect(name(draw(c))).toBe('C: shape');
    expect(badges(draw(c))).toEqual([]);
    for (const position of POSITION_MARKS.filter((p) => p !== 'fingers')) {
      const drawn = draw(c, { look: { ...FINGERS, position } });
      expect(showsFingers({ ...FINGERS, position })).toBe(false);
      expect(badges(drawn), position).toEqual([]);
      expect(name(drawn), position).toBe('C: shape');
    }
  });

  it('draws them in every look the notes and board can have, the plain one too', () => {
    for (const noteColors of ['degree', 'plain'] as const) {
      for (const notes of ['dots', 'tiles'] as const) {
        for (const board of ['polished', 'clean', 'classic'] as const) {
          const look: NeckLook = { ...FINGERS, noteColors, notes, board };
          const c = draw(shape('x,3,2,0,1,0'), { look });
          expect(badges(c), JSON.stringify(look)).toEqual(['5:3=3', '4:2=2', '2:1=1']);
        }
      }
    }
  });

  it('fingers a barre 1 on every note under it', () => {
    const f = shape('1,3,3,2,1,1', { root: 5 });
    expect(f.barre).not.toBeNull();
    const c = draw(f, { look: FINGERS });
    expect(badges(c)).toEqual(['6:1=1', '5:3=3', '4:3=4', '3:2=2', '2:1=1', '1:1=1']);
    expect(name(c)).toBe('C: shape, fingers 1 3 4 2 1 1');
  });

  it('has no badge and says no fingering where the core gives none', () => {
    // The generator allows a span of 6; the hand reaches five frets (ADR-69).
    const wide = shapes({ maxSpan: 6, chordId: 'dom7' }).find((v) =>
      v.strings.some((s) => s !== null && s.fret > 0 && s.finger === null),
    );
    expect(wide).toBeDefined();
    expect(fingerText(wide!)).toBeNull();
    const c = draw(wide!, { look: FINGERS });
    expect(badges(c)).toEqual([]);
    expect(name(c)).toBe('C: shape');
  });

  it('counts the capo fret as open and fingers the frets above it', () => {
    // D with the capo on 2 is the C shape above it: x 5 4 2 3 2, played as C x32010 is.
    const c = draw(shape('x,5,4,2,3,2', { capo: 2, root: 2 }), { capo: 2, look: FINGERS });
    expect(badges(c)).toEqual(['5:5=3', '4:4=2', '2:3=1']);
    expect(name(c)).toBe('C: shape, fingers x 3 2 0 1 0');
  });

  it.each([
    ['bass-4-standard', 4],
    ['guitar-7-standard', 7],
    ['guitar-9-standard', 9],
  ])('names a fingering on %s string by string', (tuning, strings) => {
    for (const voicing of shapes({ tuning }).slice(0, 10)) {
      const text = fingerText(voicing);
      if (text === null) continue;
      expect(text.split(' ')).toHaveLength(strings);
      const c = draw(voicing, { look: FINGERS });
      expect(name(c)).toBe(`C: shape, fingers ${text}`);
      const fretted = voicing.strings.filter((s) => s !== null && s.finger! > 0);
      expect(badges(c)).toHaveLength(fretted.length);
    }
  });
});

/** An outline as a box, or a circle. */
type Outline =
  | { kind: 'circle'; x: number; y: number; r: number }
  | { kind: 'box'; left: number; right: number; top: number; bottom: number };

function outline(e: Element): Outline {
  if (e.localName === 'circle') {
    return { kind: 'circle', x: num(e, 'cx'), y: num(e, 'cy'), r: num(e, 'r') };
  }
  const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((a) => num(e, a));
  return { kind: 'box', left: x, right: x + w, top: y, bottom: y + h };
}

/** Whether a circle at (`x`, `y`) of radius `r` meets `o`. */
function meets(x: number, y: number, r: number, o: Outline): boolean {
  if (o.kind === 'circle') return Math.hypot(x - o.x, y - o.y) < r + o.r;
  const dx = Math.max(o.left - x, 0, x - o.right);
  const dy = Math.max(o.top - y, 0, y - o.bottom);
  return Math.hypot(dx, dy) < r;
}

/**
 * The box a label of two glyphs (`♭7`, `C♯`) takes at the diagram's 8px (8.5px on tiles): the
 * glyphs about 0.55em wide, the digits' and accidentals' height about 0.75em. jsdom measures no
 * text, so this is an estimate.
 */
function labelBox(text: Element, tiles: boolean): Outline {
  const size = tiles ? 8.5 : 8;
  const [x, y] = [num(text, 'x'), num(text, 'y')];
  const [w, h] = [size * 0.55, (size * 0.75) / 2];
  return { kind: 'box', left: x - w, right: x + w, top: y - h, bottom: y + h };
}

describe('where a finger badge goes', () => {
  const cases = ['bass-4-standard', 'guitar-6-standard', 'guitar-9-standard'].flatMap((tuning) =>
    [0, 2].flatMap((capo) =>
      [false, true].flatMap((leftHanded) =>
        (['dots', 'tiles'] as const).map((notes) => ({ tuning, capo, leftHanded, notes })),
      ),
    ),
  );

  it.each(cases)(
    'is clear of its label and every other note, on the drawing: $tuning, capo $capo, left-handed $leftHanded, $notes',
    ({ tuning, capo, leftHanded, notes }) => {
      const look: NeckLook = { ...FINGERS, notes };
      const voicings = [
        ...shapes({ tuning, capo }).slice(0, 12),
        ...shapes({ tuning, capo, chordId: 'dom7', root: 7 }).slice(0, 12),
      ];
      let seen = 0;
      for (const voicing of voicings) {
        const c = draw(voicing, { capo, leftHanded, look });
        const svg = c.querySelector('svg')!;
        const [, , width, height] = svg.getAttribute('viewBox')!.split(' ').map(Number);
        const notesDrawn = [...c.querySelectorAll<SVGGElement>('g.dot')];
        const others = [
          ...c.querySelectorAll('g.open-note .ring, circle.marker, rect.nut, rect.capo'),
        ].map(outline);
        const placed: { x: number; y: number }[] = [];
        for (const badge of c.querySelectorAll<SVGGElement>('.fingers .finger')) {
          seen++;
          const circle = badge.querySelector('circle')!;
          const [x, y] = [num(circle, 'cx'), num(circle, 'cy')];
          const r = FINGER_SIZE;
          const where = `${shapeKey(voicing)} string ${badge.dataset.string}`;
          const own = notesDrawn.find(
            (g) =>
              g.dataset.string === badge.dataset.string && g.dataset.fret === badge.dataset.fret,
          )!;
          const text = own.querySelector('text')!;
          // Away from the nut, above the string.
          expect((x - num(text, 'x')) * (leftHanded ? -1 : 1), where).toBeGreaterThan(0);
          expect(y, where).toBeLessThan(num(text, 'y'));
          expect(meets(x, y, r, labelBox(text, notes === 'tiles')), `${where}: label`).toBe(false);
          for (const g of notesDrawn) {
            if (g === own) continue;
            const shapeOutline = outline(g.querySelector('.shape')!);
            expect(meets(x, y, r, shapeOutline), `${where}: string ${g.dataset.string}`).toBe(
              false,
            );
          }
          for (const o of others) expect(meets(x, y, r, o), `${where}: marker`).toBe(false);
          for (const p of placed) {
            expect(Math.hypot(p.x - x, p.y - y), `${where}: badge`).toBeGreaterThan(2 * r);
          }
          placed.push({ x, y });
          // On the drawing.
          expect(x - r, where).toBeGreaterThanOrEqual(0);
          expect(x + r, where).toBeLessThanOrEqual(width);
          expect(y - r, where).toBeGreaterThanOrEqual(0);
          expect(y + r, where).toBeLessThanOrEqual(height);
        }
      }
      expect(seen).toBeGreaterThan(20);
    },
  );
});
