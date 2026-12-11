import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BrowserStorage, StorageError, TauriStorage, type Storage } from './storage';
import { fakeCommands } from './storage/fake-commands';
import {
  getChord,
  getScale,
  getTuning,
  listChords,
  listScales,
  listTags,
  lookupChords,
  parseChordSymbol,
  scaleTags,
  setUserChords,
  setUserScales,
  setUserTagRules,
  setUserTunings,
  type ChordInput,
  type ProgressionData,
  type ScaleInput,
  type Tuning,
} from './theory';
import { importDocument, type UserFiles } from './storage/files';
import {
  USER_CHORDS_BACKUP_DOCUMENT,
  USER_CHORDS_DOCUMENT,
  USER_PROGRESSIONS_BACKUP_DOCUMENT,
  USER_PROGRESSIONS_DOCUMENT,
  USER_SCALES_BACKUP_DOCUMENT,
  USER_SCALES_DOCUMENT,
  USER_TAG_RULES_DOCUMENT,
  USER_TUNINGS_DOCUMENT,
  UserCatalogs,
} from './user-catalogs.svelte';

const blues: ScaleInput = { id: 'my-blues', name: 'My blues', intervals: ['1', '♭3', '4', '5'] };

/** Each Storage implementation, as a way to open it again on the same data (a restart). */
const implementations: [label: string, open: () => () => Storage][] = [
  [
    'browser',
    () => {
      window.localStorage.clear();
      return () => new BrowserStorage(window.localStorage);
    },
  ],
  [
    'Tauri',
    () => {
      const folder = new Map<string, string>();
      return () => new TauriStorage(fakeCommands(folder));
    },
  ],
];

describe.each(implementations)('UserCatalogs scales (%s storage)', (_label, fixture) => {
  let open: () => Storage;

  beforeEach(() => {
    open = fixture();
  });

  afterEach(() => {
    setUserScales('');
  });

  it('saves the user scales, loads them into the core and keeps them over a restart', async () => {
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    await catalogs.saveUserScales([blues]);
    expect(catalogs.revision).toBe(2);
    expect(catalogs.userScales).toEqual([expect.objectContaining({ id: 'my-blues' })]);
    expect(getScale('my-blues')).toMatchObject({ family: 'Custom', builtIn: false });
    expect(
      listScales()
        .at(-1)
        ?.scales.map((s) => s.name),
    ).toEqual(['My blues']);
    expect(await open().read(USER_SCALES_DOCUMENT)).toContain('id = "my-blues"');

    setUserScales('');
    const again = new UserCatalogs(open());
    await again.load();
    expect(again.userScales.map((s) => s.intervals)).toEqual([['1', '♭3', '4', '5']]);
    expect(getScale('my-blues')?.name).toBe('My blues');
  });

  it('changes nothing when the core refuses a scale', async () => {
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    await expect(catalogs.saveUserScales([{ ...blues, intervals: ['1'] }])).rejects.toThrow(
      /at least one note besides the root/,
    );
    await expect(catalogs.saveUserScales([{ ...blues, name: 'Blues' }])).rejects.toThrow(
      'there is already a scale called "Blues"',
    );
    expect(catalogs.revision).toBe(1);
    expect(catalogs.userScales).toEqual([]);
    expect(await open().read(USER_SCALES_DOCUMENT)).toBeNull();
  });

  it('keeps a file with broken items as scales-backup.toml before the first save', async () => {
    const broken = '[[scale]]\nid = "bad"\nname = "Bad"\nintervals = ["1", "5", "3"]\n';
    await open().write(USER_SCALES_DOCUMENT, broken);
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    expect(catalogs.problems).toEqual([expect.stringMatching(/^scales\.toml: scale 1/)]);

    await catalogs.saveUserScales([blues]);
    expect(await open().read(USER_SCALES_BACKUP_DOCUMENT)).toBe(broken);
    expect(catalogs.problems).toEqual([
      'scales.toml had scales that could not be loaded; the old file was kept as scales-backup.toml.',
    ]);
    // Only once: a later save leaves the backup alone.
    await catalogs.saveUserScales([]);
    expect(await open().read(USER_SCALES_BACKUP_DOCUMENT)).toBe(broken);
  });
});

const turnaround: ProgressionData = {
  id: 'turnaround',
  name: 'Turnaround',
  key: 'C major',
  time: '4/4',
  chords: [
    { root: '1', chord: 'maj7', beats: 4 },
    { root: '5/2', chord: 'dom7', beats: 4 },
  ],
};

describe.each(implementations)('UserCatalogs progressions (%s storage)', (_label, fixture) => {
  let open: () => Storage;

  beforeEach(() => {
    open = fixture();
  });

  it('lists the built-ins by group and no user progressions without a file', async () => {
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    expect(catalogs.progressionGroups.map((g) => g.name)).toEqual([
      'Pop',
      'Jazz',
      'Blues',
      'Rock and modal',
      'Classical',
    ]);
    expect(catalogs.userProgressions).toEqual([]);
    expect(catalogs.problems).toEqual([]);
  });

  it('saves the user progressions, rewrites progressions.toml and keeps them over a restart', async () => {
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    const revision = catalogs.revision;
    await catalogs.saveUserProgressions([turnaround]);
    expect(catalogs.userProgressions).toEqual([turnaround]);
    expect(catalogs.revision).toBe(revision + 1);
    expect(await open().read(USER_PROGRESSIONS_DOCUMENT)).toMatch(/^version = 1$/m);

    const restarted = new UserCatalogs(open());
    await restarted.load();
    expect(restarted.userProgressions).toEqual([turnaround]);
  });

  it('changes nothing when the core refuses a progression', async () => {
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    await expect(catalogs.saveUserProgressions([turnaround, turnaround])).rejects.toThrow(
      /turnaround/,
    );
    expect(catalogs.userProgressions).toEqual([]);
    expect(await open().read(USER_PROGRESSIONS_DOCUMENT)).toBeNull();
  });

  it('lists what was skipped and keeps the file as progressions-backup.toml before the first save', async () => {
    const broken = 'version = 1\n[[progression]]\nname = "No id"\n';
    await open().write(USER_PROGRESSIONS_DOCUMENT, broken);
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    expect(catalogs.problems).toEqual(['progressions.toml: progression 1: no id; skipped']);
    expect(catalogs.progressionGroups).toHaveLength(5);

    await catalogs.saveUserProgressions([turnaround]);
    expect(await open().read(USER_PROGRESSIONS_BACKUP_DOCUMENT)).toBe(broken);
    expect(catalogs.problems).toEqual([
      'progressions.toml had progressions that could not be loaded; the old file was kept as progressions-backup.toml.',
    ]);
    await catalogs.saveUserProgressions([]);
    expect(await open().read(USER_PROGRESSIONS_BACKUP_DOCUMENT)).toBe(broken);
  });

  it('leaves the built-ins when the file cannot be used, and backs it up on save', async () => {
    await open().write(USER_PROGRESSIONS_DOCUMENT, 'version = 9\n');
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    expect(catalogs.problems).toEqual([expect.stringMatching(/^progressions\.toml: .*version 9/)]);
    expect(catalogs.progressionGroups).toHaveLength(5);
    expect(catalogs.userProgressions).toEqual([]);
    await catalogs.saveUserProgressions([turnaround]);
    expect(await open().read(USER_PROGRESSIONS_BACKUP_DOCUMENT)).toBe('version = 9\n');
  });
});

const mystic: ChordInput = {
  id: 'mystic',
  name: 'Mystic',
  symbol: 'myst',
  jazzSymbol: 'Myst',
  intervals: ['1', '3', '♯4', '♭7', '9', '13'],
};

describe.each(implementations)('UserCatalogs chords (%s storage)', (_label, fixture) => {
  let open: () => Storage;

  beforeEach(() => {
    open = fixture();
  });

  afterEach(() => {
    setUserChords('');
  });

  it('saves the user chords and keeps them over a restart, found by reverse lookup', async () => {
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    await catalogs.saveUserChords([mystic]);
    expect(catalogs.revision).toBe(2);
    expect(catalogs.userChords).toEqual([expect.objectContaining({ id: 'mystic' })]);
    expect(getChord('mystic')).toMatchObject({ family: 'Custom', builtIn: false });
    expect(listChords().at(-1)).toMatchObject({ name: 'Custom', chords: [{ id: 'mystic' }] });
    expect(await open().read(USER_CHORDS_DOCUMENT)).toContain('id = "mystic"');

    // A restart: a fresh core catalog and new UserCatalogs over the same storage.
    setUserChords('');
    expect(getChord('mystic')).toBeUndefined();
    const again = new UserCatalogs(open());
    await again.load();
    expect(again.userChords).toEqual([
      expect.objectContaining({
        id: 'mystic',
        symbol: 'myst',
        jazzSymbol: 'Myst',
        intervals: ['1', '3', '♯4', '♭7', '9', '13'],
      }),
    ]);
    expect(parseChordSymbol('Dmyst')).toEqual({ ok: true, root: 'D', chordId: 'mystic' });
    // D F♯ G♯ C E B: the mystic chord on D.
    const found = lookupChords([2, 6, 8, 0, 4, 11], 2, 'sharps');
    expect(found.find((m) => m.chordId === 'mystic')).toMatchObject({ root: 'D', omitted: [] });
  });

  it('changes nothing when the core refuses a chord', async () => {
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    await expect(catalogs.saveUserChords([{ ...mystic, intervals: ['1'] }])).rejects.toThrow(
      /at least one note besides the root/,
    );
    await expect(catalogs.saveUserChords([{ ...mystic, symbol: 'maj7' }])).rejects.toThrow(
      'the symbol "maj7" already means the chord "Major seventh"',
    );
    expect(catalogs.revision).toBe(1);
    expect(catalogs.userChords).toEqual([]);
    expect(await open().read(USER_CHORDS_DOCUMENT)).toBeNull();
  });

  it('lists broken chords and keeps their file as chords-backup.toml before the first save', async () => {
    const broken =
      '[[chord]]\nid = "bad"\nname = "Bad"\nsymbol = "bad"\nintervals = ["1", "5", "3"]\n';
    await open().write(USER_CHORDS_DOCUMENT, broken);
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    expect(catalogs.problems).toEqual([expect.stringMatching(/^chords\.toml: chord 1 \("bad"\)/)]);

    await catalogs.saveUserChords([mystic]);
    expect(await open().read(USER_CHORDS_BACKUP_DOCUMENT)).toBe(broken);
    expect(catalogs.problems).toEqual([
      'chords.toml had chords that could not be loaded; the old file was kept as chords-backup.toml.',
    ]);
    await catalogs.saveUserChords([]);
    expect(await open().read(USER_CHORDS_BACKUP_DOCUMENT)).toBe(broken);
  });
});

const mine: Tuning = { id: 'bass-4-mine', name: 'Mine', kind: 'bass', notes: [26, 33, 38, 43] };

describe('UserCatalogs', () => {
  let storage: BrowserStorage;

  beforeEach(() => {
    window.localStorage.clear();
    storage = new BrowserStorage(window.localStorage);
  });

  afterEach(() => {
    setUserScales('');
    setUserTunings('');
  });

  it('loads both documents, lists the problems and bumps the revision', async () => {
    await storage.write(USER_SCALES_DOCUMENT, '[[scale]]\nid = "x"\n');
    await storage.write(
      USER_TUNINGS_DOCUMENT,
      '[[tuning]]\nid = "bass-4-mine"\nname = "Mine"\nkind = "bass"\nnotes = ["D1", "A1", "D2", "G2"]\n',
    );
    const catalogs = new UserCatalogs(storage);
    expect(catalogs.revision).toBe(0);
    await catalogs.load();
    expect(catalogs.revision).toBe(1);
    expect(catalogs.userTunings).toEqual([mine]);
    expect(catalogs.problems).toEqual([expect.stringMatching(/^scales\.toml: scale 1/)]);
  });

  it('saves the user tunings, loads them into the core and bumps the revision', async () => {
    const catalogs = new UserCatalogs(storage);
    await catalogs.load();
    await catalogs.saveUserTunings([mine]);
    expect(catalogs.revision).toBe(2);
    expect(catalogs.userTunings).toEqual([mine]);
    expect(getTuning('bass-4-mine')).toEqual(mine);

    // A fresh start over the same storage reads them back.
    setUserTunings('');
    const again = new UserCatalogs(new BrowserStorage(window.localStorage));
    await again.load();
    expect(again.userTunings).toEqual([mine]);
  });

  it('changes nothing when the core refuses a tuning or the storage fails', async () => {
    const catalogs = new UserCatalogs(storage);
    await catalogs.load();
    await expect(catalogs.saveUserTunings([{ ...mine, notes: [26] }])).rejects.toThrow(/1 strings/);

    const failing: Storage = {
      read: async () => null,
      write: async () => {
        throw new StorageError('disk full');
      },
      list: async () => [],
      delete: async () => {},
    };
    const broken = new UserCatalogs(failing);
    await broken.load();
    await expect(broken.saveUserTunings([mine])).rejects.toThrow('disk full');
    expect(broken.userTunings).toEqual([]);
    expect(broken.revision).toBe(1);
    expect(getTuning('bass-4-mine')).toBeUndefined();
  });
});

const SPANISH = `[tag.spanish]
scale-threshold = 4
[tag.spanish.weights]
b2 = 2
3 = 2
`;

describe.each(implementations)('UserCatalogs tag rules (%s storage)', (_label, fixture) => {
  let open: () => Storage;

  beforeEach(() => {
    open = fixture();
  });

  afterEach(() => {
    setUserTagRules('');
  });

  it('uses the built-in rules without a tags document', async () => {
    setUserTagRules(SPANISH);
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    expect(listTags().map((t) => t.name)).not.toContain('spanish');
    expect(catalogs.problems).toEqual([]);
  });

  it('merges tags.toml over the built-in rules and reads it again on the next load', async () => {
    await open().write(USER_TAG_RULES_DOCUMENT, SPANISH);
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    expect(catalogs.revision).toBe(1);
    expect(scaleTags('phrygian-dominant')).toContain('spanish');

    // Edited by hand, then a restart.
    await open().write(
      USER_TAG_RULES_DOCUMENT,
      '[tag.phrygian-ish]\nscale-threshold = 2\nweights = { b2 = 2 }\n',
    );
    await new UserCatalogs(open()).load();
    expect(scaleTags('phrygian-dominant')).not.toContain('spanish');
    expect(scaleTags('phrygian')).toContain('phrygian-ish');
  });

  it('lists the tables that could not be used, prefixed with the file name', async () => {
    await open().write(USER_TAG_RULES_DOCUMENT, `${SPANISH}\n[tag.dark.weights]\nb9 = 1\n`);
    const catalogs = new UserCatalogs(open());
    await catalogs.load();
    expect(catalogs.problems).toEqual([
      expect.stringMatching(/^tags\.toml: tag "dark": unknown feature "b9"/),
    ]);
    expect(scaleTags('phrygian-dominant')).toContain('spanish');
  });

  it('takes a tags.toml brought in through the user-file import', async () => {
    const files: UserFiles = {
      save: async () => true,
      open: async () => ({ fileName: 'tags.toml', content: SPANISH }),
    };
    expect(await importDocument(open(), files)).toBe(USER_TAG_RULES_DOCUMENT);
    await new UserCatalogs(open()).load();
    expect(scaleTags('phrygian-dominant')).toContain('spanish');
  });
});

describe('UserCatalogs tag rules that cannot be read', () => {
  afterEach(() => {
    setUserTagRules('');
  });

  it('falls back to the built-in rules and says so', async () => {
    setUserTagRules(SPANISH);
    const storage: Storage = {
      read: async (name) => {
        if (name === USER_TAG_RULES_DOCUMENT) throw new StorageError('permission denied');
        return null;
      },
      write: async () => {},
      list: async () => [],
      delete: async () => {},
    };
    const catalogs = new UserCatalogs(storage);
    await catalogs.load();
    expect(catalogs.problems).toEqual(['tags.toml could not be read: permission denied']);
    expect(listTags().map((t) => t.name)).not.toContain('spanish');
  });
});
