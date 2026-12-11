// The Progressions page and its picker in the real app (ADR-71, ADR-83): the real WASM core,
// settings and browser storage, a fake pair of file dialogs.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../../App.svelte';
import {
  appReady,
  goTo,
  pageTab,
  progressionPicker,
  progressionPickerButton,
  progressionsPage,
  toolbar,
} from '../../test-shell';
import { seededRandom } from '../random';
import { defaultSettings, SETTINGS_DOCUMENT, serializeSettings, type Settings } from '../settings';
import { BrowserStorage, type PickedFile, type SaveRequest, type UserFiles } from '../storage';
import { USER_PROGRESSIONS_DOCUMENT } from '../user-catalogs.svelte';

class FakeFiles implements UserFiles {
  saved: SaveRequest[] = [];
  picked: PickedFile | null = null;
  async save(file: SaveRequest) {
    this.saved.push(file);
    return true;
  }
  async open() {
    return this.picked;
  }
}

async function startApp(options: { change?: (s: Settings) => void; files?: FakeFiles } = {}) {
  const storage = new BrowserStorage(window.localStorage);
  if ((await storage.read(SETTINGS_DOCUMENT)) === null) {
    const settings = defaultSettings();
    options.change?.(settings);
    await storage.write(SETTINGS_DOCUMENT, serializeSettings(settings));
  }
  const files = options.files ?? new FakeFiles();
  render(App, { storage, files, random: seededRandom(7) });
  await appReady();
  return { storage, files };
}

/** Closes the app and opens it again on the same storage, as a restart does. */
async function restart(files?: FakeFiles) {
  cleanup();
  return startApp({ files });
}

const picker = () => progressionPicker();
const list = () => picker().getByRole('listbox', { name: 'Progression' });
const optionNames = () =>
  within(list())
    .getAllByRole('option')
    .map((o) => o.textContent ?? '');
const groupNames = () =>
  within(list())
    .getAllByRole('group')
    .map((g) => g.getAttribute('label'));
async function chooseOption(text: string | RegExp) {
  const value = within(list()).getByRole('option', { name: text }).getAttribute('value');
  await fireEvent.change(list(), { target: { value } });
  flushSync();
}
const card = () => progressionsPage().getByRole('region', { name: 'Chosen progression' });
const symbols = () =>
  within(progressionsPage().getByRole('list', { name: /^Chords of / }))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('.symbol')?.textContent);
const field = (name: string) => within(card()).getByRole('combobox', { name }) as HTMLSelectElement;

describe('the Progressions and Circle pages', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('has the tabs Scales, Chords, Progressions, Circle and Sheet (n), in that order', async () => {
    await startApp();
    const tabs = within(screen.getByRole('navigation', { name: 'Pages' }))
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(tabs).toEqual(['Scales', 'Chords', 'Progressions', 'Circle', 'Sheet (0)']);
  });

  it('shows an empty state on Circle and remembers the page', async () => {
    await startApp();
    goTo('Circle');
    expect(pageTab('Circle').getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('main', { name: 'Circle' })).toBeVisible();
    expect(screen.getByText('The circle of fifths is coming')).toBeVisible();
    // No picker for the page.
    expect(toolbar().queryByRole('button', { name: /^.?\s*Choose/ })).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Go to Progressions' }));
    expect(pageTab('Progressions').getAttribute('aria-current')).toBe('page');

    await restart();
    expect(pageTab('Progressions').getAttribute('aria-current')).toBe('page');
  });

  it('shows an empty state with no progression, whose button opens the drawer', async () => {
    await startApp();
    goTo('Progressions');
    expect(screen.getByText('No progression chosen yet')).toBeVisible();
    const toolbarButton = progressionPickerButton();
    expect(toolbarButton.getAttribute('aria-controls')).toBe('progression-drawer');
    await fireEvent.click(
      within(progressionsPage().getByRole('region')).getByRole('button', {
        name: 'Choose progression',
      }),
    );
    expect(screen.getByRole('dialog', { name: 'Choose progression' })).toBeVisible();
    expect(toolbarButton.getAttribute('aria-expanded')).toBe('true');
  });

  describe('the drawer', () => {
    it('lists the built-ins by group, each with its numerals, and no user group yet', async () => {
      await startApp();
      expect(groupNames()).toEqual(['Pop', 'Jazz', 'Blues', 'Rock and modal', 'Classical']);
      expect(optionNames()).toHaveLength(19);
      expect(optionNames()[0]).toBe('I–V–vi–IV · I V vi IV');
    });

    it('searches by name, numerals and chords', async () => {
      await startApp();
      const search = picker().getByRole('searchbox', { name: 'Search progressions' });
      await fireEvent.input(search, { target: { value: 'blues' } });
      expect(groupNames()).toEqual(['Blues']);
      // Numerals, written with a flat as the page writes them.
      await fireEvent.input(search, { target: { value: 'bVII' } });
      expect(optionNames().length).toBeGreaterThan(0);
      expect(optionNames().every((o) => /♭VII/.test(o))).toBe(true);
      // Chord symbols, in the key each is listed in.
      await fireEvent.input(search, { target: { value: 'Cmaj7' } });
      expect(optionNames().length).toBeGreaterThan(0);
      await fireEvent.input(search, { target: { value: 'zzz' } });
      expect(picker().getByRole('status').textContent).toBe('No progression matches “zzz”.');
      expect(picker().getByRole('button', { name: 'Random progression' })).toBeDisabled();
    });

    it('filters the built-ins by tag chips', async () => {
      await startApp();
      const chips = picker().getByRole('group', { name: 'Filter progressions by tag' });
      await fireEvent.click(within(chips).getByRole('button', { name: 'bluesy' }));
      expect(groupNames()).toEqual(['Blues']);
      expect(
        within(chips).getByRole('button', { name: 'bluesy' }).getAttribute('aria-pressed'),
      ).toBe('true');
      await fireEvent.click(within(chips).getByRole('button', { name: 'Clear tags' }));
      expect(groupNames()).toHaveLength(5);
    });

    it('chooses a progression at random from what the list shows', async () => {
      await startApp();
      await fireEvent.input(picker().getByRole('searchbox'), { target: { value: 'blues' } });
      await fireEvent.click(picker().getByRole('button', { name: 'Random progression' }));
      expect(progressionsPage().getByRole('textbox', { name: 'Progression name' })).toHaveValue(
        '12-bar blues',
      );
    });
  });

  describe('the heading card', () => {
    it('shows the chosen progression: name, length, key, tags and chords spelled by the key', async () => {
      await startApp();
      await chooseOption('I–V–vi–IV · I V vi IV');
      expect(progressionsPage().getByRole('textbox', { name: 'Progression name' })).toHaveValue(
        'I–V–vi–IV',
      );
      expect(card().textContent).toContain('4 bars in 4/4');
      expect(field('Key').value).toBe('C major');
      expect(field('Mode').value).toBe('major');
      expect(field('Time signature').value).toBe('4/4');
      expect(symbols()).toEqual(['C', 'G', 'Am', 'F']);
      expect(
        within(card())
          .getAllByRole('listitem')
          .map((li) => li.textContent?.replace(/\s+/g, ' ').trim()),
      ).toEqual(expect.arrayContaining(['happy', 'bright']));
      expect(card().textContent).toContain('Sharps/Flats setting does not apply');
      // Choosing from the list is kept for the next start.
      await restart();
      expect(progressionsPage().getByRole('textbox', { name: 'Progression name' })).toHaveValue(
        'I–V–vi–IV',
      );
    });

    it('transposes by a semitone with the numerals staying, naming the key with fewer accidentals', async () => {
      await startApp();
      await chooseOption('I–V–vi–IV · I V vi IV');
      await fireEvent.click(
        within(card()).getByRole('button', { name: 'Transpose up a semitone' }),
      );
      expect(field('Key').value).toBe('D♭ major');
      expect(symbols()).toEqual(['D♭', 'A♭', 'B♭m', 'G♭']);
      await fireEvent.click(
        within(card()).getByRole('button', { name: 'Transpose down a semitone' }),
      );
      await fireEvent.click(
        within(card()).getByRole('button', { name: 'Transpose down a semitone' }),
      );
      expect(field('Key').value).toBe('B major');
      expect(symbols()).toEqual(['B', 'F♯', 'G♯m', 'E']);
    });

    it('changes the key from its list of the 15 names, and the mode to the parallel key', async () => {
      await startApp();
      await chooseOption('I–V–vi–IV · I V vi IV');
      const keys = [...field('Key').options].map((o) => o.value);
      expect(keys).toHaveLength(15);
      expect(keys).toContain('F♯ major');
      expect(keys).toContain('G♭ major');
      await fireEvent.change(field('Key'), { target: { value: 'G♭ major' } });
      expect(field('Key').value).toBe('G♭ major');
      expect(symbols()).toEqual(['G♭', 'D♭', 'E♭m', 'C♭']);
      await fireEvent.change(field('Key'), { target: { value: 'C major' } });
      await fireEvent.change(field('Mode'), { target: { value: 'minor' } });
      expect(field('Key').value).toBe('C minor');
      expect(symbols()).toEqual(['Cm', 'Gm', 'A♭', 'Fm']);
      expect([...field('Mode').options].map((o) => o.textContent)).toContain('Dorian');
    });

    it('changes the name and the time signature, and says there are unsaved changes', async () => {
      await startApp();
      await chooseOption('I–V–vi–IV · I V vi IV');
      expect(card().textContent).not.toContain('unsaved');
      await fireEvent.change(field('Time signature'), { target: { value: '3/4' } });
      expect(card().textContent).toContain('unsaved changes');
      expect(card().textContent).toContain('in 3/4');
    });

    it('lists a time signature outside the usual three, and can come back to it', async () => {
      await startApp();
      const storage = new BrowserStorage(window.localStorage);
      await storage.write(
        USER_PROGRESSIONS_DOCUMENT,
        'version = 1\n[[progression]]\nid = "five"\nname = "Five"\ntime = "5/4"\n[[progression.chord]]\nroot = "1"\nchord = "major"\nbeats = 5\n',
      );
      await restart();
      await chooseOption(/^Five/);
      expect(field('Time signature').value).toBe('5/4');
      expect([...field('Time signature').options].map((o) => o.value)).toEqual([
        '4/4',
        '3/4',
        '6/8',
        '5/4',
      ]);
      expect(card().textContent).toContain('in 5/4');
      await fireEvent.change(field('Time signature'), { target: { value: '3/4' } });
      expect(card().textContent).toContain('in 3/4');
      await fireEvent.change(field('Time signature'), { target: { value: '5/4' } });
      flushSync();
      expect(field('Time signature').value).toBe('5/4');
      expect(card().textContent).toContain('in 5/4');
      expect(card().textContent).not.toContain('unsaved');
    });

    it('clears the progression back to the empty state', async () => {
      await startApp();
      await chooseOption('I–V–vi–IV · I V vi IV');
      await fireEvent.click(within(card()).getByRole('button', { name: 'Clear progression' }));
      expect(screen.getByText('No progression chosen yet')).toBeVisible();
      await restart();
      expect(screen.getByText('No progression chosen yet')).toBeVisible();
    });

    it('is reachable from the keyboard: native controls with names, none with a positive tabindex', async () => {
      await startApp();
      await chooseOption('I–V–vi–IV · I V vi IV');
      const controls = card().querySelectorAll('input, select, button');
      expect(controls.length).toBeGreaterThan(6);
      for (const control of controls) {
        expect(control.getAttribute('tabindex')).toBeNull();
        expect(
          (control as HTMLElement).ariaLabel ||
            control.textContent?.trim() ||
            (control.id && document.querySelector(`label[for="${control.id}"]`)),
        ).toBeTruthy();
      }
    });
  });

  describe('your progressions', () => {
    it('saves a built-in as a copy under its name, listed first, and keeps it over a restart', async () => {
      const { storage } = await startApp();
      await chooseOption('I–V–vi–IV · I V vi IV');
      await fireEvent.change(field('Mode'), { target: { value: 'minor' } });
      await fireEvent.input(progressionsPage().getByRole('textbox', { name: 'Progression name' }), {
        target: { value: 'My minor loop' },
      });
      await fireEvent.click(
        within(card()).getByRole('button', { name: 'Save to my progressions' }),
      );
      await vi_waitFor(async () =>
        expect(await storage.read(USER_PROGRESSIONS_DOCUMENT)).toContain('my-minor-loop'),
      );
      expect(groupNames()[0]).toBe('Your progressions');
      expect(optionNames()[0]).toBe('My minor loop · i v VI iv');
      expect(card().textContent).not.toContain('unsaved');
      // It is one of theirs now: Save replaces it, and is not offered until something changes.
      expect(within(card()).getByRole('button', { name: 'Save' })).toBeDisabled();

      await restart();
      expect(progressionsPage().getByRole('textbox', { name: 'Progression name' })).toHaveValue(
        'My minor loop',
      );
      expect(field('Key').value).toBe('C minor');
      expect(optionNames()[0]).toBe('My minor loop · i v VI iv');
    });

    it('starts a new progression, saved under a unique id', async () => {
      const { storage } = await startApp();
      for (let n = 0; n < 2; n += 1) {
        await fireEvent.click(picker().getByRole('button', { name: 'New progression' }));
        expect(progressionsPage().getByRole('textbox', { name: 'Progression name' })).toHaveValue(
          'New progression',
        );
        expect(card().textContent).toContain('No chords yet');
        await fireEvent.click(
          within(card()).getByRole('button', { name: 'Save to my progressions' }),
        );
        await vi_waitFor(() => {
          expect(optionNames()).toHaveLength(19 + n + 1);
        });
      }
      const text = (await storage.read(USER_PROGRESSIONS_DOCUMENT)) ?? '';
      expect(text).toContain('id = "new-progression"');
      expect(text).toContain('id = "new-progression-2"');
    });

    it('asks before changes not saved are lost, and keeps them on Keep', async () => {
      await startApp();
      await chooseOption('I–V–vi–IV · I V vi IV');
      await fireEvent.change(field('Time signature'), { target: { value: '6/8' } });
      await chooseOption('vi–IV–I–V · vi IV I V');
      const ask = picker().getByRole('group', { name: 'Discard the changes?' });
      expect(ask.textContent).toContain('I–V–vi–IV');
      await fireEvent.click(within(ask).getByRole('button', { name: 'Keep' }));
      expect(field('Time signature').value).toBe('6/8');
      expect(progressionsPage().getByRole('textbox', { name: 'Progression name' })).toHaveValue(
        'I–V–vi–IV',
      );

      await chooseOption('vi–IV–I–V · vi IV I V');
      await fireEvent.click(
        within(picker().getByRole('group', { name: 'Discard the changes?' })).getByRole('button', {
          name: 'Discard',
        }),
      );
      expect(progressionsPage().getByRole('textbox', { name: 'Progression name' })).toHaveValue(
        'vi–IV–I–V',
      );
      expect(field('Time signature').value).toBe('4/4');
    });

    it('deletes one of the user’s progressions after asking', async () => {
      const { storage } = await startApp();
      await fireEvent.click(picker().getByRole('button', { name: 'New progression' }));
      await fireEvent.click(
        within(card()).getByRole('button', { name: 'Save to my progressions' }),
      );
      await vi_waitFor(() => expect(groupNames()[0]).toBe('Your progressions'));
      await fireEvent.click(picker().getByRole('button', { name: 'Delete progression' }));
      await fireEvent.click(
        within(picker().getByRole('group', { name: 'Delete New progression?' })).getByRole(
          'button',
          { name: 'Delete' },
        ),
      );
      await vi_waitFor(() => expect(groupNames()[0]).toBe('Pop'));
      expect(screen.getByText('No progression chosen yet')).toBeVisible();
      expect(await storage.read(USER_PROGRESSIONS_DOCUMENT)).not.toContain('new-progression');
    });

    it('exports the user’s progressions and imports a file into them under new ids', async () => {
      const files = new FakeFiles();
      await startApp({ files });
      expect(picker().getByRole('button', { name: 'Export progressions' })).toBeDisabled();
      await fireEvent.click(picker().getByRole('button', { name: 'New progression' }));
      await fireEvent.click(
        within(card()).getByRole('button', { name: 'Save to my progressions' }),
      );
      await vi_waitFor(() =>
        expect(picker().getByRole('button', { name: 'Export progressions' })).toBeEnabled(),
      );

      await fireEvent.click(picker().getByRole('button', { name: 'Export progressions' }));
      await vi_waitFor(() => expect(files.saved).toHaveLength(1));
      expect(files.saved[0]).toMatchObject({ suggestedName: 'progressions.toml', format: 'toml' });
      const exported = String(files.saved[0].content);
      expect(exported).toContain('id = "new-progression"');
      expect(picker().getByRole('status').textContent).toBe('Exported progressions.toml.');

      files.picked = { fileName: 'progressions.toml', content: exported };
      await fireEvent.click(picker().getByRole('button', { name: 'Import progressions' }));
      await vi_waitFor(() =>
        expect(optionNames().filter((o) => o.startsWith('New progression'))).toHaveLength(2),
      );
      expect(picker().getByRole('status').textContent).toBe(
        'Imported 1 progression from progressions.toml.',
      );

      files.picked = { fileName: 'bad.toml', content: 'version = 9\n' };
      await fireEvent.click(picker().getByRole('button', { name: 'Import progressions' }));
      await vi_waitFor(() =>
        expect(picker().getByRole('alert').textContent).toMatch(
          /bad\.toml could not be used: .*version 9/,
        ),
      );
    });
  });
});

/** Waits for what an async click handler does (a save through the storage). */
async function vi_waitFor(check: () => unknown) {
  const { waitFor } = await import('@testing-library/svelte');
  await waitFor(() => {
    flushSync();
    return check();
  });
}
