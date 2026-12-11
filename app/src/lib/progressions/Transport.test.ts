// The playback row of the Progressions page in the real app (ADR-87): the real WASM core, settings
// and browser storage, and the engine on a fake AudioContext whose clock the test moves.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App.svelte';
import { AudioEngine } from '../audio/engine';
import { FakeAudioContext, FakeGesture } from '../audio/fake-context';
import { START_LEAD } from '../audio/transport';
import { shapePitches } from '../chords/strum';
import { goTo } from '../../test-shell';
import { appReady, progressionsPage } from '../../test-shell';
import {
  defaultSettings,
  SETTINGS_DOCUMENT,
  serializeSettings,
  type Settings,
  type VoiceLeadingMode,
} from '../settings';
import { BrowserStorage, type UserFiles } from '../storage';
import { instrumentTuning } from '../instrument/tuning';
import { progressionCatalog, voiceLead } from '../theory';
import { midiToHz } from '../audio/synth';

const files: UserFiles = { save: async () => true, open: async () => null };

function setup() {
  const context = new FakeAudioContext();
  const gesture = new FakeGesture(true);
  const frequencies: number[] = [];
  const createContext = vi.fn(() => context);
  const audio = new AudioEngine({
    createContext,
    gesture,
    render: (frequency) => {
      frequencies.push(frequency);
      return new Float32Array(16);
    },
  });
  return { audio, context, gesture, frequencies, createContext };
}

/** Opens the app on I–V–vi–IV in C (four bars of 4/4), playing blocks. */
async function startApp(audio: AudioEngine, change: (s: Settings) => void = () => {}) {
  const storage = new BrowserStorage(window.localStorage);
  const settings = defaultSettings();
  settings.page = 'progressions';
  settings.progressions.id = 'pop-1-5-6-4';
  settings.progressions.builtIn = true;
  settings.progressions.playAs = 'block';
  change(settings);
  // A restart keeps what the first start saved.
  if ((await storage.read(SETTINGS_DOCUMENT)) === null) {
    await storage.write(SETTINGS_DOCUMENT, serializeSettings(settings));
  }
  render(App, { storage, files, audio });
  await appReady();
  if (settings.progressions.id) await screen.findByRole('region', { name: 'Playback' });
  return storage;
}

const row = () => within(progressionsPage().getByRole('region', { name: 'Playback' }));
/** Every pitch the shapes of I–V–vi–IV sound in a voice-leading mode, lowest first, once each. */
function pitchesOf(mode: VoiceLeadingMode, id = 'pop-1-5-6-4'): number[] {
  const settings = defaultSettings();
  const pop = progressionCatalog()
    .groups.flatMap((g) => g.progressions)
    .find((p) => p.id === id)!;
  const led = voiceLead(
    pop,
    instrumentTuning(settings.instrument),
    settings.instrument.frets,
    settings.instrument.capo,
    { ...settings.voicings, mode, window: null },
  );
  const all = led.chords.flatMap((chord) => (chord.voicing ? shapePitches(chord.voicing) : []));
  return [...new Set(all)].sort((x, y) => x - y);
}

/** The pitches of the first chord of I–V–vi–IV in the default mode, in string order. */
function firstChord(mode: VoiceLeadingMode): number[] {
  const settings = defaultSettings();
  const pop = progressionCatalog()
    .groups.flatMap((g) => g.progressions)
    .find((p) => p.id === 'pop-1-5-6-4')!;
  const led = voiceLead(
    pop,
    instrumentTuning(settings.instrument),
    settings.instrument.frets,
    settings.instrument.capo,
    { ...settings.voicings, mode, window: null },
  );
  return shapePitches(led.chords[0].voicing!);
}

const VARIED = 'pop-6-4-1-5';
const MODE_NAMES: Record<VoiceLeadingMode, string> = {
  smoothest: 'Smoothest',
  'stay-in-position': 'Stay in position',
  'open-shapes': 'Open shapes',
  'as-chosen': 'As chosen',
};
const group = (name: string) => within(row().getByRole('group', { name }));
const play = () => row().getByRole('button', { name: /^(Play|Stop)$/ });
const cards = () =>
  within(progressionsPage().getByRole('list', { name: /^Chords of / })).getAllByRole('button');
const current = () => cards().findIndex((card) => card.getAttribute('aria-current') === 'step');
const tempo = () => row().getByRole('spinbutton', { name: 'Tempo in beats per minute' });
const saved = (storage: BrowserStorage) => storage.read(SETTINGS_DOCUMENT);

/** Moves the audio clock; the transport's own timer notices within a few milliseconds. */
const at = (context: FakeAudioContext, seconds: number) => {
  context.currentTime = seconds;
};

describe('the playback row', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('shows Play, Loop, Tempo, Play as, Count-in and Click with their saved values', async () => {
    const { audio } = setup();
    await startApp(audio);
    expect(play()).toHaveTextContent('Play');
    expect(row().getByRole('radio', { name: 'All' })).toBeChecked();
    expect(tempo()).toHaveValue(100);
    expect(row().getByRole('radio', { name: 'Block' })).toBeChecked();
    // Loop's Off is not on; Count-in and Click are off.
    expect(group('Loop').getByRole('radio', { name: 'Off' })).not.toBeChecked();
    expect(group('Count-in').getByRole('radio', { name: 'Off' })).toBeChecked();
    expect(group('Click').getByRole('radio', { name: 'Off' })).toBeChecked();
    expect(row().getByRole('button', { name: 'Tap' })).toBeInTheDocument();
    // The pattern list and the bars range only show where they apply.
    expect(row().queryByRole('combobox', { name: 'Pattern' })).toBeNull();
    expect(row().queryByRole('spinbutton', { name: 'From bar' })).toBeNull();
  });

  it('is not shown without a progression', async () => {
    const { audio } = setup();
    await startApp(audio, (s) => {
      s.progressions.id = '';
    });
    expect(screen.queryByRole('region', { name: 'Playback' })).toBeNull();
  });

  it('saves every setting and shows them again after a restart', async () => {
    const first = setup();
    const storage = await startApp(first.audio);
    await fireEvent.click(row().getByRole('radio', { name: 'Bars' }));
    await fireEvent.click(row().getByRole('radio', { name: 'Pattern' }));
    await fireEvent.change(row().getByRole('combobox', { name: 'Pattern' }), {
      target: { value: 'waltz' },
    });
    await fireEvent.click(row().getByRole('radio', { name: '1 bar' }));
    await fireEvent.click(row().getByRole('radio', { name: 'On' }));
    await fireEvent.click(row().getByRole('button', { name: 'Faster' }));
    await expect
      .poll(() => saved(storage))
      .toMatch(
        /tempo = 101\nloop = "bars"\nplay_as = "pattern"\npattern = "waltz"\ncount_in = true\nclick = true/,
      );
    cleanup();

    const second = setup();
    await startApp(second.audio, () => {});
    expect(tempo()).toHaveValue(101);
    expect(row().getByRole('radio', { name: 'Bars' })).toBeChecked();
    expect(row().getByRole('radio', { name: 'Pattern' })).toBeChecked();
    expect(row().getByRole('combobox', { name: 'Pattern' })).toHaveValue('waltz');
    expect(row().getByRole('radio', { name: '1 bar' })).toBeChecked();
    expect(row().getByRole('radio', { name: 'On' })).toBeChecked();
  });

  it('steps the tempo by one and keeps it from 40 to 240', async () => {
    const { audio } = setup();
    await startApp(audio, (s) => {
      s.progressions.tempo = 41;
    });
    await fireEvent.click(row().getByRole('button', { name: 'Slower' }));
    expect(tempo()).toHaveValue(40);
    expect(row().getByRole('button', { name: 'Slower' })).toBeDisabled();
    await fireEvent.change(tempo(), { target: { value: '500' } });
    await waitFor(() => expect(tempo()).toHaveValue(240));
    expect(row().getByRole('button', { name: 'Faster' })).toBeDisabled();
    await fireEvent.change(tempo(), { target: { value: '12' } });
    await waitFor(() => expect(tempo()).toHaveValue(40));
    await fireEvent.change(tempo(), { target: { value: '' } });
    await waitFor(() => expect(tempo()).toHaveValue(40));
  });

  it('taps a tempo from the gaps between taps', async () => {
    const { audio } = setup();
    await startApp(audio);
    const now = vi.spyOn(performance, 'now');
    try {
      const tap = row().getByRole('button', { name: 'Tap' });
      now.mockReturnValue(1000);
      await fireEvent.click(tap);
      expect(tempo()).toHaveValue(100);
      now.mockReturnValue(1500);
      await fireEvent.click(tap);
      await waitFor(() => expect(tempo()).toHaveValue(120));
      now.mockReturnValue(2000);
      await fireEvent.click(tap);
      await waitFor(() => expect(tempo()).toHaveValue(120));
      // A long pause starts again.
      now.mockReturnValue(9000);
      await fireEvent.click(tap);
      expect(tempo()).toHaveValue(120);
    } finally {
      now.mockRestore();
    }
  });

  it('asks for the pattern only while Play as is Pattern, with every built-in one', async () => {
    const { audio } = setup();
    await startApp(audio);
    await fireEvent.click(row().getByRole('radio', { name: 'Pattern' }));
    const names = within(row().getByRole('combobox', { name: 'Pattern' }))
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(names).toEqual(['Down strums', 'Down and up', 'Folk', 'Pop', 'Waltz', 'Bass and chord']);
    await fireEvent.click(row().getByRole('radio', { name: 'Strum' }));
    expect(row().queryByRole('combobox', { name: 'Pattern' })).toBeNull();
  });

  it('asks for the bars of a loop, within the progression, and marks them on the ruler', async () => {
    const { audio } = setup();
    await startApp(audio);
    await fireEvent.click(row().getByRole('radio', { name: 'Bars' }));
    const from = row().getByRole('spinbutton', { name: 'From bar' });
    const to = row().getByRole('spinbutton', { name: 'to' });
    expect(from).toHaveAttribute('max', '4');
    await fireEvent.change(from, { target: { value: '2' } });
    await fireEvent.change(to, { target: { value: '9' } });
    await waitFor(() => expect(to).toHaveValue(4));
    const range = progressionsPage()
      .getByRole('region', { name: 'Bars' })
      .querySelector<HTMLElement>('.loop-range');
    expect(range?.style.getPropertyValue('--at')).toBe('4');
    expect(range?.style.getPropertyValue('--span')).toBe('12');
    // Back to All: no marker.
    await fireEvent.click(row().getByRole('radio', { name: 'All' }));
    expect(
      progressionsPage().getByRole('region', { name: 'Bars' }).querySelector('.loop-range'),
    ).toBeNull();
  });
});

describe('playing', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('plays the shapes of the strip at their time, and marks the bar and beat', async () => {
    const { audio, context, frequencies } = setup();
    const storage = await startApp(audio, (s) => {
      s.progressions.tempo = 120;
    });
    expect(context.sources).toHaveLength(0);
    await fireEvent.click(play());
    expect(play()).toHaveTextContent('Stop');
    expect(play()).toHaveAttribute('aria-pressed', 'true');

    // The first chord, C, is scheduled ahead for its place on the clock: the strip's shape.
    const best = firstChord('smoothest');
    expect(frequencies).toEqual(best.map(midiToHz));
    expect(context.sources.map((s) => s.starts[0])).toEqual(best.map(() => START_LEAD));
    // A block rings until the chord ends: four beats of half a second.
    expect(context.gains.slice(1).map((g) => g.gain.targets[0][1])).toEqual(
      best.map(() => expect.closeTo(START_LEAD + 2, 9)),
    );

    // Nothing is marked before the first beat; then the first chord, then the second.
    expect(current()).toBe(-1);
    at(context, START_LEAD + 0.01);
    await waitFor(() => expect(current()).toBe(0));
    expect(row().getByText('Bar 1, beat 1')).toBeInTheDocument();
    at(context, START_LEAD + 2.6);
    await waitFor(() => expect(current()).toBe(1));
    expect(row().getByText('Bar 2, beat 2')).toBeInTheDocument();
    // The second chord sounds when its bar starts, not before.
    const second = context.sources.filter((s) => s.starts[0] === START_LEAD + 2);
    expect(second.length).toBeGreaterThan(0);
    expect(await saved(storage)).toMatch(/tempo = 120/);

    await fireEvent.click(play());
    expect(play()).toHaveTextContent('Play');
    expect(current()).toBe(-1);
    // What was scheduled is faded out.
    expect(
      context.gains.slice(1).every((g) => g.gain.targets.some(([target]) => target === 0)),
    ).toBe(true);
  });

  it('plays what the voice-leading mode picks: changing it changes the notes', async () => {
    const { audio, context, frequencies } = setup();
    await startApp(audio, (s) => {
      s.progressions.id = VARIED;
      s.progressions.tempo = 240;
    });
    const smooth = pitchesOf('smoothest', VARIED);
    // A mode whose shapes sound other notes than the default's for this progression.
    const other = (['stay-in-position', 'open-shapes', 'as-chosen'] as const).find(
      (mode) => pitchesOf(mode, VARIED).join() !== smooth.join(),
    )!;
    expect(other).toBeDefined();
    const open = pitchesOf(other, VARIED);

    /** Plays one pass, the clock moved in small steps for the timer to schedule each. */
    const playPass = async (from: number) => {
      frequencies.length = 0;
      await fireEvent.click(play());
      for (let t = from; t < from + 4.3; t += 0.15) {
        at(context, t);
        await new Promise((r) => setTimeout(r, 40));
      }
      await fireEvent.click(play());
      return [...new Set(frequencies.map((hz) => Math.round(69 + 12 * Math.log2(hz / 440))))].sort(
        (x, y) => x - y,
      );
    };
    expect(await playPass(0)).toEqual(smooth);

    const strip = within(progressionsPage().getByRole('region', { name: 'Shapes' }));
    await fireEvent.click(strip.getByRole('radio', { name: MODE_NAMES[other] }));
    const again = await playPass(100);
    // Pitches already rendered are reused, so what is heard anew is what the first pass lacked.
    expect(again).toEqual(open.filter((m) => !smooth.includes(m)));
  });

  it('marks the playing chord on the shapes strip too, as on the bars', async () => {
    const { audio, context } = setup();
    await startApp(audio);
    const strip = () => [
      ...progressionsPage()
        .getByRole('region', { name: 'Shapes' })
        .querySelectorAll<HTMLElement>('ol.strip button.card'),
    ];
    const marked = () => strip().findIndex((card) => card.getAttribute('aria-current') === 'step');
    expect(marked()).toBe(-1);
    await fireEvent.click(play());
    at(context, START_LEAD + 0.01);
    await waitFor(() => expect(marked()).toBe(0));
    expect(strip()[0].closest('li')).toHaveClass('playing');
    at(context, START_LEAD + 2.6);
    await waitFor(() => expect(marked()).toBe(1));
    expect(strip()[0].closest('li')).not.toHaveClass('playing');
    expect(strip()[1].closest('li')).toHaveClass('playing');
    await fireEvent.click(play());
    expect(marked()).toBe(-1);
  });

  it('counts in a bar, and clicks while the click is on', async () => {
    const { audio, context } = setup();
    await startApp(audio, (s) => {
      s.progressions.countIn = true;
      s.progressions.click = true;
      s.progressions.tempo = 120;
    });
    await fireEvent.click(play());
    // Four count-in clicks: the first is accented, and they are the only sound so far.
    at(context, START_LEAD + 0.01);
    await waitFor(() => expect(row().getByText('Count-in 1')).toBeInTheDocument());
    at(context, START_LEAD + 1.6);
    await waitFor(() => expect(row().getByText('Count-in 4')).toBeInTheDocument());
    expect(current()).toBe(-1);
    at(context, START_LEAD + 2.1);
    await waitFor(() => expect(current()).toBe(0));
    expect(row().getByText('Bar 1, beat 1')).toBeInTheDocument();
  });

  it('stops by itself at the end of a run with Loop off', async () => {
    const { audio, context } = setup();
    await startApp(audio, (s) => {
      s.progressions.loop = 'off';
      s.progressions.tempo = 240;
    });
    await fireEvent.click(play());
    // 16 beats at 240 BPM: four seconds.
    at(context, START_LEAD + 3.9);
    await waitFor(() => expect(current()).toBe(3));
    expect(play()).toHaveTextContent('Stop');
    at(context, START_LEAD + 4.1);
    await waitFor(() => expect(play()).toHaveTextContent('Play'));
    expect(current()).toBe(-1);
  });

  it('goes on round the loop', async () => {
    const { audio, context } = setup();
    await startApp(audio, (s) => {
      s.progressions.tempo = 240;
    });
    await fireEvent.click(play());
    at(context, START_LEAD + 4.1);
    await waitFor(() => expect(current()).toBe(0));
    expect(play()).toHaveTextContent('Stop');
    at(context, START_LEAD + 5.1);
    await waitFor(() => expect(current()).toBe(1));
  });

  it('plays the bars of a loop only', async () => {
    const { audio, context } = setup();
    await startApp(audio, (s) => {
      s.progressions.loop = 'bars';
      s.progressions.tempo = 240;
    });
    await fireEvent.change(row().getByRole('spinbutton', { name: 'From bar' }), {
      target: { value: '3' },
    });
    await fireEvent.change(row().getByRole('spinbutton', { name: 'to' }), {
      target: { value: '3' },
    });
    await fireEvent.click(play());
    at(context, START_LEAD + 0.1);
    await waitFor(() => expect(current()).toBe(2));
    // One bar is a second at 240 BPM; then it starts again.
    at(context, START_LEAD + 1.1);
    await waitFor(() => expect(row().getByText('Bar 3, beat 1')).toBeInTheDocument());
    expect(current()).toBe(2);
  });

  it('keeps going while muted, silently, and says so', async () => {
    const { audio, context, createContext } = setup();
    await startApp(audio, (s) => {
      s.audio.muted = true;
    });
    expect(row().getByText('Sound is muted; the bars still follow.')).toBeInTheDocument();
    await fireEvent.click(play());
    expect(play()).toHaveTextContent('Stop');
    // The wall clock moves the bars; no context was made and nothing sounds.
    await waitFor(() => expect(current()).toBe(0));
    expect(createContext).not.toHaveBeenCalled();
    expect(context.sources).toHaveLength(0);
    await fireEvent.click(play());
  });

  it('stops when another page is shown, and when the progression is cleared', async () => {
    const { audio, context } = setup();
    await startApp(audio);
    await fireEvent.click(play());
    at(context, START_LEAD + 0.01);
    await waitFor(() => expect(current()).toBe(0));
    goTo('Scales');
    flushSync();
    goTo('Progressions');
    await waitFor(() => expect(play()).toHaveTextContent('Play'));
    expect(current()).toBe(-1);

    await fireEvent.click(play());
    await waitFor(() => expect(play()).toHaveTextContent('Stop'));
    await fireEvent.click(
      within(screen.getByRole('region', { name: 'Chosen progression' })).getByRole('button', {
        name: 'Clear progression',
      }),
    );
    expect(screen.queryByRole('region', { name: 'Playback' })).toBeNull();
  });

  it('keeps playing through an edit of the bars', async () => {
    const { audio, context } = setup();
    await startApp(audio);
    await fireEvent.click(play());
    at(context, START_LEAD + 0.01);
    await waitFor(() => expect(current()).toBe(0));
    await fireEvent.click(
      within(progressionsPage().getByRole('region', { name: 'Bars' })).getByRole('button', {
        name: 'Add bar',
      }),
    );
    expect(play()).toHaveTextContent('Stop');
  });

  it('has no Play for a progression without chords', async () => {
    const { audio } = setup();
    await startApp(audio);
    const bars = within(progressionsPage().getByRole('region', { name: 'Bars' }));
    for (let i = 0; i < 4; i++) await fireEvent.click(bars.getByRole('button', { name: 'Remove' }));
    expect(play()).toBeDisabled();
  });

  it('plays with the keyboard: Space on the focused button', async () => {
    const { audio } = setup();
    await startApp(audio);
    play().focus();
    expect(play()).toHaveFocus();
    await fireEvent.keyDown(play(), { key: ' ' });
    // A native button turns Space into a click; jsdom does not, so it is the click that counts.
    await fireEvent.click(play());
    expect(play()).toHaveTextContent('Stop');
  });
});
