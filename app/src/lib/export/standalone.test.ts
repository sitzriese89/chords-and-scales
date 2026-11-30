// The standalone exports on a hand-made sheet (ADR-44); the real sheet in every theme is
// tested in `lib/sheet/export.styled.test.ts`.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportFileName, itemSvg, sheetHtml, sheetSvg } from './standalone';

const CSS = `
[data-sheet][data-scheme='light'] { --surface: #fefefe; --text: #010101; --muted: #555555; --wood: #eeddcc; }
.sheet { background: var(--surface); color: var(--text); padding: 1.5rem; border: 1px solid var(--muted); }
.title { font-weight: 600; }
.missing { border: 1px dashed var(--muted); border-radius: 0.375rem; color: var(--muted); }
.board { fill: var(--wood); }
.cell { fill: transparent; cursor: pointer; }
.cell:hover { fill: var(--text); }
.hidden { position: absolute; clip-path: inset(50%); }
`;

const SHEET = `
<article class="sheet" data-sheet data-scheme="light">
  <style>[data-sheet] { --x: 1; }</style>
  <h2>Étude in C#</h2>
  <figure data-sheet-item data-kind="fretboard">
    <figcaption><span class="title">C Major</span></figcaption>
    <!---->
    <svg viewBox="0 0 200 50" width="100%"><rect class="board svelte-abc" width="200" height="50"></rect><rect class="cell" tabindex="0" width="10" height="10"></rect></svg>
    <ol class="hidden"><li>String 1, open</li></ol>
  </figure>
  <figure data-sheet-item data-kind="missing">
    <figcaption><span class="title">Gone</span></figcaption>
    <p class="missing">Missing: the scale is gone.</p>
  </figure>
</article>`;

describe('standalone exports', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  function sheet() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    document.body.innerHTML = SHEET;
    return document.querySelector<HTMLElement>('article[data-sheet]')!;
  }

  function parse(text: string) {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    expect(doc.querySelector('parsererror')).toBeNull();
    return doc;
  }

  it('writes the sheet as one SVG document with literal colours', () => {
    const text = sheetSvg(sheet());
    expect(text.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns=')).toBe(true);
    const svg = parse(text);
    expect(svg.querySelector('title')?.textContent).toBe('Étude in C#');
    expect([...svg.querySelectorAll('text')].map((t) => t.textContent)).toEqual([
      'Étude in C#',
      'C Major',
      'Gone',
      'Missing: the scale is gone.',
    ]);
    // The sheet's paper and border, the missing note's dashed border.
    const rects = [...svg.querySelectorAll('svg > g rect:not(svg svg rect)')];
    expect(rects[0].getAttribute('style')).toBe('fill: #fefefe');
    expect(rects[1].getAttribute('style')).toBe('fill: none; stroke: #555555; stroke-width: 1');
    expect(text).toMatch(/stroke: #555555; stroke-width: 1; stroke-dasharray: 4 3/);
    // The drawing keeps its own coordinates and gets the resolved colours.
    const drawing = svg.querySelector('svg svg')!;
    expect(drawing.getAttribute('viewBox')).toBe('0 0 200 50');
    expect(drawing.querySelector('.board')?.getAttribute('style')).toBe('fill: #eeddcc');
    expect(drawing.querySelector('.cell')?.getAttribute('style')).toBe('fill: none');
    expect(drawing.querySelector('[tabindex]')).toBeNull();
    // Titles are bold as in HTML; captions take the sheet's text colour.
    expect(svg.querySelectorAll('text')[0].getAttribute('style')).toContain('font-weight: 700');
    expect(svg.querySelectorAll('text')[1].getAttribute('style')).toContain('fill: #010101');
    expect(text).not.toMatch(/var\(|svelte-|<!--|String 1, open/);
  });

  it('writes one item on the sheet paper', () => {
    const figure = sheet().querySelector<HTMLElement>('figure[data-kind="missing"]')!;
    const svg = parse(itemSvg(figure));
    expect(svg.querySelector('title')?.textContent).toBe('Gone');
    expect(svg.querySelector('rect')?.getAttribute('style')).toBe('fill: #fefefe');
    expect([...svg.querySelectorAll('text')].map((t) => t.textContent)).toEqual([
      'Gone',
      'Missing: the scale is gone.',
    ]);
  });

  /** Two drawings with gradients of the same id, and paints an export must not carry. */
  function gradients() {
    const article = sheet();
    document.querySelector('style')!.textContent +=
      ".stop { stop-color: var(--wood); stop-opacity: 0.5; } .band { stroke: url('#fade'); }";
    const drawing = `<svg viewBox="0 0 10 10"><defs><linearGradient id="fade"><stop class="stop"></stop></linearGradient><clipPath id="unused"></clipPath></defs><rect class="filled" fill="url(#fade)"></rect><path class="band"></path><rect class="away" fill="url(https://example.com/a.svg#x)"></rect><rect class="lost" style="fill: url(#nowhere); stroke: red"></rect></svg>`;
    for (const figure of article.querySelectorAll('figure')) {
      figure.insertAdjacentHTML('beforeend', drawing);
    }
    return article;
  }

  it.each([
    ['SVG', (article: HTMLElement) => parse(sheetSvg(article))],
    [
      'HTML',
      (article: HTMLElement) => new DOMParser().parseFromString(sheetHtml(article), 'text/html'),
    ],
  ])('keeps a drawing’s gradients in the %s, with ids of their own (ADR-63)', (_, exported) => {
    const doc = exported(gradients());
    const drawings = [...doc.querySelectorAll('figure svg, svg > g svg')].filter((d) =>
      d.querySelector('linearGradient'),
    );
    expect(drawings).toHaveLength(2);
    const ids = drawings.map((d) => d.querySelector('linearGradient')!.id);
    expect(new Set(ids).size).toBe(2);
    drawings.forEach((d, i) => {
      expect(d.querySelector('.filled')!.getAttribute('fill')).toBe(`url(#${ids[i]})`);
      expect(d.querySelector('.band')!.getAttribute('style')).toBe(`stroke: url(#${ids[i]})`);
      expect(d.querySelector('stop')!.getAttribute('style')).toBe(
        'stop-color: #eeddcc; stop-opacity: 0.5',
      );
      expect(d.querySelector('clipPath')!.hasAttribute('id')).toBe(false);
      // Nothing from outside the drawing.
      expect(d.querySelector('.away')!.hasAttribute('fill')).toBe(false);
      expect(d.querySelector('.lost')!.getAttribute('style')).toBe('stroke: red');
    });
  });

  it('keeps the title as written, with runs of white space as one space', () => {
    const article = sheet();
    article.querySelector('h2')!.textContent = '  Scales   and\n\tchords ';
    article.querySelector('figure[data-kind="missing"] .title')!.textContent = 'Bass\n  lines';
    const svg = parse(sheetSvg(article));
    expect(svg.querySelector('title')?.textContent).toBe('Scales and chords');
    const figure = article.querySelector<HTMLElement>('figure[data-kind="missing"]')!;
    expect(parse(itemSvg(figure)).querySelector('title')?.textContent).toBe('Bass lines');
    expect(new DOMParser().parseFromString(sheetHtml(article), 'text/html').title).toBe(
      'Scales and chords',
    );
  });

  /**
   * A sheet laid out 400 wide whose first item's drawing is `width` wide in a box that scrolls,
   * scrolled by `scrolled`.
   */
  function scrolling(width: number, scrolled = 0) {
    const article = sheet();
    document.querySelector('style')!.textContent +=
      '.box { padding: 8px; border: 1px solid var(--muted); background: var(--wood); overflow-x: auto; }';
    const figure = article.querySelector('figure')!;
    const drawing = figure.querySelector('svg')!;
    const box = document.createElement('div');
    box.className = 'box';
    drawing.replaceWith(box);
    box.append(drawing);
    box.scrollLeft = scrolled;
    // The sheet has 24 of padding and a border of 1, the box 8 and 1.
    const rects = new Map<Element, DOMRect>([
      [article, new DOMRect(10, 10, 400, 300)],
      [figure, new DOMRect(35, 60, 350, 100)],
      [box, new DOMRect(35, 80, 350, 80)],
      [drawing, new DOMRect(44 - scrolled, 89, width, 62)],
    ]);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return rects.get(this) ?? new DOMRect(35, 40, 100, 20);
    });
    return { article, figure };
  }

  const numbers = (element: Element, ...names: string[]) =>
    names.map((name) => Number(element.getAttribute(name)));
  /** The box's fill, in an export of the sheet or of the item. */
  const boxOf = (svg: Document) => svg.querySelector('rect[style="fill: #eeddcc"]:not(svg svg *)')!;

  it.each([0, 100])('grows a scrolled box and the paper to hold the drawing (by %i)', (by) => {
    const svg = parse(sheetSvg(scrolling(600, by).article));
    expect(numbers(svg.querySelector('svg svg')!, 'x', 'width')).toEqual([34, 600]);
    // The drawing ends at 634, then the box's padding and border, then the sheet's.
    expect(numbers(boxOf(svg), 'x', 'width')).toEqual([25, 618]);
    expect(numbers(svg.documentElement, 'width', 'height')).toEqual([668, 300]);
    expect(svg.documentElement.getAttribute('viewBox')).toBe('0 0 668 300');
    expect(numbers(svg.querySelector('rect[style="fill: #fefefe"]')!, 'x', 'width')).toEqual([
      0, 668,
    ]);
  });

  it.each([0, 100])('grows one item the same way (by %i)', (by) => {
    const svg = parse(itemSvg(scrolling(600, by).figure));
    expect(numbers(svg.querySelector('svg svg')!, 'x', 'width')).toEqual([9, 600]);
    expect(numbers(boxOf(svg), 'x', 'width')).toEqual([0, 618]);
    const margin = (Number(svg.documentElement.getAttribute('width')) - 618) / 2;
    const at = svg.querySelector('g')!.getAttribute('transform');
    expect(at).toBe(`translate(${margin} ${margin})`);
  });

  it('keeps the layout of a drawing that fits', () => {
    const svg = parse(sheetSvg(scrolling(332).article));
    expect(numbers(boxOf(svg), 'x', 'width')).toEqual([25, 350]);
    expect(numbers(svg.documentElement, 'width', 'height')).toEqual([400, 300]);
  });

  it('writes the sheet as a page with nothing to load', () => {
    const html = sheetHtml(sheet());
    expect(html).not.toMatch(/https?:|\/\/|@import|url\(|<link|<script|var\(|svelte-|<!---->/);
    const page = new DOMParser().parseFromString(html, 'text/html');
    expect(page.title).toBe('Étude in C#');
    expect(page.querySelector('meta[charset]')?.getAttribute('charset')).toBe('utf-8');
    const article = page.querySelector<HTMLElement>('article[data-sheet]')!;
    expect(article.getAttribute('style')).toBe(
      'background: #fefefe; color: #010101; padding: 24px; border: 1px solid #555555',
    );
    expect(article.querySelector('style')).toBeNull();
    expect(article.querySelector('.cell')?.getAttribute('style')).toBe('fill: none');
    // Kept for screen readers, hidden as on screen.
    expect(article.querySelector('ol')?.getAttribute('style')).toContain('position: absolute');
    expect(page.querySelector('html')?.innerHTML).toContain('html { background: #fefefe;');
  });
});

describe('exportFileName', () => {
  it.each([
    ['Dorian practice', 'svg', 'dorian-practice.svg'],
    ['C# Major, Pattern 1 (from C#)', 'svg', 'c-sharp-major-pattern-1-from-c-sharp.svg'],
    ['B♭7', 'svg', 'b-flat-7.svg'],
    ['Étude', 'html', 'etude.html'],
    ['', 'html', 'sheet.html'],
    ['   ', 'svg', 'sheet.svg'],
  ])('%j → %s', (title, extension, expected) => {
    expect(exportFileName(title, extension)).toBe(expected);
  });
});
