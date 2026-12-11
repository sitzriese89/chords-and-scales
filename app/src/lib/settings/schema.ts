/**
 * The settings document `settings.toml` (ADR-17): display preferences and the last view.
 *
 * Tables: `display`, `instrument`, `last_view`, `tab` (the tab view's position, ADR-25),
 * `audio` (volume and mute, ADR-28), `voicings` (the voicing browser's constraints, ADR-37),
 * `neck` (how the neck is drawn, ADR-61), `chords` (the Chords page: whether its neck is shown,
 * ADR-68), `progressions` (the Progressions page: the progression it shows, ADR-71, ADR-83), and the
 * top-level `page`: the page shown under the toolbar (Scales, Chords, Progressions, Circle or
 * Sheet, ADR-51, ADR-71). The retired `scale_picker` and `settings_panel` tables (ADR-50) and `chord_panel`
 * (ADR-32) are read without a warning and not written back (ADR-53, ADR-54).
 * `display.chord_symbols` is the style chord names are written in (ADR-33).
 * `display.theme` is the colour scheme (light, dark or the OS's) and `display.theme_id` the
 * theme shown in it (ADR-40).
 * Adding a key or table whose absence means its default is not a format change: older files
 * load with the default, so the version stays.
 *
 * The file is hand-editable TOML with snake_case keys; in TypeScript it is a `Settings` object.
 * Reading is forgiving: a value that is missing or invalid falls back to its default and is
 * reported, so one typo doesn't reset everything. Only a file that isn't TOML, or has a
 * version this app can't migrate, is unusable as a whole.
 *
 * Tuning, root and scale are kept as plain strings here: whether they name a catalog entry is
 * for the catalogs to decide (#3, #4), not for the settings file.
 */
import { parse, stringify } from 'smol-toml';
import {
  BOARDS,
  DEFAULT_LOOK,
  NOTE_COLORS,
  NOTE_SHAPES,
  OUTSIDE_STYLES,
  POSITION_MARKS,
  type NeckLook,
} from '../fretboard/look';

/** Current version of the settings file format. */
export const SETTINGS_VERSION = 1;

export const ACCIDENTALS = ['sharps', 'flats'] as const;
export const LABEL_MODES = ['notes', 'intervals', 'none'] as const;
export const THEMES = ['system', 'light', 'dark'] as const;
/** How chord names are written (SPEC §4.4): `Cmaj7`, `Cm7♭5` or `CΔ7`, `Cø`. */
export const CHORD_SYMBOL_STYLES = ['standard', 'jazz'] as const;
/** What a chord card of the Progressions page leads with (SPEC §5.12): numerals, symbols or Nashville numbers. */
export const PROGRESSION_SHOWS = ['roman', 'symbols', 'nashville'] as const;
/** How the shapes strip picks a shape per chord (SPEC §5.12, ADR-79): the core's voice-leading modes. */
export const VOICE_LEADING_MODES = [
  'smoothest',
  'stay-in-position',
  'open-shapes',
  'as-chosen',
] as const;
/** The playback row of the Progressions page (SPEC §5.12, ADR-87): what Loop plays, how chords sound. */
export const LOOPS = ['off', 'all', 'bars'] as const;
export const PLAY_AS = ['block', 'strum', 'arpeggio', 'pattern'] as const;
export const PLAY_PATTERNS = ['down', 'eighths', 'folk', 'pop', 'waltz', 'bass-chord'] as const;
/** The tempo range, in beats per minute. */
export const MIN_TEMPO = 40;
export const MAX_TEMPO = 240;
export const INSTRUMENT_KINDS = ['guitar', 'bass'] as const;
/** Tab positions (ADR-7): a 3-notes-per-string pattern or a fret window. */
export const POSITION_SYSTEMS = ['3nps', 'window'] as const;
/** The order the tab plays a position in. */
export const DIRECTIONS = ['ascending', 'descending', 'both'] as const;
/** The app's pages under the toolbar (ADR-51). */
export const PAGES = ['scales', 'chords', 'progressions', 'circle', 'sheet'] as const;

/** Volume is a whole percent. */
export const MAX_VOLUME = 100;

/** The voicing browser's widest fret span (SPEC §5.6; the core's limit, ADR-35). */
export const MAX_VOICING_SPAN = 6;

export const MIN_STRINGS = 4;
export const MAX_STRINGS = 9;
export const MIN_FRETS = 12;
export const MAX_FRETS = 27;
/** The widest fret window: an octave of frets. */
export const MAX_WINDOW_SPAN = 12;
/** Highest 3NPS pattern index: a scale has at most 12 degrees. */
export const MAX_PATTERN = 11;

export type Accidentals = (typeof ACCIDENTALS)[number];
export type LabelMode = (typeof LABEL_MODES)[number];
export type Theme = (typeof THEMES)[number];
export type ProgressionShow = (typeof PROGRESSION_SHOWS)[number];
export type VoiceLeadingMode = (typeof VOICE_LEADING_MODES)[number];
export type Loop = (typeof LOOPS)[number];
export type PlayAs = (typeof PLAY_AS)[number];
export type PlayPattern = (typeof PLAY_PATTERNS)[number];
export type ChordSymbolStyle = (typeof CHORD_SYMBOL_STYLES)[number];
export type InstrumentKind = (typeof INSTRUMENT_KINDS)[number];
export type PositionSystem = (typeof POSITION_SYSTEMS)[number];
export type Direction = (typeof DIRECTIONS)[number];
export type Page = (typeof PAGES)[number];

export interface Settings {
  /** How non-root notes are spelled (ADR-6). */
  accidentals: Accidentals;
  /** What fretboard dots show. */
  labels: LabelMode;
  /** The colour scheme: follow the OS, or always light or dark (ADR-19, ADR-40). */
  theme: Theme;
  /**
   * The theme's id: a built-in (`default`, `high-contrast`, `print`) or a user theme file
   * `theme-<id>.css`. One that names no theme shows the Default theme (ADR-40).
   */
  themeId: string;
  leftHanded: boolean;
  /** The style every chord name is written in (ADR-33). */
  chordSymbols: ChordSymbolStyle;
  instrument: {
    kind: InstrumentKind;
    strings: number;
    /** Tuning id from the tuning catalog or the user's tunings. */
    tuning: string;
    frets: number;
    /** Capo fret; 0 is no capo. Always below `frets`. */
    capo: number;
  };
  /** The page shown under the toolbar (ADR-51); a file without it opens on Scales. */
  page: Page;
  lastView: {
    /** Root as the user typed or picked it; its spelling is kept (ADR-6). */
    root: string;
    /** Scale id from the scale catalog or the user's scales. */
    scale: string;
  };
  /** The position shown as tab and highlighted on the neck (ADR-25). */
  tab: {
    system: PositionSystem;
    /**
     * The 3NPS pattern, as the index of the scale degree it starts on (0 = from the root). If
     * that pattern doesn't fit the neck the first one that does is shown; this stays as is.
     */
    pattern: number;
    /** First fret of the fret window (absolute, ADR-18). */
    windowStart: number;
    /** Frets in the window. */
    windowSpan: number;
    direction: Direction;
    /** Dim the scale notes outside the position on the fretboard. */
    highlight: boolean;
  };
  /** Sound (ADR-28). */
  audio: {
    /** Master volume, 0 to 100 percent. */
    volume: number;
    /** No sound at all; the volume is kept. */
    muted: boolean;
  };
  /** The voicing browser's constraints (SPEC §5.6, ADR-37); the defaults are the core's. */
  voicings: {
    /** The most frets the fretted notes may cover, 1 to `MAX_VOICING_SPAN`. */
    maxSpan: number;
    /** Open strings (the capo fret, with a capo) may sound. */
    openStrings: boolean;
    /** Strings may be left unplayed. */
    mutedStrings: boolean;
    /** A chord tone other than the root may be the lowest note. */
    inversions: boolean;
    /**
     * The lowest fret a fretted note may be on, 0 to `MAX_FRETS`, absolute (ADR-18); open strings
     * follow `openStrings`. 0: no limit.
     */
    startFret: number;
  };
  /** How every neck is drawn (ADR-61). */
  neck: NeckLook;
  /** The Chords page (SPEC §5.3, ADR-68). */
  chords: {
    /** The neck in the chord's heading card is shown; collapsed, it isn't. */
    showNeck: boolean;
  };
  /** The Progressions page (SPEC §5.12, ADR-71, ADR-83). */
  progressions: {
    /**
     * The progression the page shows: its id, among the built-ins or the user's (`builtIn`).
     * Empty: none chosen. One that no longer exists shows the empty state.
     */
    id: string;
    builtIn: boolean;
    /** What the chord cards lead with (ADR-84). */
    show: ProgressionShow;
    /** How the shapes strip chooses a shape for each chord (ADR-86); settable from outside it. */
    voiceLeading: VoiceLeadingMode;
    /** Stay in position: the first fret of the 5-fret window; 0 lets the search choose. */
    window: number;
    /** The playback row (ADR-87). */
    tempo: number;
    loop: Loop;
    playAs: PlayAs;
    pattern: PlayPattern;
    countIn: boolean;
    click: boolean;
  };
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  accidentals: 'sharps',
  labels: 'notes',
  theme: 'system',
  themeId: 'default',
  leftHanded: false,
  chordSymbols: 'standard',
  instrument: Object.freeze({
    kind: 'guitar',
    strings: 6,
    tuning: 'guitar-6-standard',
    frets: 24,
    capo: 0,
  }),
  page: 'scales',
  lastView: Object.freeze({ root: 'C', scale: 'major' }),
  tab: Object.freeze({
    system: '3nps',
    pattern: 0,
    windowStart: 5,
    windowSpan: 4,
    direction: 'ascending',
    highlight: true,
  }),
  audio: Object.freeze({ volume: 70, muted: false }),
  voicings: Object.freeze({
    maxSpan: 4,
    openStrings: true,
    mutedStrings: true,
    inversions: false,
    startFret: 0,
  }),
  neck: DEFAULT_LOOK,
  chords: Object.freeze({ showNeck: true }),
  progressions: Object.freeze({
    id: '',
    builtIn: true,
    show: 'roman',
    voiceLeading: 'smoothest',
    window: 0,
    tempo: 100,
    loop: 'all',
    playAs: 'strum',
    pattern: 'folk',
    countIn: false,
    click: false,
  }),
});

export function defaultSettings(): Settings {
  return structuredClone(DEFAULT_SETTINGS) as Settings;
}

/** Longest accepted id or root string. */
const MAX_TEXT = 64;

/**
 * Tables older versions of the app wrote and this one no longer uses: the collapsible side
 * panels' (ADR-50, retired by ADR-51) and the docked chord panel's (ADR-32, retired by
 * ADR-54). They are skipped without a warning, so an old file opens cleanly, and the next save
 * leaves them out (ADR-53).
 */
const RETIRED_TABLES = ['scale_picker', 'settings_panel', 'chord_panel'] as const;

/** The outcome of reading a settings file. */
export type ParsedSettings =
  | {
      ok: true;
      settings: Settings;
      /** Values that were invalid or unknown; invalid ones fell back to their default. */
      problems: string[];
    }
  | {
      ok: false;
      /** Why the file can't be used at all; the caller falls back to defaults. */
      reason: string;
    };

export type Doc = Record<string, unknown>;

/**
 * Upgrades a parsed file from version `n` (the key) to `n + 1`. When the format changes:
 * bump `SETTINGS_VERSION`, add the step from the old version here, and test it. Versions with
 * no path to the current one are unusable (the app warns and uses defaults).
 */
const MIGRATIONS: Record<number, (doc: Doc) => Doc> = {};

/**
 * Brings a parsed versioned document (`version` at the top) up to `current` through
 * `migrations`, or says why it can't be used. Shared by the stored documents that have a
 * version: the settings and the export sheet (ADR-17, ADR-43).
 */
export function migrateDocument(
  doc: Doc,
  current: number,
  migrations: Record<number, (doc: Doc) => Doc>,
): { doc: Doc } | { reason: string } {
  let version = doc.version;
  if (version === undefined) return { reason: 'it has no version' };
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    return { reason: `its version ${JSON.stringify(version)} is not a whole number` };
  }
  if (version > current) {
    return { reason: `it was written by a newer version of the app (format ${version})` };
  }
  while (version < current) {
    const step = migrations[version];
    if (!step) return { reason: `its format ${version} is no longer supported` };
    doc = step(doc);
    version += 1;
  }
  return { doc };
}

export function isTable(value: unknown): value is Doc {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads typed values out of one table, recording what was wrong. The export sheet reads its
 * items with it too (ADR-43).
 */
export class TableReader {
  private readonly seen = new Set<string>();

  constructor(
    private readonly table: Doc,
    private readonly path: string,
    private readonly problems: string[],
  ) {}

  private key(key: string): string {
    return this.path ? `${this.path}.${key}` : key;
  }

  private get(key: string, fallback: unknown, expected: string, valid: (v: unknown) => boolean) {
    this.seen.add(key);
    const value = this.table[key];
    // A missing value is simply the default, so a hand-written file can be minimal.
    if (value === undefined) return fallback;
    if (!valid(value)) {
      this.problems.push(`${this.key(key)} should be ${expected}, not ${JSON.stringify(value)}`);
      return fallback;
    }
    return value;
  }

  oneOf<T extends string>(key: string, options: readonly T[], fallback: T): T {
    const expected = options.map((o) => JSON.stringify(o)).join(' or ');
    return this.get(key, fallback, expected, (v) => options.includes(v as T)) as T;
  }

  boolean(key: string, fallback: boolean): boolean {
    return this.get(key, fallback, 'true or false', (v) => typeof v === 'boolean') as boolean;
  }

  integer(key: string, min: number, max: number, fallback: number): number {
    return this.get(
      key,
      fallback,
      `a whole number from ${min} to ${max}`,
      (v) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max,
    ) as number;
  }

  text(key: string, fallback: string, max = MAX_TEXT): string {
    return this.get(
      key,
      fallback,
      `a text of 1 to ${max} characters`,
      (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= max,
    ) as string;
  }

  /** Whether the table has a value for `key` at all (a missing one reads as its default). */
  has(key: string): boolean {
    return this.table[key] !== undefined;
  }

  section(key: string): TableReader {
    this.seen.add(key);
    const value = this.table[key];
    let table: Doc = {};
    if (isTable(value)) table = value;
    else if (value !== undefined) this.problems.push(`${this.key(key)} should be a table`);
    return new TableReader(table, this.key(key), this.problems);
  }

  /** Marks a key as handled elsewhere. */
  skip(key: string): void {
    this.seen.add(key);
  }

  /** Reports keys nobody asked for (typos, keys from a newer app). Call last. */
  unknownKeys(): void {
    for (const key of Object.keys(this.table)) {
      if (!this.seen.has(key)) this.problems.push(`${this.key(key)} is not a known setting`);
    }
  }
}

/**
 * Reads a neck's look (ADR-61) from its table: `[neck]` here, `[item.neck]` in the sheet. A
 * missing key takes its value from `fallback`. Call `unknownKeys()` afterwards.
 */
export function readNeckLook(table: TableReader, fallback: NeckLook): NeckLook {
  return {
    noteColors: table.oneOf('note_colors', NOTE_COLORS, fallback.noteColors),
    notes: table.oneOf('notes', NOTE_SHAPES, fallback.notes),
    outside: table.oneOf('outside', OUTSIDE_STYLES, fallback.outside),
    board: table.oneOf('board', BOARDS, fallback.board),
    position: table.oneOf('position', POSITION_MARKS, fallback.position),
  };
}

/** The table `readNeckLook` reads back as `look`. */
export function neckLookDoc(look: NeckLook): Doc {
  return {
    note_colors: look.noteColors,
    notes: look.notes,
    outside: look.outside,
    board: look.board,
    position: look.position,
  };
}

/** Parses the text of `settings.toml`. Never throws. */
export function parseSettings(text: string): ParsedSettings {
  let doc: Doc;
  try {
    doc = parse(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message.split('\n')[0] : String(error);
    return { ok: false, reason: `it is not valid TOML (${detail})` };
  }
  const migrated = migrateDocument(doc, SETTINGS_VERSION, MIGRATIONS);
  if ('reason' in migrated) return { ok: false, reason: migrated.reason };

  const problems: string[] = [];
  const d = DEFAULT_SETTINGS;
  const root = new TableReader(migrated.doc, '', problems);
  root.skip('version'); // checked by migrate()
  const page = root.oneOf('page', PAGES, d.page);

  const display = root.section('display');
  const accidentals = display.oneOf('accidentals', ACCIDENTALS, d.accidentals);
  const labels = display.oneOf('labels', LABEL_MODES, d.labels);
  const theme = display.oneOf('theme', THEMES, d.theme);
  const themeId = display.text('theme_id', d.themeId);
  const leftHanded = display.boolean('left_handed', d.leftHanded);
  const chordSymbols = display.oneOf('chord_symbols', CHORD_SYMBOL_STYLES, d.chordSymbols);
  display.unknownKeys();

  const inst = root.section('instrument');
  const kind = inst.oneOf('kind', INSTRUMENT_KINDS, d.instrument.kind);
  const strings = inst.integer('strings', MIN_STRINGS, MAX_STRINGS, d.instrument.strings);
  const tuning = inst.text('tuning', d.instrument.tuning);
  const frets = inst.integer('frets', MIN_FRETS, MAX_FRETS, d.instrument.frets);
  const capo = inst.integer('capo', 0, frets - 1, d.instrument.capo);
  inst.unknownKeys();

  const view = root.section('last_view');
  const rootNote = view.text('root', d.lastView.root);
  const scale = view.text('scale', d.lastView.scale);
  view.unknownKeys();

  const tabTable = root.section('tab');
  const tab: Settings['tab'] = {
    system: tabTable.oneOf('system', POSITION_SYSTEMS, d.tab.system),
    pattern: tabTable.integer('pattern', 0, MAX_PATTERN, d.tab.pattern),
    windowStart: tabTable.integer('window_start', 0, MAX_FRETS, d.tab.windowStart),
    windowSpan: tabTable.integer('window_span', 1, MAX_WINDOW_SPAN, d.tab.windowSpan),
    direction: tabTable.oneOf('direction', DIRECTIONS, d.tab.direction),
    highlight: tabTable.boolean('highlight', d.tab.highlight),
  };
  tabTable.unknownKeys();

  const audioTable = root.section('audio');
  const audio: Settings['audio'] = {
    volume: audioTable.integer('volume', 0, MAX_VOLUME, d.audio.volume),
    muted: audioTable.boolean('muted', d.audio.muted),
  };
  audioTable.unknownKeys();

  for (const table of RETIRED_TABLES) root.skip(table);

  const voicingTable = root.section('voicings');
  const voicings: Settings['voicings'] = {
    maxSpan: voicingTable.integer('max_span', 1, MAX_VOICING_SPAN, d.voicings.maxSpan),
    openStrings: voicingTable.boolean('open_strings', d.voicings.openStrings),
    mutedStrings: voicingTable.boolean('muted_strings', d.voicings.mutedStrings),
    inversions: voicingTable.boolean('inversions', d.voicings.inversions),
    startFret: voicingTable.integer('start_fret', 0, MAX_FRETS, d.voicings.startFret),
  };
  voicingTable.unknownKeys();

  const neckTable = root.section('neck');
  const neck = readNeckLook(neckTable, d.neck);
  neckTable.unknownKeys();

  const chordsTable = root.section('chords');
  const chords: Settings['chords'] = {
    showNeck: chordsTable.boolean('show_neck', d.chords.showNeck),
  };
  chordsTable.unknownKeys();

  const progressionsTable = root.section('progressions');
  const progressions: Settings['progressions'] = {
    // An empty id is how "none chosen" is written: the key is left out (`text` refuses '').
    id: progressionsTable.has('id') ? progressionsTable.text('id', d.progressions.id) : '',
    builtIn: progressionsTable.boolean('built_in', d.progressions.builtIn),
    show: progressionsTable.oneOf('show', PROGRESSION_SHOWS, d.progressions.show),
    voiceLeading: progressionsTable.oneOf(
      'voice_leading',
      VOICE_LEADING_MODES,
      d.progressions.voiceLeading,
    ),
    window: progressionsTable.integer('window', 0, MAX_FRETS, d.progressions.window),
    tempo: progressionsTable.integer('tempo', MIN_TEMPO, MAX_TEMPO, d.progressions.tempo),
    loop: progressionsTable.oneOf('loop', LOOPS, d.progressions.loop),
    playAs: progressionsTable.oneOf('play_as', PLAY_AS, d.progressions.playAs),
    pattern: progressionsTable.oneOf('pattern', PLAY_PATTERNS, d.progressions.pattern),
    countIn: progressionsTable.boolean('count_in', d.progressions.countIn),
    click: progressionsTable.boolean('click', d.progressions.click),
  };
  progressionsTable.unknownKeys();

  root.unknownKeys();

  return {
    ok: true,
    settings: {
      accidentals,
      labels,
      theme,
      themeId,
      leftHanded,
      chordSymbols,
      instrument: { kind, strings, tuning, frets, capo },
      page,
      lastView: { root: rootNote, scale },
      tab,
      audio,
      voicings,
      neck,
      chords,
      progressions,
    },
    problems,
  };
}

const HEADER = `# Chords & Scales settings. You can edit this file while the app is closed.
# A value the app doesn't understand falls back to its default, with a warning.
`;

/** The text of `settings.toml` for `settings`. */
export function serializeSettings(settings: Settings): string {
  const doc = {
    version: SETTINGS_VERSION,
    page: settings.page,
    display: {
      accidentals: settings.accidentals,
      labels: settings.labels,
      theme: settings.theme,
      theme_id: settings.themeId,
      left_handed: settings.leftHanded,
      chord_symbols: settings.chordSymbols,
    },
    instrument: { ...settings.instrument },
    last_view: { ...settings.lastView },
    tab: {
      system: settings.tab.system,
      pattern: settings.tab.pattern,
      window_start: settings.tab.windowStart,
      window_span: settings.tab.windowSpan,
      direction: settings.tab.direction,
      highlight: settings.tab.highlight,
    },
    audio: { volume: settings.audio.volume, muted: settings.audio.muted },
    voicings: {
      max_span: settings.voicings.maxSpan,
      open_strings: settings.voicings.openStrings,
      muted_strings: settings.voicings.mutedStrings,
      inversions: settings.voicings.inversions,
      start_fret: settings.voicings.startFret,
    },
    neck: neckLookDoc(settings.neck),
    chords: { show_neck: settings.chords.showNeck },
    progressions: {
      ...(settings.progressions.id ? { id: settings.progressions.id } : {}),
      built_in: settings.progressions.builtIn,
      show: settings.progressions.show,
      voice_leading: settings.progressions.voiceLeading,
      window: settings.progressions.window,
      tempo: settings.progressions.tempo,
      loop: settings.progressions.loop,
      play_as: settings.progressions.playAs,
      pattern: settings.progressions.pattern,
      count_in: settings.progressions.countIn,
      click: settings.progressions.click,
    },
  };
  return `${HEADER}\n${stringify(doc).trimEnd()}\n`;
}
