// The bars of the Progressions page in the real app (ADR-71, ADR-84): the real WASM core, settings
// and browser storage. What the core knows (functions, brackets, numerals) is its own tests'
// business; these check what the page shows of it and the editing, by keyboard and by drag.
import { cleanup, fireEvent, render, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../../App.svelte';
import { appReady, goTo, progressionPicker, progressionsPage } from '../../test-shell';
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
  return storage;
}

async function chooseProgression(text: string | RegExp) {
  const list = progressionPicker().getByRole('listbox', { name: 'Progression' });
  const value = within(list).getByRole('option', { name: text }).getAttribute('value');
  await fireEvent.change(list, { target: { value } });
  flushSync();
}

const page = () => progressionsPage();
const bars = () => page().getByRole('region', { name: 'Bars' });
const cards = () =>
  within(page().getByRole('list', { name: /^Chords of / })).getAllByRole('button') as HTMLElement[];
const texts = (selector: string) =>
  cards().map((card) => card.querySelector(selector)?.textContent ?? null);
const chosen = () => cards().findIndex((card) => card.getAttribute('aria-pressed') === 'true');
const toolButton = (name: string | RegExp) =>
  within(bars().querySelector<HTMLElement>('[role="toolbar"]')!).getByRole('button', {
    name,
  }) as HTMLButtonElement;
const key = async (el: Element, init: KeyboardEventInit) => {
  await fireEvent.keyDown(el, init);
  flushSync();
  await Promise.resolve();
};
const unsaved = () => page().getByRole('region', { name: 'Chosen progression' }).textContent;

const POP = 'I–V–vi–IV · I V vi IV';

describe('the bars', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('shows no bars until a progression is chosen', async () => {
    await startApp();
    goTo('Progressions');
    expect(page().queryByRole('region', { name: 'Bars' })).toBeNull();
  });

  it('draws a card per chord with numeral over symbol, as wide as its beats, and the first is chosen', async () => {
    await startApp();
    await chooseProgression(POP);
    expect(texts('.main')).toEqual(['I', 'V', 'vi', 'IV']);
    expect(texts('.symbol')).toEqual(['C', 'G', 'Am', 'F']);
    expect(cards().map((c) => c.closest('li')!.style.getPropertyValue('--span'))).toEqual([
      '4',
      '4',
      '4',
      '4',
    ]);
    expect(chosen()).toBe(0);
    expect(cards()[1].getAttribute('aria-label')).toBe('Chord 2, bar 2, G, V, dominant, 4 beats');
    expect(bars().querySelectorAll('.bar-number')).toHaveLength(4);
  });

  it('shows the function as a letter, and for a chord outside the key why', async () => {
    await startApp();
    await chooseProgression(/^I–♭VII–IV/);
    const badges = cards().map((c) => c.querySelector('.function')?.textContent ?? null);
    expect(badges).toEqual(['T', 'S', 'S']);
    expect(cards()[0].querySelector('.function')?.getAttribute('style')).toContain('--degree-0');
    // The ♭VII is borrowed, and says from which key; the typed numeral stays on the card.
    expect(cards()[1].querySelector('.why')?.textContent).toMatch(/^from D /);
    expect(texts('.main')[1]).toBe('♭VII');
    expect(cards()[0].querySelector('.why')).toBeNull();
  });

  it('draws the cadence under the bars with the bars it spans', async () => {
    await startApp();
    await chooseProgression(/^ii–V–I/);
    const brackets = within(
      page().getByRole('list', { name: 'Cadences and patterns' }),
    ).getAllByRole('listitem');
    const names = brackets.map((b) => b.getAttribute('aria-label'));
    expect(names).toContain('ii–V–I, bars 1 to 4');
  });

  it('leads with the numeral, the symbol or the Nashville number as Show says, and remembers it', async () => {
    const storage = await startApp();
    await chooseProgression(POP);
    await fireEvent.click(within(bars()).getByRole('radio', { name: 'Symbols' }));
    flushSync();
    expect(texts('.main')).toEqual(['C', 'G', 'Am', 'F']);
    expect(texts('.sub')).toEqual(['I', 'V', 'vi', 'IV']);
    await fireEvent.click(within(bars()).getByRole('radio', { name: 'Nashville' }));
    flushSync();
    expect(texts('.main')).toEqual(['1', '5', '6m', '4']);
    expect(texts('.sub')).toEqual(['C', 'G', 'Am', 'F']);
    await vi_wait(async () =>
      expect(await storage.read(SETTINGS_DOCUMENT)).toMatch(
        /\[progressions\][^[]*show = "nashville"/,
      ),
    );
    cleanup();
    await startApp();
    expect(
      (within(bars()).getByRole('radio', { name: 'Nashville' }) as HTMLInputElement).checked,
    ).toBe(true);
  });

  describe('editing', () => {
    it('chooses by click and by arrow keys, with one card in the tab order', async () => {
      await startApp();
      await chooseProgression(POP);
      expect(cards().map((c) => c.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1']);
      await fireEvent.click(cards()[2]);
      expect(chosen()).toBe(2);
      await key(cards()[2], { key: 'ArrowRight' });
      expect(chosen()).toBe(3);
      expect(document.activeElement).toBe(cards()[3]);
      await key(cards()[3], { key: 'ArrowRight' });
      expect(chosen()).toBe(3);
      await key(cards()[3], { key: 'Home' });
      expect(chosen()).toBe(0);
      await key(cards()[0], { key: 'End' });
      expect(chosen()).toBe(3);
      await key(cards()[3], { key: 'ArrowLeft' });
      expect(chosen()).toBe(2);
    });

    it('moves a chord with Ctrl+arrows and the buttons, and says there are unsaved changes', async () => {
      await startApp();
      await chooseProgression(POP);
      expect(unsaved()).not.toContain('unsaved');
      await key(cards()[0], { key: 'ArrowRight', ctrlKey: true });
      expect(texts('.symbol')).toEqual(['G', 'C', 'Am', 'F']);
      expect(chosen()).toBe(1);
      expect(document.activeElement).toBe(cards()[1]);
      expect(unsaved()).toContain('unsaved changes');
      await key(cards()[1], { key: 'ArrowLeft', ctrlKey: true });
      expect(texts('.symbol')).toEqual(['C', 'G', 'Am', 'F']);
      // At the ends there is nowhere to go.
      await key(cards()[0], { key: 'ArrowLeft', ctrlKey: true });
      expect(texts('.symbol')).toEqual(['C', 'G', 'Am', 'F']);
      await fireEvent.click(toolButton('Move chord later'));
      expect(texts('.symbol')).toEqual(['G', 'C', 'Am', 'F']);
      expect(toolButton('Move chord earlier').disabled).toBe(false);
    });

    it('changes the length with Shift+arrows and the buttons, from 1 beat up', async () => {
      await startApp();
      await chooseProgression(POP);
      const span = () => cards().map((c) => c.closest('li')!.style.getPropertyValue('--span'));
      await key(cards()[0], { key: 'ArrowRight', shiftKey: true });
      expect(span()).toEqual(['5', '4', '4', '4']);
      expect(cards()[0].getAttribute('aria-label')).toContain('5 beats');
      await fireEvent.click(toolButton('Shorten chord by a beat'));
      await fireEvent.click(toolButton('Shorten chord by a beat'));
      await fireEvent.click(toolButton('Shorten chord by a beat'));
      await fireEvent.click(toolButton('Shorten chord by a beat'));
      expect(span()[0]).toBe('1');
      expect(toolButton('Shorten chord by a beat').disabled).toBe(true);
      await key(cards()[0], { key: 'ArrowLeft', shiftKey: true });
      expect(span()[0]).toBe('1');
      await fireEvent.click(toolButton('Lengthen chord by a beat'));
      expect(span()[0]).toBe('2');
    });

    it('adds a bar after the chosen chord, duplicates it and removes it', async () => {
      await startApp();
      await chooseProgression(POP);
      await fireEvent.click(cards()[1]);
      await fireEvent.click(toolButton('Add bar'));
      expect(texts('.symbol')).toEqual(['C', 'G', 'G', 'Am', 'F']);
      expect(chosen()).toBe(2);
      expect(page().getByRole('region', { name: 'Chosen progression' }).textContent).toContain(
        '5 bars in 4/4',
      );
      await key(cards()[2], { key: 'd', ctrlKey: true });
      expect(texts('.symbol')).toEqual(['C', 'G', 'G', 'G', 'Am', 'F']);
      expect(chosen()).toBe(3);
      await key(cards()[3], { key: 'Delete' });
      expect(texts('.symbol')).toEqual(['C', 'G', 'G', 'Am', 'F']);
      await fireEvent.click(toolButton('Remove'));
      expect(texts('.symbol')).toEqual(['C', 'G', 'G', 'F']);
      expect(chosen()).toBe(3);
      expect(document.activeElement).toBe(cards()[3]);
    });

    it('starts an empty progression with its tonic chord, and shows no bars again after removing it', async () => {
      await startApp();
      goTo('Progressions');
      await fireEvent.click(
        within(page().getByRole('region')).getByRole('button', { name: 'Choose progression' }),
      );
      await fireEvent.click(screen_button('New progression'));
      flushSync();
      expect(within(bars()).getByText(/No chords yet/)).toBeVisible();
      await fireEvent.click(toolButton('Add bar'));
      expect(texts('.symbol')).toEqual(['C']);
      expect(texts('.main')).toEqual(['I']);
      await key(cards()[0], { key: 'Delete' });
      expect(within(bars()).getByText(/No chords yet/)).toBeVisible();
      expect(toolButton('Duplicate').disabled).toBe(true);
    });

    it('undoes and redoes every edit, by key and by button, and the unsaved marker follows', async () => {
      await startApp();
      await chooseProgression(POP);
      expect(toolButton('Undo').disabled).toBe(true);
      await key(cards()[0], { key: 'ArrowRight', ctrlKey: true });
      await key(cards()[1], { key: 'ArrowRight', shiftKey: true });
      expect(texts('.symbol')).toEqual(['G', 'C', 'Am', 'F']);
      await key(cards()[1], { key: 'z', ctrlKey: true });
      expect(cards()[1].closest('li')!.style.getPropertyValue('--span')).toBe('4');
      await fireEvent.click(toolButton('Undo'));
      expect(texts('.symbol')).toEqual(['C', 'G', 'Am', 'F']);
      expect(unsaved()).not.toContain('unsaved');
      expect(toolButton('Undo').disabled).toBe(true);
      await key(cards()[0], { key: 'z', ctrlKey: true, shiftKey: true });
      expect(texts('.symbol')).toEqual(['G', 'C', 'Am', 'F']);
      await fireEvent.click(toolButton('Redo'));
      expect(cards()[1].closest('li')!.style.getPropertyValue('--span')).toBe('5');
      expect(toolButton('Redo').disabled).toBe(true);
      expect(unsaved()).toContain('unsaved changes');
      // A new edit drops what was undone.
      await key(cards()[1], { key: 'y', ctrlKey: true });
      await key(cards()[1], { key: 'z', ctrlKey: true });
      await key(cards()[0], { key: 'Delete' });
      expect(toolButton('Redo').disabled).toBe(true);
    });

    it('moves a card by dragging it onto another, and changes the length by dragging its edge', async () => {
      await startApp();
      await chooseProgression(POP);
      await fireEvent.dragStart(cards()[3]);
      await fireEvent.dragOver(cards()[1].closest('li')!);
      await fireEvent.drop(cards()[1].closest('li')!);
      flushSync();
      expect(texts('.symbol')).toEqual(['C', 'F', 'G', 'Am']);
      expect(chosen()).toBe(1);

      const edge = cards()[0].closest('li')!.querySelector<HTMLElement>('.edge')!;
      await fireEvent.pointerDown(edge, { clientX: 100, pointerId: 1 });
      await fireEvent.pointerMove(edge, { clientX: 100 + 52 * 2, pointerId: 1 });
      await fireEvent.pointerUp(edge, { pointerId: 1 });
      flushSync();
      expect(cards()[0].closest('li')!.style.getPropertyValue('--span')).toBe('6');
      // The whole drag is one undo step.
      await fireEvent.click(toolButton('Undo'));
      expect(cards()[0].closest('li')!.style.getPropertyValue('--span')).toBe('4');
    });

    it('puts a long progression in a card that scrolls sideways', async () => {
      await startApp();
      await chooseProgression(/^12-bar blues/);
      expect(cards()).toHaveLength(7);
      expect(bars().querySelector('.scroll')).not.toBeNull();
    });
  });

  it('gives every card and button a name and none a positive tabindex', async () => {
    await startApp();
    await chooseProgression(POP);
    for (const control of bars().querySelectorAll<HTMLElement>('button, input')) {
      expect(Number(control.getAttribute('tabindex') ?? 0)).toBeLessThanOrEqual(0);
      expect(
        control.ariaLabel ||
          control.textContent?.trim() ||
          control.closest('label')?.textContent?.trim(),
      ).toBeTruthy();
    }
  });
});

import { screen, waitFor } from '@testing-library/svelte';
const vi_wait = waitFor;
const screen_button = (name: string) => screen.getByRole('button', { name: new RegExp(name) });
