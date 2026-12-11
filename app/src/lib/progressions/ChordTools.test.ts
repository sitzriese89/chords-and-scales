// The chord palette and the suggestions on the Progressions page in the real app (ADR-71, ADR-85):
// the real WASM core, settings and browser storage. Which chords fit is the core's own tests'
// business; these check what the page lists of it and that a click or Use edits the progression.
import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../../App.svelte';
import { appReady, progressionPicker, progressionsPage } from '../../test-shell';
import { seededRandom } from '../random';
import { defaultSettings, SETTINGS_DOCUMENT, serializeSettings } from '../settings';
import { BrowserStorage, type UserFiles } from '../storage';

const files: UserFiles = { save: async () => true, open: async () => null };

async function startApp() {
  const storage = new BrowserStorage(window.localStorage);
  if ((await storage.read(SETTINGS_DOCUMENT)) === null) {
    await storage.write(SETTINGS_DOCUMENT, serializeSettings(defaultSettings()));
  }
  render(App, { storage, files, random: seededRandom(7) });
  await appReady();
}

async function chooseProgression(text: string | RegExp) {
  const list = progressionPicker().getByRole('listbox', { name: 'Progression' });
  const value = within(list).getByRole('option', { name: text }).getAttribute('value');
  await fireEvent.change(list, { target: { value } });
  flushSync();
}

const page = () => progressionsPage();
const palette = () => page().getByRole('region', { name: 'Add a chord' });
const suggestions = () => page().getByRole('region', { name: 'Suggestions' });
const cards = () =>
  within(page().getByRole('list', { name: /^Chords of / })).getAllByRole('button') as HTMLElement[];
const symbols = () => cards().map((card) => card.querySelector('.symbol')?.textContent);
const chosen = () => cards().findIndex((card) => card.getAttribute('aria-pressed') === 'true');
const click = async (element: HTMLElement) => {
  await fireEvent.click(element);
  flushSync();
};
const row = (title: string | RegExp) => within(palette()).getByRole('group', { name: title });
const names = (title: string | RegExp) =>
  within(row(title))
    .getAllByRole('button')
    .map((b) => b.getAttribute('aria-label'));

async function newProgression() {
  await click(progressionPicker().getByRole('button', { name: 'New progression' }));
}

const POP = 'I–V–vi–IV · I V vi IV';
const II_V_I = /^ii–V–I/;

describe('the chord palette', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('is not there until a progression is chosen', async () => {
    await startApp();
    expect(page().queryByRole('region', { name: 'Add a chord' })).toBeNull();
    expect(page().queryByRole('region', { name: 'Suggestions' })).toBeNull();
  });

  it('lists the key’s triads, the chords borrowed from the parallel key and the secondary dominants', async () => {
    await startApp();
    await chooseProgression(POP);
    expect(names('In C major')).toEqual([
      'C, I',
      'Dm, ii',
      'Em, iii',
      'F, IV',
      'G, V',
      'Am, vi',
      'Bdim, vii°',
    ]);
    expect(names('Borrowed from C minor')).toContain('A♭, ♭VI');
    expect(names('Secondary dominants')).toContain('D, V/V');
  });

  it('switches to 7th chords', async () => {
    await startApp();
    await chooseProgression(POP);
    await click(within(palette()).getByRole('radio', { name: '7th chords' }));
    expect(names('In C major').slice(0, 2)).toEqual(['Cmaj7, Imaj7', 'Dm7, ii7']);
    expect(names('Secondary dominants')).toContain('D7, V7/V');
  });

  it('inserts a chord after the chosen one and chooses it, and undo takes it back', async () => {
    await startApp();
    await chooseProgression(POP);
    await click(cards()[1]);
    await click(within(row('In C major')).getByRole('button', { name: 'Dm, ii' }));
    expect(symbols()).toEqual(['C', 'G', 'Dm', 'Am', 'F']);
    expect(chosen()).toBe(2);
    expect(cards()[2].closest('li')!.style.getPropertyValue('--span')).toBe('4');
    expect(within(palette()).getByRole('status').textContent).toBe('Added Dm as chord 3.');
    await click(page().getByRole('button', { name: 'Undo' }));
    expect(symbols()).toEqual(['C', 'G', 'Am', 'F']);
  });

  it('inserts a borrowed chord and a secondary dominant by their place in the key', async () => {
    await startApp();
    await chooseProgression(POP);
    await click(within(row(/^Borrowed from/)).getByRole('button', { name: 'A♭, ♭VI' }));
    await click(within(row('Secondary dominants')).getByRole('button', { name: 'D, V/V' }));
    expect(symbols()).toEqual(['C', 'A♭', 'D', 'G', 'Am', 'F']);
    expect(cards()[1].querySelector('.main')?.textContent).toBe('♭VI');
    expect(cards()[2].querySelector('.why')?.textContent).toBe('secondary dominant');
  });

  it('starts an empty progression', async () => {
    await startApp();
    await chooseProgression(POP);
    await newProgression();
    await click(within(row('In C major')).getByRole('button', { name: 'G, V' }));
    expect(symbols()).toEqual(['G']);
    expect(chosen()).toBe(0);
  });

  describe('typing a chord', () => {
    const typeIn = async (text: string) => {
      const field = within(palette()).getByRole('textbox', {
        name: 'Type a symbol…',
      }) as HTMLInputElement;
      await fireEvent.input(field, { target: { value: text } });
      await fireEvent.submit(field.closest('form')!);
      flushSync();
      return field;
    };

    it('reads a chord symbol, with a slash bass', async () => {
      await startApp();
      await chooseProgression(POP);
      const field = await typeIn('F#m7b5/C');
      expect(symbols()).toEqual(['C', 'F♯m7♭5/C', 'G', 'Am', 'F']);
      expect(field.value).toBe('');
    });

    it('reads a Roman numeral in the key', async () => {
      await startApp();
      await chooseProgression(POP);
      await typeIn('bVII');
      expect(symbols()).toEqual(['C', 'B♭', 'G', 'Am', 'F']);
      await typeIn('V7/vi');
      expect(symbols()).toEqual(['C', 'B♭', 'E7', 'G', 'Am', 'F']);
    });

    it('says what is wrong and keeps the text and the progression', async () => {
      await startApp();
      await chooseProgression(POP);
      const field = await typeIn('Cxyz');
      expect(within(palette()).getByRole('alert').textContent).not.toBe('');
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(field.value).toBe('Cxyz');
      expect(symbols()).toEqual(['C', 'G', 'Am', 'F']);
      await fireEvent.input(field, { target: { value: 'Cx' } });
      expect(within(palette()).queryByRole('alert')).toBeNull();
    });
  });
});

describe('the suggestions', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  const group = (name: 'Next' | 'Replace') => within(suggestions()).getByRole('group', { name });
  const item = (name: 'Next' | 'Replace', text: string) =>
    within(group(name))
      .getAllByRole('listitem')
      .find((li) => li.querySelector('.symbol')?.textContent === text) as HTMLElement;
  const use = (li: HTMLElement) => click(within(li).getByRole('button', { name: /^Use/ }));

  it('lists what can follow and what can replace the chosen chord, each with its reason', async () => {
    await startApp();
    await chooseProgression(II_V_I);
    await click(cards()[1]);
    const replace = within(group('Replace')).getAllByRole('listitem');
    expect(replace.length).toBeGreaterThan(1);
    for (const li of replace) expect(li.querySelector('.reason')?.textContent).not.toBe('');
    const tritone = item('Replace', 'D♭7');
    expect(tritone.querySelector('.reason')?.textContent).toMatch(/^Tritone substitute/);
    expect(tritone.querySelector('.tag')?.textContent).toBe('jazzy');
    expect(tritone.querySelector('.numeral')?.textContent).toBe('subV7');
    expect(within(group('Next')).getAllByRole('listitem').length).toBeGreaterThan(0);
  });

  it('follows the chosen chord', async () => {
    await startApp();
    await chooseProgression(II_V_I);
    await click(cards()[1]);
    expect(item('Replace', 'D♭7')).toBeTruthy();
    await click(cards()[2]);
    expect(item('Replace', 'D♭7')).toBeUndefined();
  });

  it('Use replaces the chosen chord with a substitute', async () => {
    await startApp();
    await chooseProgression(II_V_I);
    await click(cards()[1]);
    const before = symbols();
    await use(item('Replace', 'D♭7'));
    expect(symbols()).toEqual(before.map((s, i) => (i === 1 ? 'D♭7' : s)));
    expect(chosen()).toBe(1);
    expect(within(suggestions()).getByRole('status').textContent).toBe(
      'Replaced chord 2 with D♭7.',
    );
  });

  it('Use puts a split into ii–V in place of one chord', async () => {
    await startApp();
    await chooseProgression(II_V_I);
    await click(cards()[1]);
    const before = symbols();
    const split = within(group('Replace'))
      .getAllByRole('listitem')
      .find((li) => li.querySelector('.symbol')?.textContent?.includes(' – '));
    expect(split).toBeTruthy();
    await use(split!);
    expect(symbols()).toHaveLength(before.length + 1);
    expect(symbols().slice(1, 3)).toEqual(['Dm7', 'G7']);
    expect(chosen()).toBe(1);
  });

  it('Use adds a next chord after the chosen chord', async () => {
    await startApp();
    await chooseProgression(POP);
    const first = within(group('Next')).getAllByRole('listitem')[0];
    const symbol = first.querySelector('.symbol')!.textContent;
    await use(first);
    expect(symbols()).toHaveLength(5);
    expect(symbols()[1]).toBe(symbol);
    expect(chosen()).toBe(1);
    await click(page().getByRole('button', { name: 'Undo' }));
    expect(symbols()).toEqual(['C', 'G', 'Am', 'F']);
  });

  it('asks for a chord when none is chosen', async () => {
    await startApp();
    await chooseProgression(POP);
    await newProgression();
    expect(within(suggestions()).getByText(/Choose a chord/)).toBeTruthy();
  });
});
