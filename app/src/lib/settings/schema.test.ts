import { parse } from 'smol-toml';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  defaultSettings,
  parseSettings,
  serializeSettings,
  SETTINGS_VERSION,
  type Settings,
} from './schema';

const custom: Settings = {
  accidentals: 'flats',
  labels: 'intervals',
  theme: 'dark',
  themeId: 'solar',
  leftHanded: true,
  chordSymbols: 'jazz',
  instrument: { kind: 'bass', strings: 5, tuning: 'bass-5-standard', frets: 21, capo: 3 },
  page: 'chords',
  lastView: { root: 'Db', scale: 'dorian' },
  tab: {
    system: 'window',
    pattern: 2,
    windowStart: 7,
    windowSpan: 5,
    direction: 'both',
    highlight: false,
  },
  audio: { volume: 35, muted: true },
  voicings: { maxSpan: 6, openStrings: false, mutedStrings: false, inversions: true, startFret: 9 },
  neck: {
    noteColors: 'plain',
    notes: 'tiles',
    outside: 'labels',
    board: 'clean',
    position: 'ribbons',
  },
  chords: { showNeck: false },
  progressions: {
    id: 'turnaround',
    builtIn: false,
    show: 'nashville',
    voiceLeading: 'stay-in-position',
    window: 5,
    tempo: 132,
    loop: 'bars',
    playAs: 'pattern',
    pattern: 'waltz',
    countIn: true,
    click: true,
  },
};

function parsed(text: string) {
  const result = parseSettings(text);
  if (!result.ok) throw new Error(`expected a usable file, got: ${result.reason}`);
  return result;
}

describe('settings defaults', () => {
  it('match the spec defaults', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      accidentals: 'sharps',
      labels: 'notes',
      theme: 'system',
      leftHanded: false,
      chordSymbols: 'standard',
      instrument: { frets: 24, capo: 0 },
    });
  });

  it('are handed out as independent copies', () => {
    const a = defaultSettings();
    a.instrument.frets = 12;
    expect(defaultSettings().instrument.frets).toBe(24);
  });
});

describe('serializeSettings', () => {
  it('writes versioned, snake_case TOML', () => {
    const doc = parse(serializeSettings(custom));
    expect(doc).toEqual({
      version: SETTINGS_VERSION,
      page: 'chords',
      display: {
        accidentals: 'flats',
        labels: 'intervals',
        theme: 'dark',
        theme_id: 'solar',
        left_handed: true,
        chord_symbols: 'jazz',
      },
      instrument: { kind: 'bass', strings: 5, tuning: 'bass-5-standard', frets: 21, capo: 3 },
      last_view: { root: 'Db', scale: 'dorian' },
      tab: {
        system: 'window',
        pattern: 2,
        window_start: 7,
        window_span: 5,
        direction: 'both',
        highlight: false,
      },
      audio: { volume: 35, muted: true },
      voicings: {
        max_span: 6,
        open_strings: false,
        muted_strings: false,
        inversions: true,
        start_fret: 9,
      },
      neck: {
        note_colors: 'plain',
        notes: 'tiles',
        outside: 'labels',
        board: 'clean',
        position: 'ribbons',
      },
      chords: { show_neck: false },
      progressions: {
        id: 'turnaround',
        built_in: false,
        show: 'nashville',
        voice_leading: 'stay-in-position',
        window: 5,
        tempo: 132,
        loop: 'bars',
        play_as: 'pattern',
        pattern: 'waltz',
        count_in: true,
        click: true,
      },
    });
  });

  it('round-trips through parseSettings without problems', () => {
    for (const settings of [defaultSettings(), custom]) {
      expect(parsed(serializeSettings(settings))).toEqual({ ok: true, settings, problems: [] });
    }
  });
});

describe('parseSettings', () => {
  it('fills missing values with defaults without complaint', () => {
    const result = parsed('version = 1\n[display]\ntheme = "dark"\n');
    expect(result.problems).toEqual([]);
    expect(result.settings).toEqual({ ...defaultSettings(), theme: 'dark' });
  });

  it("reads the neck's look, the new one when it is missing (ADR-61)", () => {
    const look = {
      noteColors: 'degree',
      notes: 'dots',
      outside: 'rings',
      board: 'polished',
      position: 'shape',
    };
    expect(parsed('version = 1\n').settings.neck).toEqual(look);
    const result = parsed('version = 1\n[neck]\nnotes = "tiles"\n');
    expect(result.problems).toEqual([]);
    expect(result.settings.neck).toEqual({ ...look, notes: 'tiles' });
    const invalid = parsed(`version = 1
[neck]
note_colors = "rainbow"
notes = 3
outside = "labels"
board = "marble"
position = "arrow"
bord = "clean"
`);
    expect(invalid.settings.neck).toEqual({ ...look, outside: 'labels' });
    expect(invalid.problems).toEqual([
      'neck.note_colors should be "degree" or "plain", not "rainbow"',
      'neck.notes should be "dots" or "tiles", not 3',
      'neck.board should be "polished" or "clean" or "classic", not "marble"',
      'neck.position should be "shape" or "ribbons" or "bracket" or "spotlight" or "fingers" or "none", not "arrow"',
      'neck.bord is not a known setting',
    ]);
  });

  it("reads whether the Chords page's neck is shown, shown when it is missing (ADR-68)", () => {
    // An additive key: a file of the same version without it shows the neck.
    expect(SETTINGS_VERSION).toBe(1);
    expect(parsed('version = 1\n').settings.chords).toEqual({ showNeck: true });
    const hidden = parsed('version = 1\n[chords]\nshow_neck = false\n');
    expect(hidden.problems).toEqual([]);
    expect(hidden.settings).toEqual({ ...defaultSettings(), chords: { showNeck: false } });
    const invalid = parsed('version = 1\n[chords]\nshow_neck = "no"\nneck = true\n');
    expect(invalid.settings.chords).toEqual({ showNeck: true });
    expect(invalid.problems).toEqual([
      'chords.show_neck should be true or false, not "no"',
      'chords.neck is not a known setting',
    ]);
  });

  it('reads the Progressions page, none chosen when it is missing (ADR-83)', () => {
    // An additive table: a file of the same version without it shows no progression.
    expect(SETTINGS_VERSION).toBe(1);
    expect(parsed('version = 1\n').settings.progressions).toMatchObject({
      id: '',
      builtIn: true,
      show: 'roman',
      voiceLeading: 'smoothest',
      window: 0,
    });
    const chosen = parsed(
      'version = 1\n[progressions]\nid = "blues-12-bar"\nbuilt_in = true\nshow = "symbols"\n',
    );
    expect(chosen.problems).toEqual([]);
    expect(chosen.settings.progressions).toMatchObject({
      id: 'blues-12-bar',
      builtIn: true,
      show: 'symbols',
      voiceLeading: 'smoothest',
      window: 0,
    });
    const leading = parsed(
      'version = 1\n[progressions]\nvoice_leading = "open-shapes"\nwindow = 7\n',
    );
    expect(leading.problems).toEqual([]);
    expect(leading.settings.progressions).toMatchObject({ voiceLeading: 'open-shapes', window: 7 });
    const invalid = parsed(
      'version = 1\n[progressions]\nid = ""\nbuilt_in = 1\nshow = "x"\nvoice_leading = "loudest"\nlook = 1\n',
    );
    expect(invalid.settings.progressions).toMatchObject({
      id: '',
      builtIn: true,
      show: 'roman',
      voiceLeading: 'smoothest',
      window: 0,
    });
    expect(invalid.problems).toEqual([
      'progressions.id should be a text of 1 to 64 characters, not ""',
      'progressions.built_in should be true or false, not 1',
      'progressions.show should be "roman" or "symbols" or "nashville", not "x"',
      'progressions.voice_leading should be "smoothest" or "stay-in-position" or "open-shapes" or "as-chosen", not "loudest"',
      'progressions.look is not a known setting',
    ]);
    // None chosen is written without an id, and reads back as none.
    const none = serializeSettings(defaultSettings());
    expect(none).toMatch(/\[progressions\]\nbuilt_in = true\nshow = "roman"/);
    expect(parsed(none).problems).toEqual([]);
  });

  it('reads the playback row, the defaults when it is missing (ADR-87)', () => {
    const playback = (text: string) => {
      const { tempo, loop, playAs, pattern, countIn, click } = parsed(text).settings.progressions;
      return { tempo, loop, playAs, pattern, countIn, click };
    };
    expect(playback('version = 1\n')).toEqual({
      tempo: 100,
      loop: 'all',
      playAs: 'strum',
      pattern: 'folk',
      countIn: false,
      click: false,
    });
    const set = parsed(
      'version = 1\n[progressions]\ntempo = 40\nloop = "off"\nplay_as = "arpeggio"\n' +
        'pattern = "bass-chord"\ncount_in = true\nclick = true\n',
    );
    expect(set.problems).toEqual([]);
    expect(playback('version = 1\n[progressions]\ntempo = 240\n').tempo).toBe(240);
    const invalid = parsed(
      'version = 1\n[progressions]\ntempo = 300\nloop = "some"\nplay_as = "tap"\n' +
        'pattern = 1\ncount_in = "yes"\nclick = 2\n',
    );
    expect(invalid.settings.progressions.tempo).toBe(100);
    expect(invalid.settings.progressions.loop).toBe('all');
    expect(invalid.problems).toHaveLength(6);
    expect(invalid.problems[0]).toMatch(/^progressions\.tempo /);
  });

  it('reads the theme id, the Default theme when it is missing (ADR-40)', () => {
    expect(parsed('version = 1\n[display]\ntheme = "dark"\n').settings.themeId).toBe('default');
    const result = parsed('version = 1\n[display]\ntheme_id = "print"\n');
    expect(result.problems).toEqual([]);
    expect(result.settings).toEqual({ ...defaultSettings(), themeId: 'print' });
    const invalid = parsed('version = 1\n[display]\ntheme_id = 3\n');
    expect(invalid.settings.themeId).toBe('default');
    expect(invalid.problems).toEqual([
      'display.theme_id should be a text of 1 to 64 characters, not 3',
    ]);
  });

  it('falls back per value and names each invalid one', () => {
    const result = parsed(`version = 1
[display]
accidentals = "both"
labels = "intervals"
left_handed = "yes"
[instrument]
strings = 12
frets = 22
capo = 22
tuning = ""
[last_view]
root = 5
scale = "lydian"
`);
    expect(result.settings).toEqual({
      ...defaultSettings(),
      labels: 'intervals',
      instrument: { ...DEFAULT_SETTINGS.instrument, frets: 22 },
      lastView: { root: 'C', scale: 'lydian' },
    });
    expect(result.problems).toEqual([
      'display.accidentals should be "sharps" or "flats", not "both"',
      'display.left_handed should be true or false, not "yes"',
      'instrument.strings should be a whole number from 4 to 9, not 12',
      'instrument.tuning should be a text of 1 to 64 characters, not ""',
      'instrument.capo should be a whole number from 0 to 21, not 22',
      'last_view.root should be a text of 1 to 64 characters, not 5',
    ]);
  });

  it('reads the tab position and falls back per value', () => {
    const result = parsed(`version = 1
[tab]
system = "caged"
pattern = 3
window_start = 30
window_span = 0
direction = "both"
`);
    expect(result.settings.tab).toEqual({
      ...DEFAULT_SETTINGS.tab,
      pattern: 3,
      direction: 'both',
    });
    expect(result.problems).toEqual([
      'tab.system should be "3nps" or "window", not "caged"',
      'tab.window_start should be a whole number from 0 to 27, not 30',
      'tab.window_span should be a whole number from 1 to 12, not 0',
    ]);
  });

  it('reads a version 1 file written before the tab table existed', () => {
    const result = parsed('version = 1\n[last_view]\nroot = "G"\n');
    expect(result.problems).toEqual([]);
    expect(result.settings.tab).toEqual(DEFAULT_SETTINGS.tab);
  });

  it('reads the audio table and falls back per value', () => {
    const result = parsed('version = 1\n[audio]\nvolume = 120\nmuted = true\nloud = 1\n');
    expect(result.settings.audio).toEqual({ volume: DEFAULT_SETTINGS.audio.volume, muted: true });
    expect(result.problems).toEqual([
      'audio.volume should be a whole number from 0 to 100, not 120',
      'audio.loud is not a known setting',
    ]);
  });

  it('reads a version 1 file written before the audio table existed', () => {
    const result = parsed('version = 1\n[last_view]\nroot = "G"\n');
    expect(result.problems).toEqual([]);
    expect(result.settings.audio).toEqual({ volume: 70, muted: false });
  });

  it('skips the retired chord panel table (ADR-54) without a problem, whatever it holds', () => {
    const result = parsed('version = 1\n[chord_panel]\ncollapsed = true\nheight = 5\nwidth = 1\n');
    expect(result.problems).toEqual([]);
    expect(result.settings).toEqual(defaultSettings());
  });

  it('reads the page and falls back to Scales for one it does not know (ADR-51)', () => {
    for (const page of ['progressions', 'circle', 'sheet']) {
      expect(parsed(`version = 1\npage = "${page}"\n`)).toMatchObject({
        settings: { page },
        problems: [],
      });
    }
    const result = parsed('version = 1\npage = "explorer"\n');
    expect(result.settings.page).toBe('scales');
    expect(result.problems).toEqual([
      'page should be "scales" or "chords" or "progressions" or "circle" or "sheet", not "explorer"',
    ]);
  });

  it('opens a file written before the pages existed on Scales', () => {
    const result = parsed('version = 1\n[chord_panel]\ncollapsed = true\n');
    expect(result.problems).toEqual([]);
    expect(result.settings.page).toBe('scales');
  });

  it('skips the retired side panel tables (ADR-50) without a problem, whatever they hold', () => {
    const result = parsed(
      'version = 1\n[scale_picker]\ncollapsed = true\n[settings_panel]\ncollapsed = "yes"\nwidth = 3\n',
    );
    expect(result.problems).toEqual([]);
    expect(result.settings).toEqual(defaultSettings());
  });

  it('reads the voicing constraints and falls back per value', () => {
    const result = parsed(
      'version = 1\n[voicings]\nmax_span = 9\nopen_strings = false\ninversions = true\nlimit = 3\n',
    );
    expect(result.settings.voicings).toEqual({
      maxSpan: 4,
      openStrings: false,
      mutedStrings: true,
      inversions: true,
      // A file from before the start fret: no limit.
      startFret: 0,
    });
    expect(result.problems).toEqual([
      'voicings.max_span should be a whole number from 1 to 6, not 9',
      'voicings.limit is not a known setting',
    ]);
  });

  it('reads a version 1 file written before the voicings table existed', () => {
    const result = parsed('version = 1\n[last_view]\nroot = "G"\n');
    expect(result.problems).toEqual([]);
    expect(result.settings.voicings).toEqual({
      maxSpan: 4,
      openStrings: true,
      mutedStrings: true,
      inversions: false,
      startFret: 0,
    });
  });

  it('reads the start fret and falls back on one off the longest neck', () => {
    const seven = parsed('version = 1\n[voicings]\nstart_fret = 7\n');
    expect(seven.settings.voicings.startFret).toBe(7);
    expect(seven.problems).toEqual([]);
    const result = parsed('version = 1\n[voicings]\nstart_fret = 30\n');
    expect(result.settings.voicings.startFret).toBe(0);
    expect(result.problems).toEqual([
      'voicings.start_fret should be a whole number from 0 to 27, not 30',
    ]);
  });

  it('reads the chord symbol style and falls back on an unknown one', () => {
    expect(parsed('version = 1\n[display]\nchord_symbols = "jazz"\n').settings.chordSymbols).toBe(
      'jazz',
    );
    const result = parsed('version = 1\n[display]\nchord_symbols = "fancy"\n');
    expect(result.settings.chordSymbols).toBe('standard');
    expect(result.problems).toEqual([
      'display.chord_symbols should be "standard" or "jazz", not "fancy"',
    ]);
  });

  it('reads a version 1 file written before the chord symbol style existed', () => {
    const result = parsed('version = 1\n[display]\naccidentals = "flats"\n');
    expect(result.problems).toEqual([]);
    expect(result.settings.chordSymbols).toBe('standard');
  });

  it('reports unknown keys and tables that are not tables', () => {
    const result = parsed(
      'version = 1\ncolour = "red"\ninstrument = 6\n[display]\nthme = "dark"\n',
    );
    expect(result.settings).toEqual(defaultSettings());
    expect(result.problems).toEqual([
      'display.thme is not a known setting',
      'instrument should be a table',
      'colour is not a known setting',
    ]);
  });

  it.each([
    ['not TOML', 'version = 1\n[display\n', /not valid TOML/],
    ['empty', '', /no version/],
    ['without a version', '[display]\ntheme = "dark"\n', /no version/],
    ['with a text version', 'version = "1"\n', /not a whole number/],
    ['from an older format', 'version = 0\n', /format 0 is no longer supported/],
    ['from a newer app', 'version = 2\n', /newer version of the app/],
  ])('refuses a file %s', (_, text, reason) => {
    const result = parseSettings(text);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toMatch(reason);
  });
});
