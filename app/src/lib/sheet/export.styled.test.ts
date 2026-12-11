// Exporting the sheet to SVG, PNG and HTML and printing it in the real app (SPEC §5.10,
// ADR-44, ADR-45), with the components' own styles loaded (the `styled` test project), real
// WASM core and storage.
import '../../styles/base.css';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App.svelte';
import { chordPicker, goTo } from '../../test-shell';
import { cMajorHarmonizer } from '../chords/fixture-harmonizer';
import { PNG_SIGNATURE, type Printer } from '../export';
import {
  BOARDS,
  DEFAULT_LOOK,
  NOTE_COLORS,
  NOTE_SHAPES,
  OUTSIDE_STYLES,
  POSITION_MARKS,
  type NeckLook,
} from '../fretboard';
import {
  FINGER_TINTS,
  MARK_TINT,
  OUTSIDE_TINT,
  RIBBON_OPACITY,
  VEIL_OPACITY,
} from '../fretboard/look';
import { defaultSettings, SETTINGS_DOCUMENT, serializeSettings } from '../settings';
import { BrowserStorage, type SaveRequest, type UserFiles } from '../storage';
import { SHEET_DOCUMENT } from './store.svelte';
import { over } from '../../test-color';
import { BUILT_IN_THEMES, schemesOf, THEME_STYLE_ID } from '../themes';
import { contrastRatio, DIM_MINIMUM, GRAPHIC_MINIMUM, GRAPHIC_PAIRS } from '../themes/contrast';
import type { Scheme } from '../themes/tokens';

type TextFile = SaveRequest & { content: string };

/**
 * Records what the app saves (text files in `saved`, binary ones in `images`); `answer` says
 * whether the user kept the file.
 */
class RecordingFiles implements UserFiles {
  saved: TextFile[] = [];
  images: SaveRequest[] = [];
  answer: boolean | Error = true;
  async save(file: SaveRequest) {
    if (this.answer instanceof Error) throw this.answer;
    if (typeof file.content === 'string') this.saved.push(file as TextFile);
    else this.images.push(file);
    return this.answer;
  }
  async open() {
    return null;
  }
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
/** Picks in the chord picker, opening its drawer. */
const pickChord = (name: string, value: string) =>
  fireEvent.change(chordPicker().getByRole('combobox', { name }), { target: { value } });
const pick = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });

/** Parses an SVG export; fails the test on an XML error. */
function parseSvg(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  expect(doc.querySelector('parsererror')).toBeNull();
  expect(doc.documentElement.localName).toBe('svg');
  expect(doc.documentElement.namespaceURI).toBe('http://www.w3.org/2000/svg');
  return doc;
}

/** Nothing in `text` that the file would have to fetch, or that depends on the app. */
function expectSelfContained(text: string) {
  expect(text).not.toMatch(/var\(/);
  expect(text).not.toMatch(/@import/i);
  // Only a gradient of its own (ADR-63).
  expect(text).not.toMatch(/url\((?!#ref-\d+\))/i);
  expect(text).not.toMatch(/<(link|script|img|iframe|object)\b/i);
  expect(text).not.toMatch(/\s(src|href)=/i);
  expect(text).not.toMatch(/svelte-/);
}

// Each test starts the whole app with every style in place, and the print checks match every
// print rule against every element, which jsdom does slowly: on CI runners, with a theme
// case per built-in scheme before them, they took longer than the default 5 s.
describe('sheet export', { timeout: 15_000 }, () => {
  let storage: BrowserStorage;
  let files: RecordingFiles;

  beforeEach(async () => {
    window.localStorage.clear();
    storage = new BrowserStorage(window.localStorage);
    files = new RecordingFiles();
    const settings = defaultSettings();
    settings.lastView = { root: 'A', scale: 'dorian' };
    await storage.write(SETTINGS_DOCUMENT, serializeSettings(settings));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.getElementById(THEME_STYLE_ID)?.remove();
    delete document.documentElement.dataset.scheme;
  });

  /** Starts the app, adds a scale, its tab, a chord and a voicing, and opens the sheet. */
  async function sheetWithEveryKind(
    props: {
      rasterize?: (svg: string, scale: number) => Promise<Uint8Array>;
      printer?: Printer;
    } = {},
  ) {
    render(App, { storage, harmonizer: cMajorHarmonizer, files, ...props });
    await screen.findByRole('grid', { name: /^Fretboard/ });
    await click('Add scale to sheet');
    await click('Add tab to sheet');
    goTo('Chords');
    await pickChord('Chord root', 'G');
    await pickChord('Chord quality', 'dom7');
    await click('Add chord to sheet');
    await pickChord('Chord root', 'C');
    await pickChord('Chord quality', 'major');
    await fireEvent.click(screen.getByRole('button', { name: /^\d+\. x32010(,|$)/ }));
    await click('Add shape to sheet');
    await click(/^Sheet \(\d+\)$/);
    await fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
      target: { value: 'Dorian practice' },
    });
  }

  async function useTheme(id: string, scheme: Scheme) {
    await pick('Sheet theme', id);
    const theme = BUILT_IN_THEMES.find((t) => t.id === id)!;
    if (schemesOf(theme).length > 1) {
      await fireEvent.click(
        screen.getByRole('radio', { name: scheme === 'dark' ? 'Dark' : 'Light' }),
      );
    }
  }

  const cases = BUILT_IN_THEMES.flatMap((theme) =>
    schemesOf(theme).map((scheme) => [theme, scheme] as const),
  );

  it.each(cases)('exports the sheet as SVG in the $0.name theme, $1', async (theme, scheme) => {
    await sheetWithEveryKind();
    await useTheme(theme.id, scheme);
    await click('Export sheet as SVG');

    expect(files.saved).toHaveLength(1);
    const [file] = files.saved;
    expect(file.suggestedName).toBe('dorian-practice.svg');
    expect(file.format).toBe('svg');
    expectSelfContained(file.content);
    const svg = parseSvg(file.content);
    expect(svg.querySelector('title')?.textContent).toBe('Dorian practice');

    // Title, then every item's caption and drawing, in order.
    const texts = [...svg.querySelectorAll('text')].map((t) => t.textContent);
    const order = [
      'Dorian practice',
      'A Dorian',
      'A Dorian, Pattern 1 (from A)',
      'G7',
      'C: x32010',
    ];
    const at = order.map((text) => texts.indexOf(text));
    expect(at.every((index) => index >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    // The four drawings, nested in the document.
    expect(svg.querySelectorAll('svg > g svg')).toHaveLength(4);

    // The theme's colours, as literal values.
    const tokens = theme.schemes[scheme]!;
    for (const token of [
      '--surface',
      '--text',
      '--fretboard-wood',
      '--fretboard-root',
      '--degree-0',
      '--degree-4',
    ]) {
      expect(file.content, token).toContain(tokens[token as keyof typeof tokens]);
    }
    const board = svg.querySelector('rect.board')!;
    expect(board.getAttribute('style')).toContain(`fill: ${tokens['--fretboard-wood']}`);
    const root = svg.querySelector('g.dot.root .shape')!;
    expect(root.getAttribute('style')).toContain(`fill: ${tokens['--fretboard-root']}`);
    // The page itself is the sheet's paper.
    expect(svg.querySelector('rect')?.getAttribute('style')).toBe(`fill: ${tokens['--surface']}`);
  });

  it.each(cases)('exports the sheet as HTML in the $0.name theme, $1', async (theme, scheme) => {
    await sheetWithEveryKind();
    await useTheme(theme.id, scheme);
    await click('Export sheet as HTML');

    const [file] = files.saved;
    expect(file.suggestedName).toBe('dorian-practice.html');
    expect(file.format).toBe('html');
    expectSelfContained(file.content);
    expect(file.content).not.toMatch(/https?:/i);
    expect(file.content).not.toMatch(/\/\//);
    expect(file.content).toMatch(/^<!doctype html>/);

    const page = new DOMParser().parseFromString(file.content, 'text/html');
    expect(page.title).toBe('Dorian practice');
    const article = page.querySelector<HTMLElement>('article[data-sheet]')!;
    expect(article.dataset.scheme).toBe(scheme);
    expect(article.querySelector('style')).toBeNull();
    const tokens = theme.schemes[scheme]!;
    expect(article.getAttribute('style')).toContain(`background: ${tokens['--surface']}`);
    expect(article.getAttribute('style')).toContain(`color: ${tokens['--text']}`);
    // The same items as on screen, with their drawings.
    const titles = [...article.querySelectorAll('figure[data-sheet-item] figcaption .title')].map(
      (t) => t.textContent,
    );
    expect(titles).toEqual(['A Dorian', 'A Dorian, Pattern 1 (from A)', 'G7', 'C: x32010']);
    expect(article.querySelectorAll('figure[data-sheet-item] svg').length).toBe(4);
    expect(article.querySelector('rect.board')?.getAttribute('style')).toContain(
      `fill: ${tokens['--fretboard-wood']}`,
    );
    // No controls: the page is the sheet only.
    expect(page.querySelector('button, input, select')).toBeNull();
    expect(page.querySelector('[tabindex]')).toBeNull();
  });

  it.each(cases)('keeps contrast on the shaded board in $0.name, $1', async (theme, scheme) => {
    render(App, { storage, harmonizer: cMajorHarmonizer, files });
    await screen.findByRole('grid', { name: /^Fretboard/ });
    await click('Add scale to sheet');
    await click(/^Sheet \(\d+\)$/);
    await useTheme(theme.id, scheme);
    // The app's own scheme must not reach into the sheet's (ADR-43).
    document.documentElement.dataset.scheme = scheme === 'dark' ? 'light' : 'dark';
    await click('Export sheet as SVG');
    const svg = parseSvg(files.saved[0].content);
    const gradient = svg.querySelector('linearGradient')!;
    expect(svg.querySelector('.shading')!.getAttribute('fill')).toBe(`url(#${gradient.id})`);
    const stops = [...gradient.querySelectorAll('stop')].map((stop) => ({
      color: stop.getAttribute('stop-color')!,
      opacity: Number(
        /stop-opacity: ([\d.]+)/.exec(stop.getAttribute('style') ?? '')?.[1] ??
          stop.getAttribute('stop-opacity'),
      ),
    }));
    expect(stops.map((stop) => stop.color)).toEqual(['#ffffff', '#ffffff', '#000000', '#000000']);
    expect(stops.some((stop) => stop.opacity > 0)).toBe(true);
    // What is drawn behind the notes, wires and strings, at the gradient's ends and between.
    const tokens = theme.schemes[scheme]!;
    const wood = tokens['--fretboard-wood'];
    const onWood = GRAPHIC_PAIRS.filter(([, under]) => under === '--fretboard-wood');
    expect(onWood.length).toBeGreaterThan(12);
    for (const stop of stops) {
      const board = over(stop.color, wood, stop.opacity);
      for (const [token] of onWood) {
        expect(contrastRatio(tokens[token], board), token).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM);
      }
      expect(contrastRatio(tokens['--fretboard-dim'], board)).toBeGreaterThanOrEqual(DIM_MINIMUM);
      for (const inlay of svg.querySelectorAll('path.inlay')) {
        const opacity = Number(inlay.getAttribute('fill-opacity'));
        const block = over(tokens['--fretboard-inlay'], board, opacity);
        expect(contrastRatio(tokens['--fretboard-string'], block)).toBeGreaterThanOrEqual(
          GRAPHIC_MINIMUM,
        );
      }
    }
  });

  it.each(BOARDS)('exports the %s board as on screen, two necks in one file', async (board) => {
    const settings = defaultSettings();
    settings.lastView = { root: 'A', scale: 'dorian' };
    settings.neck.board = board;
    await storage.write(SETTINGS_DOCUMENT, serializeSettings(settings));
    render(App, { storage, harmonizer: cMajorHarmonizer, files });
    await screen.findByRole('grid', { name: /^Fretboard/ });
    await click('Add scale to sheet');
    await click('Add scale to sheet');
    await click(/^Sheet \(\d+\)$/);
    await useTheme('default', 'light');
    await click('Export sheet as SVG');
    await click('Export sheet as HTML');
    const tokens = BUILT_IN_THEMES[0].schemes.light!;
    const [svgFile, htmlFile] = files.saved;
    for (const file of [svgFile, htmlFile]) expectSelfContained(file.content);
    for (const doc of [
      parseSvg(svgFile.content),
      new DOMParser().parseFromString(htmlFile.content, 'text/html'),
    ]) {
      const necks = [...doc.querySelectorAll('svg.fretboard')];
      expect(necks).toHaveLength(2);
      const ids = necks.flatMap((neck) =>
        [...neck.querySelectorAll('linearGradient')].map((g) => g.id),
      );
      expect(new Set(ids).size).toBe(board === 'polished' ? 2 : 0);
      for (const neck of necks) {
        const style = (selector: string) =>
          neck.querySelector(selector)?.getAttribute('style') ?? '';
        const width = { polished: '3', clean: '1.25', classic: '2' }[board];
        expect(style('.fret')).toContain(`stroke-width: ${width}`);
        expect(style('.inlay')).toContain(`fill: ${tokens['--fretboard-inlay']}`);
        if (board !== 'polished') continue;
        expect(neck.querySelector('.shading')!.getAttribute('fill')).toBe(
          `url(#${neck.querySelector('linearGradient')!.id})`,
        );
        expect(style('.shine')).toBe('stop-opacity: 0.5');
        expect(style('.shade')).toBe('stop-opacity: 0');
        expect(style('.glint')).toMatch(/stroke: (#fff|rgb\(255, 255, 255\))/);
        expect(style('.binding')).toContain(`stroke: ${tokens['--fretboard-nut']}`);
        expect(style('.winding')).toContain('stroke-dasharray: 1 2');
      }
    }
  });

  const marked = [BUILT_IN_THEMES[0], BUILT_IN_THEMES.find((t) => t.id === 'print')!].flatMap(
    (theme) =>
      schemesOf(theme).flatMap((scheme) =>
        POSITION_MARKS.map((position) => [theme, scheme, position] as const),
      ),
  );

  it.each(marked)(
    'exports the marked position as on screen: $0.name theme, $1, $2',
    async (theme, scheme, position) => {
      const settings = defaultSettings();
      settings.lastView = { root: 'A', scale: 'dorian' };
      settings.neck.position = position;
      await storage.write(SETTINGS_DOCUMENT, serializeSettings(settings));
      render(App, { storage, harmonizer: cMajorHarmonizer, files });
      await screen.findByRole('grid', { name: /^Fretboard/ });
      await click('Add scale to sheet');
      await click('Add scale to sheet');
      await click(/^Sheet \(\d+\)$/);
      await useTheme(theme.id, scheme);
      await click('Export sheet as SVG');
      await click('Export sheet as HTML');
      const tokens = theme.schemes[scheme]!;

      const [svgFile, htmlFile] = files.saved;
      for (const file of [svgFile, htmlFile]) expectSelfContained(file.content);
      for (const doc of [
        parseSvg(svgFile.content),
        new DOMParser().parseFromString(htmlFile.content, 'text/html'),
      ]) {
        const necks = [...doc.querySelectorAll('svg.fretboard')];
        expect(necks).toHaveLength(2);
        const ids = necks.flatMap((neck) =>
          [...neck.querySelectorAll('linearGradient')].map((g) => g.id),
        );
        expect(new Set(ids).size).toBe(ids.length);
        for (const neck of necks) {
          const style = (selector: string) =>
            neck.querySelector(selector)?.getAttribute('style') ?? '';
          // Only for the keyboard.
          expect(neck.querySelector('.focus-ring')).toBeNull();
          if (position === 'none') {
            expect(
              neck.querySelector(
                '.bracket, .mark-tint, .mark-outline, .veil, .ribbons, .in-range, .finger, .finger-tint',
              ),
            ).toBeNull();
            continue;
          }
          expect(style('.bracket path')).toContain(`stroke: ${tokens['--fretboard-focus']}`);
          expect(style('.bracket path')).toContain('fill: none');
          expect(style('.bracket rect')).toContain(`fill: ${tokens['--accent']}`);
          expect(style('.bracket text')).toContain(`fill: ${tokens['--accent-text']}`);
          expect(style('.bracket text')).toContain('text-anchor: middle');
          expect(neck.querySelector('.bracket text')!.textContent).toMatch(/^Pattern 1, frets 5–/);
          expect(style('.in-range')).toContain('font-weight: 800');
          if (position === 'shape') {
            expect(style('.mark-tint')).toContain(`fill: ${tokens['--fretboard-focus']}`);
            expect(neck.querySelector('.mark-tint')!.getAttribute('fill-opacity')).toBe(
              String(MARK_TINT),
            );
          }
          if (position === 'shape' || position === 'spotlight') {
            expect(style('.mark-outline')).toContain(`stroke: ${tokens['--fretboard-focus']}`);
            expect(style('.mark-outline')).toContain('fill: none');
          }
          if (position === 'spotlight') {
            // The sheet's paper is behind the neck, not a card.
            const veil = neck.querySelector('.veil')!;
            expect(style('.veil')).toContain(`fill: ${tokens['--surface']}`);
            expect(veil.getAttribute('fill-opacity')).toBe(String(VEIL_OPACITY));
            expect(veil.getAttribute('fill-rule')).toBe('evenodd');
          }
          if (position === 'fingers') {
            // A Dorian's first pattern, from the lowest string: 1-3-4 on it.
            const tints = [...neck.querySelectorAll('.finger-tint')];
            expect(tints).toHaveLength(18);
            for (const tint of tints) {
              expect(tint.getAttribute('style')).toContain(`fill: ${tokens['--fretboard-focus']}`);
            }
            expect(tints.slice(0, 3).map((t) => t.getAttribute('fill-opacity'))).toEqual(
              [1, 3, 4].map((finger) => String(FINGER_TINTS[finger - 1])),
            );
            const badges = [...neck.querySelectorAll('.finger')];
            expect(badges).toHaveLength(18);
            expect(badges.slice(0, 3).map((b) => b.textContent)).toEqual(['1', '3', '4']);
            expect(style('.finger circle')).toContain(`fill: ${tokens['--fretboard-nut']}`);
            expect(style('.finger circle')).toContain(`stroke: ${tokens['--fretboard-wood']}`);
            expect(style('.finger text')).toContain(`fill: ${tokens['--fretboard-wood']}`);
            expect(style('.finger text')).toContain('text-anchor: middle');
            expect(style('.finger text')).toContain('font-size: 9.5px');
          }
          if (position === 'ribbons') {
            const ribbons = [...neck.querySelectorAll('.ribbon')];
            expect(ribbons).toHaveLength(6);
            for (const ribbon of ribbons) {
              const id = /^url\(#(ref-\d+)\)$/.exec(ribbon.getAttribute('stroke')!)![1];
              const stops = [...neck.querySelectorAll(`[id="${id}"] stop`)];
              expect(stops).toHaveLength(3);
              for (const stop of stops) {
                expect(stop.getAttribute('style')).toMatch(/^stop-color: #[0-9a-f]{6}$/);
              }
              expect(ribbon.getAttribute('stroke-opacity')).toBe(String(RIBBON_OPACITY));
              expect(ribbon.getAttribute('style')).toContain('stroke-linecap: round');
            }
            // The lowest string's pattern starts on the root.
            const id = ribbons[5].getAttribute('stroke')!.slice(5, -1);
            expect(neck.querySelector(`[id="${id}"] stop`)!.getAttribute('style')).toBe(
              `stop-color: ${tokens['--degree-0']}`,
            );
            expect(style('.ribbon-wood')).toContain(`stroke: ${tokens['--fretboard-wood']}`);
          }
        }
      }
    },
  );

  const looks = NOTE_COLORS.flatMap((noteColors) =>
    NOTE_SHAPES.flatMap((notes) =>
      OUTSIDE_STYLES.map((outside) => ({ noteColors, notes, outside })),
    ),
  );

  it.each(looks)(
    'exports the neck as on screen: $noteColors, $notes, $outside',
    async ({ noteColors, notes, outside }) => {
      const settings = defaultSettings();
      settings.lastView = { root: 'A', scale: 'dorian' };
      settings.neck = { noteColors, notes, outside, board: 'classic', position: 'none' };
      await storage.write(SETTINGS_DOCUMENT, serializeSettings(settings));
      render(App, { storage, harmonizer: cMajorHarmonizer, files });
      await screen.findByRole('grid', { name: /^Fretboard/ });
      await click('Add scale to sheet');
      await click(/^Sheet \(\d+\)$/);
      await useTheme('default', 'light');
      await click('Export sheet as SVG');
      await click('Export sheet as HTML');
      const tokens = BUILT_IN_THEMES[0].schemes.light!;
      const color = (degree: number) =>
        noteColors === 'degree'
          ? tokens[`--degree-${degree}` as keyof typeof tokens]
          : tokens[degree === 0 ? '--fretboard-root' : '--fretboard-dot'];

      const [svgFile, htmlFile] = files.saved;
      for (const file of [svgFile, htmlFile]) expectSelfContained(file.content);
      for (const doc of [
        parseSvg(svgFile.content),
        new DOMParser().parseFromString(htmlFile.content, 'text/html'),
      ]) {
        const style = (selector: string) =>
          doc.querySelector(selector)!.getAttribute('style') ?? '';
        expect(style('g.dot.root .shape')).toContain(`fill: ${color(0)}`);
        expect(doc.querySelectorAll('g.dot.tile').length > 0).toBe(notes === 'tiles');
        if (notes === 'tiles') expect(style('g.dot.root .inner')).toContain('stroke-width: 1.5');

        const root = doc.querySelector('g.dot.dim[data-string="6"][data-fret="17"] .shape')!;
        const painted = root.getAttribute('style')!;
        expect(root.localName).toBe(outside === 'grey' ? 'circle' : 'rect');
        if (outside === 'grey') {
          expect(painted).toContain(`stroke: ${tokens['--fretboard-dim']}`);
        } else if (outside === 'rings') {
          expect(painted).toContain(`stroke: ${color(0)}`);
          expect(painted).toContain(`fill: ${tokens['--fretboard-wood']}`);
        } else {
          expect(painted).toContain(`fill: ${color(0)}`);
        }
        if (outside === 'labels') {
          expect(root.getAttribute('fill-opacity')).toBe(String(OUTSIDE_TINT));
          expect(painted).not.toContain('fill-opacity');
          expect(style('g.dot.dim .label')).toContain(`fill: ${tokens['--fretboard-nut']}`);
        }
        const classic = noteColors === 'plain' && notes === 'dots' && outside === 'grey';
        expect(doc.querySelector('.edge') === null).toBe(classic);
        if (!classic) expect(style('.edge')).toContain(`fill: ${tokens['--fretboard-wood']}`);
      }
    },
  );

  const colored = cases.flatMap(([theme, scheme]) =>
    NOTE_COLORS.map((noteColors) => [theme, scheme, noteColors] as const),
  );

  it.each(colored)(
    'exports the legend and the tab as on screen: $0.name theme, $1, $2',
    async (theme, scheme, noteColors) => {
      const settings = defaultSettings();
      settings.lastView = { root: 'A', scale: 'minor-pentatonic' };
      settings.neck.noteColors = noteColors;
      await storage.write(SETTINGS_DOCUMENT, serializeSettings(settings));
      render(App, { storage, harmonizer: cMajorHarmonizer, files });
      await screen.findByRole('grid', { name: /^Fretboard/ });
      await click('Add tab to sheet');
      await click(/^Sheet \(\d+\)$/);
      await useTheme(theme.id, scheme);
      await click('Export sheet as SVG');
      await click('Export sheet as HTML');
      const tokens = theme.schemes[scheme]!;
      const degrees = [0, 3, 5, 7, 10].map((n) => tokens[`--degree-${n}` as keyof typeof tokens]);

      const [svgFile, htmlFile] = files.saved;
      for (const file of [svgFile, htmlFile]) expectSelfContained(file.content);
      const svg = parseSvg(svgFile.content);
      const page = new DOMParser().parseFromString(htmlFile.content, 'text/html');
      const style = (e: Element | null) => e?.getAttribute('style') ?? '';

      // The tab: pattern 1 plays A C D E G over and over.
      for (const doc of [svg, page]) {
        const notes = [...doc.querySelectorAll('svg g.note')];
        expect(notes).toHaveLength(18);
        const text = (i: number) => style(notes[i].querySelector('text'));
        if (noteColors === 'degree') {
          notes.forEach((note, i) => {
            const mark = note.querySelector('.mark')!;
            expect(style(mark)).toContain(`fill: ${degrees[i % 5]}`);
            expect(mark.getAttribute('rx')).toBe(i % 5 === 0 ? '3' : '9');
            expect(text(i)).toContain(`fill: ${tokens['--fretboard-dot-text']}`);
          });
        } else {
          expect(doc.querySelector('.mark')).toBeNull();
          expect(text(0)).toContain(`fill: ${tokens['--fretboard-root']}`);
          expect(text(1)).toContain(`fill: ${tokens['--text']}`);
        }
      }

      // The legend: the root's chip square, the others round.
      const chips = [...page.querySelectorAll('figcaption li .name')];
      const texts = [...svg.querySelectorAll('text')].map((t) => t.textContent);
      if (noteColors === 'plain') {
        expect(chips).toEqual([]);
        expect(texts).not.toContain('♭3');
        return;
      }
      expect(chips.map((c) => c.textContent)).toEqual(['A', 'C', 'D', 'E', 'G']);
      chips.forEach((chip, i) => {
        expect(style(chip)).toContain(`background: ${degrees[i]}`);
        expect(style(chip)).toContain(`color: ${tokens['--fretboard-dot-text']}`);
        expect(style(chip)).toContain(`border-radius: ${i === 0 ? 2 : 13}px`);
      });
      for (const text of ['♭3', '♭7']) expect(texts).toContain(text);
      const rects = [...svg.querySelectorAll('rect')].filter(
        (r) => !r.closest('svg svg') && degrees.some((c) => style(r) === `fill: ${c}`),
      );
      expect(rects.map((r) => [style(r), r.getAttribute('rx')])).toEqual(
        degrees.map((c, i) => [`fill: ${c}`, i === 0 ? '2' : '13']),
      );
    },
  );

  /** Starts the app with `neck` as the look, adds C `x32010` to the sheet and opens it. */
  async function sheetWithShape(neck: NeckLook | null) {
    if (neck) {
      const settings = defaultSettings();
      settings.neck = neck;
      await storage.write(SETTINGS_DOCUMENT, serializeSettings(settings));
    }
    render(App, { storage, harmonizer: cMajorHarmonizer, files });
    await screen.findByRole('grid', { name: /^Fretboard/ });
    goTo('Chords');
    await pickChord('Chord root', 'C');
    await pickChord('Chord quality', 'major');
    await fireEvent.click(screen.getByRole('button', { name: /^\d+\. x32010(,|$)/ }));
    await click('Add shape to sheet');
    await click(/^Sheet \(\d+\)$/);
  }

  /** The SVG and the HTML export of the sheet, parsed. */
  async function exportedDiagrams() {
    await click('Export sheet as SVG');
    await click('Export sheet as HTML');
    const [svgFile, htmlFile] = files.saved;
    for (const file of [svgFile, htmlFile]) expectSelfContained(file.content);
    return [
      parseSvg(svgFile.content),
      new DOMParser().parseFromString(htmlFile.content, 'text/html'),
    ].map((doc) => {
      const diagram = doc.querySelector('svg.chord-diagram')!;
      expect(diagram).not.toBeNull();
      return diagram;
    });
  }

  const style = (e: Element | null) => e?.getAttribute('style') ?? '';

  it.each(cases)(
    'exports a chord shape in its look with the theme colours: $0.name, $1',
    async (theme, scheme) => {
      await sheetWithShape(DEFAULT_LOOK);
      await useTheme(theme.id, scheme);
      const tokens = theme.schemes[scheme]!;
      const t = (token: string) => tokens[token as keyof typeof tokens];
      for (const diagram of await exportedDiagrams()) {
        // C E C on the A, D and B strings; G and E open.
        const dots = [...diagram.querySelectorAll('g.dot')];
        expect(dots.map((g) => style(g.querySelector('.shape')))).toEqual(
          [0, 4, 0].map((d) => expect.stringContaining(`fill: ${t(`--degree-${d}`)}`)),
        );
        for (const g of dots) {
          expect(style(g.querySelector('text'))).toContain(`fill: ${t('--fretboard-dot-text')}`);
        }
        const open = [...diagram.querySelectorAll('g.open-note')];
        expect(open.map((g) => style(g.querySelector('.ring')))).toEqual(
          [7, 4].map((d) => expect.stringContaining(`stroke: ${t(`--degree-${d}`)}`)),
        );
        for (const g of open) {
          expect(style(g.querySelector('.ring'))).toMatch(/fill: none/);
          expect(style(g.querySelector('.edge'))).toContain(`fill: ${t('--fretboard-wood')}`);
          expect(style(g.querySelector('text'))).toContain(`fill: ${t('--fretboard-nut')}`);
        }
        for (const edge of diagram.querySelectorAll('.edge')) {
          expect(style(edge)).toContain(`fill: ${t('--fretboard-wood')}`);
        }
        // The shading of the sheet's own scheme, not the app's.
        const gradient = diagram.querySelector('linearGradient')!;
        expect(diagram.querySelector('.shading')!.getAttribute('fill')).toBe(
          `url(#${gradient.id})`,
        );
        const opacity = (selector: string) =>
          /stop-opacity: ([\d.]+)/.exec(style(gradient.querySelector(selector)))?.[1];
        expect([opacity('.shine'), opacity('.shade')]).toEqual(
          scheme === 'light' ? ['0.5', '0'] : ['0', '0.5'],
        );
        expect(style(diagram.querySelector('.marker'))).toContain(`stroke: ${t('--text')}`);
      }
    },
  );

  const diagramLooks = BOARDS.flatMap((board) =>
    NOTE_COLORS.flatMap((noteColors) =>
      NOTE_SHAPES.map((notes) => ({ ...DEFAULT_LOOK, board, noteColors, notes })),
    ),
  );

  it.each(diagramLooks)(
    'exports a chord shape as on screen: $board, $noteColors, $notes',
    async (look) => {
      await sheetWithShape(look);
      await useTheme('default', 'light');
      const tokens = BUILT_IN_THEMES[0].schemes.light!;
      const screenDiagram = document.querySelector('article[data-sheet] svg.chord-diagram')!;
      for (const diagram of await exportedDiagrams()) {
        // The same drawing: every shape where the screen has it.
        const parts = (svg: Element) =>
          [...svg.querySelectorAll('rect, circle, line, path')].map((e) =>
            [
              e.localName,
              e.getAttribute('class')?.replace(/ ?svelte-\w+/, ''),
              e.getAttribute('x') ?? e.getAttribute('cx'),
            ].join(),
          );
        expect(parts(diagram)).toEqual(parts(screenDiagram));
        const plain =
          look.board === 'classic' && look.noteColors === 'plain' && look.notes === 'dots';
        expect(diagram.querySelectorAll('.edge').length > 0).toBe(!plain);
        expect(diagram.querySelectorAll('.open-note')).toHaveLength(
          look.noteColors === 'degree' ? 2 : 0,
        );
        const root = style(diagram.querySelector('g.dot[data-role="root"] .shape'));
        expect(root).toContain(
          `fill: ${tokens[look.noteColors === 'degree' ? '--degree-0' : '--fretboard-root']}`,
        );
        if (look.notes === 'tiles') {
          expect(style(diagram.querySelector('.inner'))).toContain('stroke-width: 1.25');
        }
        const width = { polished: '2.25', clean: '1', classic: '1.5' }[look.board];
        expect(style(diagram.querySelector('.fret'))).toContain(`stroke-width: ${width}`);
        expect(diagram.querySelectorAll('.inlay')).toHaveLength(look.board === 'classic' ? 0 : 1);
        if (look.board !== 'classic') {
          expect(style(diagram.querySelector('.inlay'))).toContain(
            `fill: ${tokens['--fretboard-inlay']}`,
          );
        }
        expect(diagram.querySelectorAll('linearGradient')).toHaveLength(
          look.board === 'polished' ? 1 : 0,
        );
      }
    },
  );

  it('draws a chord shape stored without a look as before looks, also exported', async () => {
    const shape = [
      'version = 1',
      '[[item]]',
      'kind = "voicing"',
      'chord = { root = "C", id = "major", shape = "x,3,2,0,1,0" }',
    ].join('\n');
    await storage.write(SHEET_DOCUMENT, shape);
    // The app's look is the default one; the stored item has none.
    await sheetWithShape(null);
    const [old, added] = [...document.querySelectorAll('article[data-sheet] svg.chord-diagram')];
    expect(old.querySelectorAll('.edge, .open-note, .inlay, .shading')).toHaveLength(0);
    expect(old.querySelectorAll('circle.marker[data-marker="open"]')).toHaveLength(2);
    expect(added.querySelectorAll('.open-note')).toHaveLength(2);
    await useTheme('default', 'light');
    const tokens = BUILT_IN_THEMES[0].schemes.light!;
    await click('Export sheet as SVG');
    const exported = [...parseSvg(files.saved[0].content).querySelectorAll('svg.chord-diagram')];
    expect(exported).toHaveLength(2);
    expect(exported[0].querySelectorAll('.edge, .open-note')).toHaveLength(0);
    expect(style(exported[0].querySelector('g.dot:not([data-role="root"]) .shape'))).toContain(
      `fill: ${tokens['--fretboard-dot']}`,
    );
    expect(exported[1].querySelectorAll('.open-note')).toHaveLength(2);
  });

  it.each(cases)(
    "keeps a chord shape's fingers on the sheet and in the exports: $0.name, $1",
    async (theme, scheme) => {
      await sheetWithShape({ ...DEFAULT_LOOK, position: 'fingers' });
      await useTheme(theme.id, scheme);
      const tokens = theme.schemes[scheme]!;
      const t = (token: string) => tokens[token as keyof typeof tokens];
      const onSheet = document.querySelector('article[data-sheet] svg.chord-diagram')!;
      expect(onSheet.getAttribute('aria-label')).toMatch(/, fingers x 3 2 0 1 0$/);
      const fingers = (svg: Element) =>
        [...svg.querySelectorAll('.fingers .finger')].map((g) => g.textContent!.trim());
      expect(fingers(onSheet)).toEqual(['3', '2', '1']);
      for (const diagram of await exportedDiagrams()) {
        expect(fingers(diagram)).toEqual(['3', '2', '1']);
        for (const g of diagram.querySelectorAll('.finger')) {
          const circle = style(g.querySelector('circle'));
          expect(circle).toContain(`fill: ${t('--fretboard-nut')}`);
          expect(circle).toContain(`stroke: ${t('--fretboard-wood')}`);
          const text = style(g.querySelector('text'));
          expect(text).toContain(`fill: ${t('--fretboard-wood')}`);
          expect(text).toContain('font-size: 6.5px');
          expect(text).toContain('font-weight: 700');
        }
      }
    },
  );

  it("keeps a stored shape's look: fingers only where it was added with them", async () => {
    // Stored with the fingers, while the app's look has none; and the other way round.
    const stored = (position: string) =>
      [
        '[[item]]',
        'kind = "voicing"',
        'chord = { root = "C", id = "major", shape = "x,3,2,0,1,0" }',
        '[item.neck]',
        `position = "${position}"`,
      ].join('\n');
    await storage.write(
      SHEET_DOCUMENT,
      ['version = 1', stored('fingers'), stored('none')].join('\n'),
    );
    await sheetWithShape(DEFAULT_LOOK);
    const diagrams = [...document.querySelectorAll('article[data-sheet] svg.chord-diagram')];
    expect(diagrams.map((d) => d.querySelectorAll('.finger').length)).toEqual([3, 0, 0]);
    await click('Export sheet as SVG');
    const exported = [...parseSvg(files.saved[0].content).querySelectorAll('svg.chord-diagram')];
    expect(exported.map((d) => d.querySelectorAll('.finger').length)).toEqual([3, 0, 0]);
  });

  it('exports one item as SVG, on the sheet paper', async () => {
    await sheetWithEveryKind();
    await useTheme('default', 'dark');
    await click('Export C: x32010 as SVG');

    const [file] = files.saved;
    expect(file.suggestedName).toBe('c-x32010.svg');
    expect(file.format).toBe('svg');
    expectSelfContained(file.content);
    const svg = parseSvg(file.content);
    const texts = [...svg.querySelectorAll('text')].map((t) => t.textContent);
    expect(texts).toContain('C: x32010');
    expect(texts).not.toContain('A Dorian');
    expect(svg.querySelector('title')?.textContent).toBe('C: x32010');
    expect(svg.querySelectorAll('svg svg')).toHaveLength(1);
    // Cropped to the item: a small diagram isn't a page-wide file.
    expect(Number(svg.documentElement.getAttribute('width'))).toBeLessThan(400);
    const dark = BUILT_IN_THEMES.find((t) => t.id === 'default')!.schemes.dark!;
    expect(svg.querySelector('rect')?.getAttribute('style')).toBe(`fill: ${dark['--surface']}`);
    expect(file.content).toContain(dark['--fretboard-root']);
    expect(screen.getByRole('status')).toHaveTextContent('Exported c-x32010.svg.');
  });

  it('places the parts where the browser laid them out', async () => {
    await sheetWithEveryKind();
    const article = document.querySelector<HTMLElement>('article[data-sheet]')!;
    const fretboard = article.querySelector('svg.fretboard')!;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this === article) return new DOMRect(100, 50, 900, 1200);
      if (this === fretboard) return new DOMRect(124, 140, 852, 124);
      return new DOMRect(124, 80, 300, 24);
    });
    await click('Export sheet as SVG');
    const svg = parseSvg(files.saved[0].content);
    expect(svg.documentElement.getAttribute('width')).toBe('900');
    expect(svg.documentElement.getAttribute('height')).toBe('1200');
    const nested = svg.querySelector('svg.fretboard')!;
    expect([...['x', 'y', 'width', 'height'].map((a) => nested.getAttribute(a))]).toEqual([
      '24',
      '90',
      '852',
      '124',
    ]);
    expect(nested.getAttribute('viewBox')).toBe(fretboard.getAttribute('viewBox'));
  });

  it('says when an export could not be saved and saves nothing when cancelled', async () => {
    await sheetWithEveryKind();
    files.answer = false;
    await click('Export sheet as HTML');
    expect(screen.queryByRole('status')).toBeNull();
    files.answer = new Error('access denied');
    await click('Export sheet as SVG');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Could not export dorian-practice.svg: access denied',
    );
  });

  it('keeps the export controls outside the sheet and offers them only with items', async () => {
    render(App, { storage, harmonizer: cMajorHarmonizer, files });
    await screen.findByRole('grid', { name: /^Fretboard/ });
    await click(/^Sheet \(\d+\)$/);
    // Empty: no export row and no sheet to print (ADR-56).
    expect(screen.queryByRole('group', { name: 'Export the sheet' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Print or save as PDF' })).toBeNull();
    expect(document.querySelector('article[data-sheet]')).toBeNull();

    goTo('Scales');
    await click('Add scale to sheet');
    await click(/^Sheet \(\d+\)$/);
    for (const name of ['SVG', 'HTML', 'PNG']) {
      expect(screen.getByRole('button', { name: `Export sheet as ${name}` })).toBeEnabled();
    }
    expect(screen.getByRole('button', { name: 'Print or save as PDF' })).toBeEnabled();
    const article = document.querySelector<HTMLElement>('article[data-sheet]')!;
    expect(within(article).queryAllByRole('button')).toHaveLength(0);
    expect(within(article).queryAllByRole('combobox')).toHaveLength(0);
  });

  /** Stands in for the canvas (jsdom has none): records what it is asked to draw. */
  function recordingRasterizer() {
    const calls: { svg: string; scale: number }[] = [];
    const png = new Uint8Array([...PNG_SIGNATURE, 0, 0, 0, 13]);
    const rasterize = async (svg: string, scale: number) => {
      calls.push({ svg, scale });
      return png;
    };
    return { calls, png, rasterize };
  }

  it('exports the sheet as PNG from its SVG, at 2× unless another scale is picked', async () => {
    const { calls, png, rasterize } = recordingRasterizer();
    await sheetWithEveryKind({ rasterize });
    await click('Export sheet as SVG');
    await click('Export sheet as PNG');

    expect(calls).toEqual([{ svg: files.saved[0].content, scale: 2 }]);
    expect(files.images).toEqual([
      { suggestedName: 'dorian-practice.png', format: 'png', content: png },
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('Exported dorian-practice.png.');

    expect(screen.getByRole('combobox', { name: 'PNG scale' })).toHaveValue('2');
    const options = within(screen.getByRole('combobox', { name: 'PNG scale' })).getAllByRole(
      'option',
    );
    expect(options.map((o) => o.textContent)).toEqual(['1×', '2×', '3×']);
    await pick('PNG scale', '3');
    await click('Export sheet as PNG');
    expect(calls[1].scale).toBe(3);
  });

  it('exports one item as PNG from its own SVG', async () => {
    const { calls, rasterize } = recordingRasterizer();
    await sheetWithEveryKind({ rasterize });
    await pick('PNG scale', '1');
    await click('Export C: x32010 as SVG');
    await click('Export C: x32010 as PNG');
    expect(calls).toEqual([{ svg: files.saved[0].content, scale: 1 }]);
    expect(files.images.map((f) => [f.suggestedName, f.format])).toEqual([['c-x32010.png', 'png']]);
    // The diagram in the default look (ADR-68): its own gradient and the open strings' rings.
    const svg = parseSvg(calls[0].svg);
    expect(svg.querySelectorAll('.open-note')).toHaveLength(2);
    expect(svg.querySelector('.shading')!.getAttribute('fill')).toMatch(/^url\(#ref-\d+\)$/);
  });

  it('says when a PNG could not be made', async () => {
    await sheetWithEveryKind({
      rasterize: async () => {
        throw new Error('the image would be 5000 × 9000 pixels, too large at 3×');
      },
    });
    await click('Export sheet as PNG');
    expect(files.images).toEqual([]);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Could not export dorian-practice.png: the image would be 5000 × 9000 pixels',
    );
  });

  it('prints the sheet through the printer, and says when it could not', async () => {
    const printer = { print: vi.fn(async () => {}) };
    await sheetWithEveryKind({ printer });
    await click('Print or save as PDF');
    expect(printer.print).toHaveBeenCalledOnce();
    expect(screen.queryByRole('status')).toBeNull();
    printer.print.mockRejectedValueOnce(new Error('no printer'));
    await click('Print or save as PDF');
    expect(screen.getByRole('status')).toHaveTextContent('Could not print the sheet: no printer');
  });

  /** The style rules inside `@media print` in the document's stylesheets. */
  function printRules(): CSSStyleRule[] {
    const rules: CSSStyleRule[] = [];
    const walk = (list: CSSRuleList, printing: boolean) => {
      for (const rule of list) {
        if (rule instanceof CSSMediaRule) {
          walk(rule.cssRules, printing || /\bprint\b/.test(rule.media.mediaText));
        } else if (rule instanceof CSSStyleRule && printing) {
          rules.push(rule);
        }
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules, false);
    return rules;
  }

  it('prints only the sheet, in its colours, with no item split across pages', async () => {
    await sheetWithEveryKind();
    const rules = printRules();
    const hiding = rules.filter((r) => r.style.getPropertyValue('display') === 'none');
    expect(hiding.length).toBeGreaterThan(0);
    const hidden = (element: Element) => {
      for (let e: Element | null = element; e; e = e.parentElement) {
        if (hiding.some((r) => e!.matches(r.selectorText))) return true;
      }
      return false;
    };
    const article = document.querySelector<HTMLElement>('article[data-sheet]')!;
    // The sheet and everything in it prints, and so do the elements around it.
    expect(hidden(article)).toBe(false);
    // Inside it, each element itself (its ancestors up to the sheet are checked on the way).
    for (const element of article.querySelectorAll('*')) {
      const matched = hiding.some((r) => element.matches(r.selectorText));
      expect(matched, element.outerHTML.slice(0, 60)).toBe(false);
    }
    // The app's header, navigation, the sheet's controls and its export buttons don't. Walked
    // from the top, skipping what is inside a hidden element: the hidden Scales and Chords
    // pages stay mounted (ADR-53), and matching every rule on all of them is slow.
    const shown: Element[] = [];
    const visit = (element: Element) => {
      if (article.contains(element)) return;
      if (hiding.some((r) => element.matches(r.selectorText))) return;
      if (!element.contains(article)) shown.push(element);
      for (const child of element.children) visit(child);
    };
    for (const child of document.body.children) visit(child);
    expect(shown.map((e) => e.outerHTML.slice(0, 60))).toEqual([]);
    for (const name of ['Export sheet as PNG', 'Print or save as PDF', /^Sheet \(\d+\)$/]) {
      expect(hidden(screen.getByRole('button', { name }))).toBe(true);
    }
    expect(hidden(screen.getByRole('textbox', { name: 'Title' }))).toBe(true);

    const on = (element: Element, property: string) =>
      rules
        .filter((r) => element.matches(r.selectorText))
        .map((r) => r.style.getPropertyValue(property))
        .filter(Boolean);
    expect(on(article, 'print-color-adjust')).toEqual(['exact']);
    for (const item of article.querySelectorAll('figure[data-sheet-item]')) {
      expect(on(item, 'break-inside')).toEqual(['avoid']);
    }
  });

  // Scans every element of the page against the print rules: slow on a busy CI machine.
  it('prints pages without the sheet as they are', { timeout: 40_000 }, async () => {
    await sheetWithEveryKind();
    await click('Scales');
    await screen.findByRole('grid', { name: /^Fretboard/ });
    expect(document.querySelector('[data-sheet]')).toBeNull();
    const hiding = printRules().filter((r) => r.style.getPropertyValue('display') === 'none');
    const hidden = [...document.body.querySelectorAll('*')].filter((e) =>
      hiding.some((r) => e.matches(r.selectorText)),
    );
    expect(hidden).toEqual([]);
  });
});
