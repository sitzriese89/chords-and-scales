// The Chords page's neck in the real app (ADR-68): the real WASM core, settings and storage, a
// fake AudioContext and the C major fixture for the harmonize seam.
import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../../App.svelte';
import { appReady, chordPicker, chordsPage, goTo, on } from '../../test-shell';
import { AudioEngine, midiToHz } from '../audio';
import { FakeAudioContext, FakeGesture } from '../audio/fake-context';
import { cMajorHarmonizer } from '../chords/fixture-harmonizer';
import { defaultSettings, SETTINGS_DOCUMENT, serializeSettings, type Settings } from '../settings';
import { BrowserStorage } from '../storage';

function audioSetup() {
  const gesture = new FakeGesture(false);
  const frequencies: number[] = [];
  const audio = new AudioEngine({
    createContext: () => new FakeAudioContext(),
    gesture,
    render: (frequency) => {
      frequencies.push(frequency);
      return new Float32Array(16);
    },
  });
  return { audio, gesture, frequencies };
}

async function startApp(
  options: { change?: (s: Settings) => void; audio?: AudioEngine; storage?: BrowserStorage } = {},
): Promise<BrowserStorage> {
  const storage = options.storage ?? new BrowserStorage(window.localStorage);
  if (!options.storage) {
    const settings = defaultSettings();
    settings.page = 'chords';
    options.change?.(settings);
    await storage.write(SETTINGS_DOCUMENT, serializeSettings(settings));
  }
  render(App, {
    storage,
    harmonizer: cMajorHarmonizer,
    ...(options.audio ? { audio: options.audio } : {}),
  });
  await appReady();
  return storage;
}

const pick = (name: string, value: string) =>
  fireEvent.change(chordPicker().getByRole('combobox', { name }), { target: { value } });

const CHORDS = 'main[aria-label="Chords"]';

/** The Chords neck's dots as `string:fret`, by role. */
function dots(): Record<string, string[]> {
  const roles: Record<string, string[]> = { root: [], tone: [], dim: [] };
  for (const g of document.querySelectorAll<SVGGElement>(`${CHORDS} svg.fretboard g.dot`)) {
    roles[g.dataset.role ?? ''].push(`${g.dataset.string}:${g.dataset.fret}`);
  }
  for (const list of Object.values(roles)) list.sort();
  return roles;
}

/** The text on the Chords neck's bracket, if it has one. */
const bracket = () =>
  document.querySelector(`${CHORDS} svg.fretboard .bracket text`)?.textContent ?? null;

const shapeButton = (shape: string) =>
  chordsPage().getByRole('button', { name: new RegExp(`^\\d+\\. ${shape}(,|$)`) });
const neckButton = () => chordsPage().getByRole('button', { name: 'Neck' });
const grid = () => chordsPage().queryByRole('grid', { name: /^Fretboard: / });

describe("the Chords page's neck", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('shows no neck without a chord', async () => {
    await startApp();
    expect(grid()).toBeNull();
    expect(chordsPage().queryByRole('button', { name: 'Neck' })).toBeNull();
  });

  it("shows the chord's notes across the neck, coloured from its root, and no scale", async () => {
    await startApp();
    await pick('Chord quality', 'dom7');
    await pick('Chord root', 'G');
    expect(grid()).toHaveAccessibleName('Fretboard: G7, Standard tuning');
    const labels = (role: string) =>
      new Set(
        [
          ...document.querySelectorAll(`${CHORDS} svg.fretboard g.dot[data-role="${role}"] text`),
        ].map((t) => t.textContent),
      );
    expect(labels('root')).toEqual(new Set(['G']));
    expect(labels('tone')).toEqual(new Set(['B', 'D', 'F']));
    expect(dots().dim).toEqual([]);
    // The G is the root's colour, degree 0, though C major is the Scales page's scale.
    const g = document.querySelector<SVGGElement>(
      `${CHORDS} svg.fretboard g.dot[data-string="6"][data-fret="3"]`,
    )!;
    expect(g.dataset.role).toBe('root');
    expect(g.getAttribute('style')).toContain('--degree-0');
    const f = document.querySelector<SVGGElement>(
      `${CHORDS} svg.fretboard g.dot[data-string="4"][data-fret="3"]`,
    )!;
    expect(f.getAttribute('style')).toContain('--degree-10');
    expect(bracket()).toBeNull();
  });

  it('shows a chosen shape in full and the rest stepped back, marked with its frets; unchoosing brings them back', async () => {
    await startApp();
    await pick('Chord quality', 'major');
    const before = dots();
    expect(before.dim).toEqual([]);

    await fireEvent.click(shapeButton('x32010'));
    const chosen = dots();
    expect([...chosen.root, ...chosen.tone].sort()).toEqual(['1:0', '2:1', '3:0', '4:2', '5:3']);
    expect(chosen.dim.length).toBe(before.root.length + before.tone.length - 5);
    expect(bracket()).toBe('x32010, frets 1–3');
    expect(grid()).toHaveAccessibleName('Fretboard: C, Standard tuning, shape x32010');
    // The region: frets 1–3 from string 5 to string 1, its open strings outside it.
    expect(document.querySelector(`${CHORDS} svg.fretboard .mark-outline`)).not.toBeNull();

    await fireEvent.click(shapeButton('x32010'));
    expect(dots()).toEqual(before);
    expect(bracket()).toBeNull();
  });

  it('marks a shape with the bracket only for ribbons and fingers, and not at all with None', async () => {
    await startApp({ change: (s) => (s.neck.position = 'ribbons') });
    await pick('Chord quality', 'major');
    await fireEvent.click(shapeButton('x32010'));
    expect(bracket()).toBe('x32010, frets 1–3');
    expect(document.querySelector(`${CHORDS} svg.fretboard .mark-outline`)).toBeNull();
    expect(document.querySelectorAll(`${CHORDS} svg.fretboard .ribbon`)).toHaveLength(0);
    cleanup();

    window.localStorage.clear();
    await startApp({ change: (s) => (s.neck.position = 'fingers') });
    await pick('Chord quality', 'major');
    await fireEvent.click(shapeButton('x32010'));
    expect(bracket()).toBe('x32010, frets 1–3');
    cleanup();

    window.localStorage.clear();
    await startApp({ change: (s) => (s.neck.position = 'none') });
    await pick('Chord quality', 'major');
    await fireEvent.click(shapeButton('x32010'));
    expect(bracket()).toBeNull();
    // The shape still stands out.
    expect(dots().dim.length).toBeGreaterThan(0);
  });

  /** The Chords neck's finger badges and tints as `string:fret=finger`. */
  const fingers = (selector: string, value: (e: Element) => string | null) =>
    [...document.querySelectorAll(`${CHORDS} svg.fretboard ${selector}`)]
      .map((e) => {
        const g = e.closest('[data-string]') as SVGElement;
        return `${g.dataset.string}:${g.dataset.fret}=${value(e)}`;
      })
      .sort();
  const badges = () => fingers('.fingers .finger', (g) => g.querySelector('text')!.textContent);
  const tints = () =>
    [...document.querySelectorAll(`${CHORDS} svg.fretboard .finger-tint`)]
      .map((e) => e.getAttribute('data-finger'))
      .sort();
  const cell = (name: RegExp) => within(grid()!).getByRole('gridcell', { name });

  it("shows the core's fingers of a chosen shape with Fingers, as the Scales page does", async () => {
    await startApp({ change: (s) => (s.neck.position = 'fingers') });
    await pick('Chord quality', 'major');
    // No shape, no fingers.
    expect(badges()).toEqual([]);

    await fireEvent.click(shapeButton('x32010'));
    // C x32010: 3 2 1 on the fretted notes, 0 on the open strings, which have no tint.
    expect(badges()).toEqual(['1:0=0', '2:1=1', '3:0=0', '4:2=2', '5:3=3']);
    expect(tints()).toEqual(['1', '2', '3']);
    // Spoken as on the Scales page; the stepped-back notes have none.
    expect(cell(/^String 5, fret 3, /)).toHaveAccessibleName('String 5, fret 3, C, root, finger 3');
    expect(cell(/^String 3, open, /)).toHaveAccessibleName('String 3, open, G');
    expect(cell(/^String 1, fret 3, /)).toHaveAccessibleName('String 1, fret 3, G, dimmed');

    await fireEvent.click(shapeButton('x32010'));
    expect(badges()).toEqual([]);
  });

  it('fingers a barre and a shape above the capo, left-handed too', async () => {
    await startApp({
      change: (s) => {
        s.neck.position = 'fingers';
        s.instrument.capo = 2;
        s.leftHanded = true;
      },
    });
    await pick('Chord root', 'G');
    await pick('Chord quality', 'major');
    // G as the E shape above the capo, whose fret 2 is the open string: 3 5 5 4 3 3.
    await fireEvent.click(shapeButton('355433'));
    expect(badges()).toEqual(['1:3=1', '2:3=1', '3:4=2', '4:5=4', '5:5=3', '6:3=1']);
    expect(cell(/^String 6, fret 3, /)).toHaveAccessibleName('String 6, fret 3, G, root, finger 1');
    // Left-handed the badge is on the note's other side, still away from the nut.
    const badge = document.querySelector(
      `${CHORDS} svg.fretboard .finger[data-string="6"][data-fret="3"] circle`,
    )!;
    const label = document.querySelector(
      `${CHORDS} svg.fretboard g.dot[data-string="6"][data-fret="3"] text`,
    )!;
    expect(Number(badge.getAttribute('cx'))).toBeLessThan(Number(label.getAttribute('x')));
  });

  it('shows no fingers in any other mark', async () => {
    for (const position of ['shape', 'spotlight', 'ribbons', 'none'] as const) {
      window.localStorage.clear();
      await startApp({ change: (s) => (s.neck.position = position) });
      await pick('Chord quality', 'major');
      await fireEvent.click(shapeButton('x32010'));
      expect(badges(), position).toEqual([]);
      expect(cell(/^String 5, fret 3, /)).toHaveAccessibleName('String 5, fret 3, C, root');
      cleanup();
    }
  });

  it('collapses and expands, and keeps the choice across a restart', async () => {
    const storage = await startApp();
    await pick('Chord quality', 'major');
    expect(neckButton()).toHaveAttribute('aria-expanded', 'true');
    expect(grid()).toBeInTheDocument();

    await fireEvent.click(neckButton());
    expect(neckButton()).toHaveAttribute('aria-expanded', 'false');
    expect(grid()).toBeNull();
    expect(await storage.read(SETTINGS_DOCUMENT)).toMatch(/\[chords\]\nshow_neck = false/);

    cleanup();
    await startApp({ storage });
    await pick('Chord quality', 'major');
    expect(neckButton()).toHaveAttribute('aria-expanded', 'false');
    expect(grid()).toBeNull();
    await fireEvent.click(neckButton());
    expect(grid()).toBeInTheDocument();
  });

  it('plays a note when it is clicked or Enter is pressed on it', async () => {
    const { audio, gesture, frequencies } = audioSetup();
    await startApp({ audio });
    await pick('Chord quality', 'major');
    gesture.happen();
    const neck = within(grid()!);
    await fireEvent.click(neck.getByRole('gridcell', { name: /^String 5, fret 3, C/ }));
    expect(frequencies).toEqual([midiToHz(48)]);
    await fireEvent.keyDown(neck.getByRole('gridcell', { name: /^String 2, fret 1, C/ }), {
      key: 'Enter',
    });
    expect(frequencies).toEqual([midiToHz(48), midiToHz(60)]);
  });

  it('follows the instrument: strings, capo and left-handed', async () => {
    await startApp({
      change: (s) => {
        s.instrument = {
          kind: 'guitar',
          strings: 7,
          tuning: 'guitar-7-standard',
          frets: 27,
          capo: 2,
        };
        s.leftHanded = true;
      },
    });
    await pick('Chord quality', 'major');
    expect(grid()).toHaveAttribute('aria-rowcount', '7');
    expect(grid()).toHaveAttribute('aria-colcount', String(27 - 2 + 1));
    // Nothing below the capo.
    expect(
      Object.values(dots())
        .flat()
        .every((p) => Number(p.split(':')[1]) >= 2),
    ).toBe(true);
  });

  it('leaves the Scales page as it was', async () => {
    await startApp();
    goTo('Scales');
    const scales = () =>
      [...document.querySelectorAll<SVGGElement>('main[aria-label="Scales"] svg.fretboard g.dot')]
        .map((g) => `${g.dataset.string}:${g.dataset.fret}:${g.dataset.role}`)
        .sort();
    const before = scales();
    await pick('Chord quality', 'major');
    await fireEvent.click(shapeButton('x32010'));
    expect(scales()).toEqual(before);
    expect(on('Scales').getByRole('grid', { name: /^Fretboard: C Major, / })).toBeInTheDocument();
  });
});
