import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SettingsStore,
  type SettingsChange,
  type VoiceLeadingMode,
} from '../settings';
import { BrowserStorage } from '../storage';
import {
  getTuning,
  parseProgressions,
  voiceLead,
  writeProgressions,
  type ProgressionData,
} from '../theory';
import { UserCatalogs } from '../user-catalogs.svelte';
import { progressionId, ProgressionState, type ChordShape } from './state.svelte';

describe('progressionId', () => {
  it('makes lowercase kebab-case from a name', () => {
    expect(progressionId('My minor loop', [])).toBe('my-minor-loop');
    expect(progressionId('  ii–V–I (jazz)!  ', [])).toBe('ii-v-i-jazz');
    expect(progressionId('Café Bébé', [])).toBe('cafe-bebe');
  });

  it('numbers it when taken, and has a fallback for a name with no letter or digit', () => {
    expect(progressionId('Loop', ['loop'])).toBe('loop-2');
    expect(progressionId('Loop', ['loop', 'loop-2'])).toBe('loop-3');
    expect(progressionId('♭♯', [])).toBe('progression');
    expect(progressionId('', ['progression'])).toBe('progression-2');
  });

  it('is an id the core writes and reads back, however long the name', () => {
    for (const name of ['x'.repeat(200), 'A-', '9 lives', 'Ünïcödé 😀 name']) {
      const id = progressionId(name, []);
      const text = writeProgressions([{ id, name, key: 'C major', time: '4/4', chords: [] }]);
      const report = parseProgressions(text);
      expect(report.warnings).toEqual([]);
      expect(report.progressions.map((p) => p.id)).toEqual([id]);
    }
  });
});

describe('the shapes (ADR-86)', () => {
  const pop: ProgressionData = {
    id: 'pop',
    name: 'Pop',
    key: 'G major',
    time: '4/4',
    chords: [
      { root: '1', chord: 'major', beats: 4 },
      { root: '5', chord: 'major', beats: 4 },
      { root: '6', chord: 'minor', beats: 4 },
      { root: '4', chord: 'major', beats: 4 },
    ],
  };

  async function started(change?: SettingsChange) {
    const storage = new BrowserStorage(window.localStorage);
    const settings = new SettingsStore(storage);
    await settings.load();
    if (change) await settings.update(change);
    const prog = new ProgressionState(settings, new UserCatalogs(storage));
    prog.draft = structuredClone(pop);
    return { settings, prog };
  }

  /** What the core chooses for `pop` on the default neck, as the strip asks for it. */
  const expected = (mode: VoiceLeadingMode, shape?: ChordShape): (ChordShape | null)[] => {
    const tuning = getTuning('guitar-6-standard')!;
    const progression = structuredClone(pop);
    if (shape) progression.chords[3].shape = shape;
    const led = voiceLead(progression, tuning, 24, 0, { ...DEFAULT_SETTINGS.voicings, mode });
    return led.chords.map((chord) => chord.voicing?.strings.map((s) => s?.fret ?? null) ?? null);
  };

  beforeEach(() => window.localStorage.clear());

  it('gives the shape of every chord from one accessor, empty with no chords', async () => {
    const { prog } = await started();
    expect(prog.shapes).toEqual(expected('smoothest'));
    expect(prog.shapes).toHaveLength(4);
    expect(prog.shapes.every((shape) => shape !== null && shape.length === 6)).toBe(true);
    prog.draft = { ...structuredClone(pop), chords: [] };
    expect(prog.shapes).toEqual([]);
    expect(prog.shapesProblem).toBeNull();
  });

  it('follows the voice-leading mode in the settings, which anything may change', async () => {
    const { prog, settings } = await started();
    const smoothest = prog.shapes;
    await settings.update({ progressions: { voiceLeading: 'open-shapes' } });
    expect(prog.shapes).toEqual(expected('open-shapes'));
    await settings.update({ progressions: { voiceLeading: 'smoothest' } });
    expect(prog.shapes).toEqual(smoothest);
  });

  it('reads the mode from the settings it starts with', async () => {
    const { prog } = await started({ progressions: { voiceLeading: 'open-shapes' } });
    expect(prog.shapes).toEqual(expected('open-shapes'));
  });

  it('locks a shape on the chord, chooses the others around it and unlocks it', async () => {
    const { prog } = await started();
    const free = prog.shapes;
    const high: ChordShape = [null, null, 10, 12, 13, 12];
    expect(prog.lockShape(3, high)).toBe(true);
    expect(prog.draft?.chords[3].shape).toEqual(high);
    expect(prog.shapes[3]).toEqual(high);
    expect(prog.shapes).toEqual(expected('smoothest', high));
    expect(prog.led?.chords.map((chord) => chord.locked)).toEqual([false, false, false, true]);
    // Locking what is locked changes nothing.
    expect(prog.lockShape(3, high)).toBe(false);
    expect(prog.unlockShape(3)).toBe(true);
    expect(prog.draft?.chords[3]).not.toHaveProperty('shape');
    expect(prog.shapes).toEqual(free);
    expect(prog.unlockShape(3)).toBe(false);
    expect(prog.lockShape(9, high)).toBe(false);
  });

  it('undoes and redoes a lock', async () => {
    const { prog } = await started();
    prog.lockShape(0, [3, 2, 0, 0, 0, 3]);
    expect(prog.canUndo).toBe(true);
    expect(prog.undo()).toBe(true);
    expect(prog.draft?.chords[0]).not.toHaveProperty('shape');
    expect(prog.redo()).toBe(true);
    expect(prog.draft?.chords[0].shape).toEqual([3, 2, 0, 0, 0, 3]);
  });

  it('says why when the core refuses, and gives no shapes', async () => {
    const { prog } = await started();
    prog.draft = { ...structuredClone(pop), chords: [{ root: 'zz', chord: 'major', beats: 4 }] };
    expect(prog.shapes).toEqual([]);
    expect(prog.shapesProblem).toBeTruthy();
  });

  it('leaves a window that no longer fits the capo to the search', async () => {
    const { prog } = await started({
      instrument: { capo: 5 },
      progressions: { voiceLeading: 'stay-in-position', window: 3 },
    });
    expect(prog.shapesProblem).toBeNull();
    expect(prog.shapes).toHaveLength(4);
    expect(prog.led?.window).toBeGreaterThan(5);
  });
});
