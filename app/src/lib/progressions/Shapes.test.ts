// The shapes strip of the Progressions page in the real app (ADR-71, ADR-86): the real WASM core,
// settings and browser storage. Which shape the core picks is its own tests' business; these
// check what the strip shows of it: the modes, the lock, browsing a chord's other shapes, what
// stays and moves between two shapes, the keyboard and Strum shapes.
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App.svelte';
import { appReady, goTo, progressionPicker, progressionsPage } from '../../test-shell';
import { AudioEngine } from '../audio';
import { seededRandom } from '../random';
import {
  defaultSettings,
  SETTINGS_DOCUMENT,
  serializeSettings,
  type VoiceLeadingMode,
} from '../settings';
import { BrowserStorage, type UserFiles } from '../storage';
import { getTuning, voiceLead, type ProgressionData } from '../theory';

const files: UserFiles = { save: async () => true, open: async () => null };

async function startApp(audio = new AudioEngine()) {
  const storage = new BrowserStorage(window.localStorage);
  if ((await storage.read(SETTINGS_DOCUMENT)) === null) {
    await storage.write(SETTINGS_DOCUMENT, serializeSettings(defaultSettings()));
  }
  render(App, { storage, files, random: seededRandom(7), audio });
  await appReady();
  return storage;
}

async function chooseProgression(text: string | RegExp) {
  const list = progressionPicker().getByRole('listbox', { name: 'Progression' });
  const value = within(list).getByRole('option', { name: text }).getAttribute('value');
  await fireEvent.change(list, { target: { value } });
  flushSync();
}

const page = () => progressionsPage();
const strip = () => page().getByRole('region', { name: 'Shapes' });
const cards = () =>
  within(strip().querySelector<HTMLElement>('ol.strip')!).getAllByRole('button') as HTMLElement[];
const chosen = () => cards().findIndex((card) => card.getAttribute('aria-pressed') === 'true');
const steps = () =>
  [...strip().querySelectorAll('.step')].map((step) =>
    [...step.children].map((part) => part.textContent).join(' '),
  );
const footers = () => cards().map((card) => card.querySelector('.footer')?.textContent ?? '');
const shapeOf = (index: number) =>
  cards()[index].querySelector('.footer .shape')?.textContent ?? '';
const mode = (name: string) =>
  within(strip()).getByRole('radio', { name: name }) as HTMLInputElement;
const lockButton = () => within(strip()).getByRole('button', { name: 'Lock shape' });
const browseButton = () => within(strip()).getByRole('button', { name: 'Browse shapes' });
const unsaved = () => page().getByRole('region', { name: 'Chosen progression' }).textContent;
const key = async (el: Element, init: KeyboardEventInit) => {
  await fireEvent.keyDown(el, init);
  flushSync();
  await Promise.resolve();
};
const click = async (el: Element) => {
  await fireEvent.click(el);
  flushSync();
};

const POP = 'I–V–vi–IV · I V vi IV';
const POP_DATA: ProgressionData = {
  id: 'x',
  name: 'x',
  key: 'C major',
  time: '4/4',
  chords: ['1', '5', '6', '4'].map((root, i) => ({
    root,
    chord: i === 2 ? 'minor' : 'major',
    beats: 4,
  })),
};
const CONSTRAINTS = {
  maxSpan: 4,
  openStrings: true,
  mutedStrings: true,
  inversions: false,
  startFret: 0,
};

/** The core's voice leading of the progression on a standard guitar, written as the strip does. */
const core = (mode: VoiceLeadingMode) =>
  voiceLead(POP_DATA, getTuning('guitar-6-standard')!, 24, 0, { ...CONSTRAINTS, mode }).chords.map(
    (chord) => {
      const parts = chord.voicing!.strings.map((s) => (s === null ? 'x' : String(s.fret)));
      return parts.join(parts.some((part) => part.length > 1) ? ' ' : '');
    },
  );

/** The frets of a written shape, the muted strings left out. */
const fretsIn = (text: string) =>
  (text.includes(' ') ? text.split(' ') : text.split(''))
    .filter((fret) => fret !== 'x')
    .map(Number);

describe('the shapes strip', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows no shapes until a progression is chosen', async () => {
    await startApp();
    goTo('Progressions');
    expect(page().queryByRole('region', { name: 'Shapes' })).toBeNull();
  });

  it('draws a diagram per chord with the chord and its shape, and the first is chosen', async () => {
    await startApp();
    await chooseProgression(POP);
    expect(cards()).toHaveLength(4);
    expect(strip().querySelectorAll('ol.strip svg')).toHaveLength(4);
    expect(cards().map((card) => card.querySelector('.symbol')?.textContent)).toEqual([
      'C',
      'G',
      'Am',
      'F',
    ]);
    expect(chosen()).toBe(0);
    expect(cards()[0].getAttribute('aria-label')).toMatch(/^Chord 1, C, shape [x\d()]+$/);
    // The chosen one carries a tick as well as its ring.
    expect(cards()[0].querySelector('.tick')).not.toBeNull();
    expect(cards()[1].querySelector('.tick')).toBeNull();
  });

  it('draws the diagrams in the neck’s look and for the instrument', async () => {
    await startApp();
    await chooseProgression(POP);
    // Six strings: a diagram of a six-string shape has a row per string.
    const svg = cards()[0].querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toMatch(/^C: /);
  });

  it('writes between two shapes the notes kept and the frets moved, as the core counts them', async () => {
    await startApp();
    await chooseProgression(POP);
    const led = voiceLead(POP_DATA, getTuning('guitar-6-standard')!, 24, 0, CONSTRAINTS);
    const expected = led.chords.slice(1).map((chord) => {
      const step = chord.fromPrevious!;
      const notes = step.kept.length;
      const frets = step.fretsMoved;
      return `→ ${notes} ${notes === 1 ? 'note' : 'notes'} kept ${frets} ${frets === 1 ? 'fret' : 'frets'} moved`;
    });
    expect(steps()).toEqual(expected);
    // The same words are in the chord's accessible name.
    expect(cards()[1].getAttribute('aria-label')).toContain('from the chord before: ');
    expect(cards()[0].getAttribute('aria-label')).not.toContain('from the chord before');
  });

  describe('voice leading', () => {
    it('offers the four modes, Smoothest to start with', async () => {
      await startApp();
      await chooseProgression(POP);
      const group = within(strip()).getByRole('group', { name: 'Voice leading' });
      const radios = within(group).getAllByRole('radio') as HTMLInputElement[];
      expect(radios.map((radio) => radio.closest('label')?.textContent?.trim())).toEqual([
        'Smoothest',
        'Stay in position',
        'Open shapes',
        'As chosen',
      ]);
      expect(radios.map((radio) => radio.checked)).toEqual([true, false, false, false]);
      expect(within(strip()).queryByLabelText('Window from fret')).toBeNull();
    });

    it('chooses the shapes by the mode, and remembers it', async () => {
      const storage = await startApp();
      await chooseProgression(POP);
      await click(mode('Open shapes'));
      const open = core('open-shapes');
      expect(cards().map((_, i) => shapeOf(i))).toEqual(open);
      expect(open).not.toEqual(core('as-chosen'));
      await waitFor(async () =>
        expect(await storage.read(SETTINGS_DOCUMENT)).toMatch(
          /\[progressions\][^[]*voice_leading = "open-shapes"/,
        ),
      );
      cleanup();
      await startApp();
      await chooseProgression(POP);
      expect(mode('Open shapes').checked).toBe(true);
      expect(shapeOf(0)).toBe(open[0]);
    });

    it('changes the shapes when the mode changes', async () => {
      await startApp();
      await chooseProgression(POP);
      const smoothest = footers();
      await click(mode('Stay in position'));
      expect(mode('Stay in position').checked).toBe(true);
      await click(mode('As chosen'));
      await click(mode('Smoothest'));
      expect(footers()).toEqual(smoothest);
    });

    it('Stay in position has a window field, Auto until it is set, and keeps the shapes in it', async () => {
      await startApp();
      await chooseProgression(POP);
      await click(mode('Stay in position'));
      const field = within(strip()).getByLabelText('Window from fret') as HTMLInputElement;
      const auto = within(strip()).getByRole('button', { name: 'Auto' });
      expect(auto.getAttribute('aria-pressed')).toBe('true');
      // Auto shows the window the search chose.
      expect(Number(field.value)).toBeGreaterThan(0);
      field.value = '7';
      await fireEvent.change(field);
      flushSync();
      expect(auto.getAttribute('aria-pressed')).toBe('false');
      expect(strip().textContent).toContain('frets 7–11');
      for (const card of cards()) {
        const fretted = fretsIn(card.querySelector('.footer .shape')?.textContent ?? '').filter(
          (fret) => fret > 0,
        );
        expect(Math.min(...fretted)).toBeGreaterThanOrEqual(7);
        expect(Math.max(...fretted)).toBeLessThanOrEqual(11);
      }
      await click(auto);
      expect(auto.getAttribute('aria-pressed')).toBe('true');
    });

    it('As chosen takes each chord’s best shape, so a lock is all that changes it', async () => {
      await startApp();
      await chooseProgression(POP);
      await click(mode('As chosen'));
      const best = footers();
      await click(cards()[1]);
      await click(lockButton());
      expect(shapeOf(1)).toBe(best[1].replace(/^✓/, '').match(/[x\d()]{4,}/)![0]);
      expect(footers().filter((text) => text.includes('Locked'))).toHaveLength(1);
    });
  });

  describe('lock and browsing', () => {
    it('locks the chosen chord’s shape, marks it and unlocks it again', async () => {
      await startApp();
      await chooseProgression(POP);
      await click(cards()[1]);
      expect(chosen()).toBe(1);
      expect(lockButton().getAttribute('aria-pressed')).toBe('false');
      const before = shapeOf(1);
      await click(lockButton());
      expect(lockButton().getAttribute('aria-pressed')).toBe('true');
      expect(cards()[1].querySelector('.locked')?.textContent).toBe('Locked');
      expect(cards()[1].getAttribute('aria-label')).toContain(', locked');
      expect(shapeOf(1)).toBe(before);
      expect(strip().querySelector('[role="status"]')?.textContent).toBe(
        `Shape ${before} of G locked.`,
      );
      // It is part of the progression: it is changed and so unsaved.
      expect(unsaved()).toContain('unsaved');
      await click(lockButton());
      expect(lockButton().getAttribute('aria-pressed')).toBe('false');
      expect(strip().querySelector('.locked')).toBeNull();
      expect(unsaved()).not.toContain('unsaved');
    });

    it('keeps a locked shape through a change of mode', async () => {
      await startApp();
      await chooseProgression(POP);
      await click(cards()[3]);
      await click(lockButton());
      const locked = shapeOf(3);
      for (const name of ['Open shapes', 'Stay in position', 'As chosen', 'Smoothest']) {
        await click(mode(name));
        expect(shapeOf(3)).toBe(locked);
        expect(cards()[3].querySelector('.locked')).not.toBeNull();
      }
    });

    it('is undone with Ctrl+Z on the bars like any other edit', async () => {
      await startApp();
      await chooseProgression(POP);
      await click(cards()[2]);
      await click(lockButton());
      const bars = page().getByRole('region', { name: 'Bars' });
      const undo = within(bars).getByRole('button', { name: /^Undo/ });
      await click(undo);
      expect(strip().querySelector('.locked')).toBeNull();
      expect(lockButton().getAttribute('aria-pressed')).toBe('false');
    });

    it('lists the chord’s other shapes on request and locks the one picked, playing it', async () => {
      const audio = new AudioEngine();
      const strum = vi.spyOn(audio, 'strum').mockReturnValue(true);
      await startApp(audio);
      await chooseProgression(POP);
      await click(cards()[1]);
      expect(browseButton().getAttribute('aria-expanded')).toBe('false');
      expect(within(strip()).queryByRole('list', { name: 'Shapes of G' })).toBeNull();
      await click(browseButton());
      expect(browseButton().getAttribute('aria-expanded')).toBe('true');
      const list = within(strip()).getByRole('list', { name: 'Shapes of G' });
      const options = within(list).getAllByRole('button');
      expect(options.length).toBeGreaterThan(3);
      // The one in the strip is marked among them.
      const current = options.filter((o) => o.getAttribute('aria-pressed') === 'true');
      expect(current).toHaveLength(1);
      expect(current[0].getAttribute('aria-label')).toContain(shapeOf(1));
      // Another one is picked: it replaces the chord's shape, is locked and sounds.
      const other = options.find((o) => o.getAttribute('aria-pressed') === 'false')!;
      const text = other.querySelector('.footer .shape')!.textContent!;
      expect(text).not.toBe(shapeOf(1));
      await click(other);
      expect(shapeOf(1)).toBe(text);
      expect(cards()[1].querySelector('.locked')).not.toBeNull();
      expect(lockButton().getAttribute('aria-pressed')).toBe('true');
      expect(strum).toHaveBeenCalledTimes(1);
      expect(
        within(strip())
          .getByRole('list', { name: 'Shapes of G' })
          .querySelector('[aria-pressed="true"] .footer .shape')?.textContent,
      ).toBe(text);
      await click(browseButton());
      expect(within(strip()).queryByRole('list', { name: 'Shapes of G' })).toBeNull();
    });

    it('lists the shapes of the chord now chosen', async () => {
      await startApp();
      await chooseProgression(POP);
      await click(browseButton());
      expect(within(strip()).getByRole('list', { name: 'Shapes of C' })).toBeTruthy();
      await click(cards()[2]);
      expect(within(strip()).getByRole('list', { name: 'Shapes of Am' })).toBeTruthy();
    });
  });

  describe('keyboard', () => {
    it('has one diagram in the tab order and chooses with the arrow keys', async () => {
      await startApp();
      await chooseProgression(POP);
      expect(cards().map((c) => c.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1']);
      await key(cards()[0], { key: 'ArrowRight' });
      expect(chosen()).toBe(1);
      expect(document.activeElement).toBe(cards()[1]);
      await key(cards()[1], { key: 'End' });
      expect(chosen()).toBe(3);
      await key(cards()[3], { key: 'ArrowRight' });
      expect(chosen()).toBe(3);
      await key(cards()[3], { key: 'ArrowLeft' });
      expect(chosen()).toBe(2);
      await key(cards()[2], { key: 'Home' });
      expect(chosen()).toBe(0);
      expect(cards().map((c) => c.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1']);
    });

    it('gives every control a name and none a positive tabindex', async () => {
      await startApp();
      await chooseProgression(POP);
      await click(browseButton());
      for (const control of strip().querySelectorAll<HTMLElement>('button, input')) {
        expect(Number(control.getAttribute('tabindex') ?? 0)).toBeLessThanOrEqual(0);
        expect(
          control.ariaLabel ||
            control.textContent?.trim() ||
            control.closest('label')?.textContent?.trim(),
        ).toBeTruthy();
      }
    });
  });

  describe('Strum shapes', () => {
    it('plays the shapes in order, a chord after another, and then stops', async () => {
      const audio = new AudioEngine();
      const strum = vi.spyOn(audio, 'strum').mockReturnValue(true);
      const stop = vi.spyOn(audio, 'stop').mockImplementation(() => {});
      await startApp(audio);
      await chooseProgression(POP);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const button = within(strip()).getByRole('button', { name: /Strum shapes/ });
      await click(button);
      expect(strum).toHaveBeenCalledTimes(1);
      expect(button.textContent).toContain('Stop strumming');
      expect(cards()[0].closest('li')!.classList.contains('playing')).toBe(true);
      for (let n = 2; n <= 4; n += 1) {
        vi.advanceTimersByTime(1100);
        flushSync();
        expect(strum).toHaveBeenCalledTimes(n);
        expect(cards()[n - 1].closest('li')!.classList.contains('playing')).toBe(true);
      }
      // What was strummed is the strip's shapes: lowest string first, a pitch per sounding string.
      const first = strum.mock.calls[0][0] as number[];
      expect(first).toEqual([...first].sort((a, b) => a - b));
      expect(first).toHaveLength(5);
      vi.advanceTimersByTime(1100);
      flushSync();
      expect(strum).toHaveBeenCalledTimes(4);
      expect(button.textContent).toContain('Strum shapes');
      expect(strip().querySelector('.playing')).toBeNull();
      expect(stop).not.toHaveBeenCalled();
    });

    it('stops on request, silencing what rings', async () => {
      const audio = new AudioEngine();
      const strum = vi.spyOn(audio, 'strum').mockReturnValue(true);
      const stop = vi.spyOn(audio, 'stop').mockImplementation(() => {});
      await startApp(audio);
      await chooseProgression(POP);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      await click(within(strip()).getByRole('button', { name: /Strum shapes/ }));
      await click(within(strip()).getByRole('button', { name: /Stop strumming/ }));
      expect(stop).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(5000);
      expect(strum).toHaveBeenCalledTimes(1);
      expect(within(strip()).getByRole('button', { name: /Strum shapes/ })).toBeTruthy();
    });
  });
});
