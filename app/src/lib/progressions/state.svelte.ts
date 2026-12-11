/**
 * The progression the Progressions page shows and edits (SPEC §5.12, ADR-71, ADR-83): a working
 * copy of a built-in or of one of the user's progressions, which the heading card changes (name,
 * time signature, key, mode, transpose) and Save writes to `progressions.toml`. The music is the
 * core's: transposing, the parallel key and the numerals come from there; this class only keeps
 * what is shown, what changed and where it came from.
 *
 * Which progression is shown is a setting (`progressions.id`, `progressions.built_in`), so the
 * page opens where it was left; the changes not yet saved are not kept over a restart.
 */
import { createContext } from 'svelte';
import type { Playhead } from '../audio';
import { instrumentTuning } from '../instrument/tuning';
import type { SettingsStore } from '../settings';
import type { UserFiles } from '../storage';
import {
  keyChords,
  keyInfo,
  parallelProgression,
  parseProgressions,
  transposeProgression,
  transposeProgressionTo,
  voiceLead,
  writeProgressions,
  type KeyMode,
  type ProgressionChordData,
  type ProgressionData,
  type VoiceLeading,
} from '../theory';
import type { UserCatalogs } from '../user-catalogs.svelte';

/** The time signatures the core reads (SPEC §4.5). */
export const TIME_SIGNATURES = ['4/4', '3/4', '6/8'] as const;

/** The modes a key can be in, in the order the picker lists them. */
export const KEY_MODES: readonly KeyMode[] = [
  'major',
  'minor',
  'dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'locrian',
  'harmonic-minor',
  'melodic-minor',
];

/** What a new progression starts as: an empty one in C major. */
export const NEW_PROGRESSION: Readonly<ProgressionData> = Object.freeze({
  id: '',
  name: 'New progression',
  key: 'C major',
  time: '4/4',
  chords: [],
});

/** The longest a chord may be, in beats (the core's limit). */
export const MAX_BEATS = 256;

/** The most edits undo remembers. */
const HISTORY = 200;

/** The beats in a bar of `time` (`6` for `6/8`): the number above the line. */
export function beatsPerBar(time: string): number {
  const beats = Number.parseInt(time, 10);
  return beats >= 1 ? beats : 4;
}

/** A shape as a progression stores it (ADR-86): frets lowest string first, null for a muted one. */
export type ChordShape = (number | null)[];

/** The progression without what only a built-in has (its group and tags). */
function plain(progression: ProgressionData): ProgressionData {
  const { id, name, key, time, chords } = $state.snapshot(progression);
  return { id, name, key, time, chords: structuredClone(chords) };
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * An id for `name` among the user's `taken` ids: lowercase kebab-case, `-2`, `-3` … if taken.
 * Names with no letter or digit become `progression`.
 */
export function progressionId(name: string, taken: readonly string[]): string {
  const stem =
    name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)
      .replace(/-+$/, '') || 'progression';
  let id = stem;
  for (let n = 2; taken.includes(id); n += 1) id = `${stem}-${n}`;
  return id;
}

export class ProgressionState {
  /** The working copy, or null while none is chosen. */
  draft = $state<ProgressionData | null>(null);
  /** The progression the draft was taken from; null for a new one that was never saved. */
  source = $state<{ id: string; builtIn: boolean } | null>(null);
  /** Why the last action failed, in the core's words; cleared by the next one. */
  problem = $state<string | null>(null);
  /** What the last import or export did. */
  notice = $state<string | null>(null);
  /**
   * The chosen chord: an index into `draft.chords`, null for none. The bars show it and the
   * suggestions, shapes and neck follow it (ADR-84).
   */
  chosen = $state<number | null>(null);

  // Playback (M13.3, ADR-87). The playback row sets these; the bars mark them, and the shapes and
  // the neck follow `playingChord`.
  /** Playback is running, from Play until Stop or the end of a play-once run. */
  playing = $state(false);
  /** The beat playing (from 0), or the count-in beat; null while stopped. */
  playhead = $state<Playhead | null>(null);
  /** The bars (1-based) that Loop "Bars" repeats. */
  loopBars = $state({ from: 1, to: 1 });
  /** The chord playing now: an index into `draft.chords`; null while stopped or counting in. */
  readonly playingChord = $derived.by((): number | null => {
    const head = this.playhead;
    if (!head || head.countIn || !this.draft) return null;
    let start = 0;
    for (const [i, chord] of this.draft.chords.entries()) {
      start += chord.beats;
      if (head.beat < start) return i;
    }
    return null;
  });

  /** The draft before each edit, oldest first, for undo; `future` holds what undo took back. */
  private past = $state.raw<string[]>([]);
  private future = $state.raw<string[]>([]);
  /** What the last edit was, so typing a name is one undo step rather than one per letter. */
  private last: string | null = null;

  /** The draft as it was chosen or saved, to tell whether it changed; null for a new one. */
  private base = $state<string | null>(null);

  constructor(
    private readonly settings: SettingsStore,
    private readonly catalogs: UserCatalogs,
  ) {}

  /** The draft has changes that were not saved (a new one always has). */
  readonly dirty = $derived(
    this.draft !== null &&
      (this.base === null || JSON.stringify($state.snapshot(this.draft)) !== this.base),
  );

  readonly canUndo = $derived(this.past.length > 0);
  readonly canRedo = $derived(this.future.length > 0);

  /** The draft's key as the core names it (`E♭ major`) and its mode. */
  readonly key = $derived(this.draft ? keyInfo(this.draft.key) : null);

  /** The tags of the draft: its built-in's; the user's progressions have none (ADR-83). */
  readonly tags = $derived.by(() => {
    const source = this.source;
    if (!source?.builtIn) return [];
    return (
      this.catalogs.progressionGroups
        .flatMap((group) => group.progressions)
        .find((p) => p.id === source.id)?.tags ?? []
    );
  });

  /**
   * The time signatures to offer: the usual ones, and the draft's own and the one it was chosen
   * with when they are others (the core reads any, `5/4`, `12/8`), so a move back is possible.
   */
  readonly times = $derived.by((): string[] => {
    const chosen = this.base ? (JSON.parse(this.base) as ProgressionData).time : undefined;
    const extra = [chosen, this.draft?.time].filter(
      (time, i, all): time is string =>
        time !== undefined && !TIME_SIGNATURES.some((t) => t === time) && all.indexOf(time) === i,
    );
    return [...TIME_SIGNATURES, ...extra];
  });

  /**
   * The shapes of the draft's chords, voice-led by the core on the current instrument, the
   * voicing constraints and the voice-leading settings (`[progressions]`, ADR-79, ADR-86); `led`
   * is null with no chords or when the core refuses (then `shapesProblem` says why).
   */
  private readonly leading = $derived.by(
    (): { led: VoiceLeading | null; problem: string | null } => {
      const draft = this.draft;
      if (!draft || draft.chords.length === 0) return { led: null, problem: null };
      // The user's tunings and chords can change under the shapes (ADR-24).
      void this.catalogs.revision;
      const { instrument, voicings, progressions } = this.settings.current;
      // A window that no longer fits the capo or the neck is left to the search.
      const fits = progressions.window > instrument.capo && progressions.window <= instrument.frets;
      try {
        const led = voiceLead(
          $state.snapshot(draft),
          instrumentTuning(instrument),
          instrument.frets,
          instrument.capo,
          {
            ...voicings,
            mode: progressions.voiceLeading,
            window: fits ? progressions.window : null,
          },
        );
        return { led, problem: null };
      } catch (error) {
        return { led: null, problem: message(error) };
      }
    },
  );

  /** The core's voice-leading result for the draft: shapes, locks and the change between them. */
  readonly led = $derived(this.leading.led);

  /** Why the shapes could not be chosen, in the core's words; null when they could. */
  readonly shapesProblem = $derived(this.leading.problem);

  /**
   * The one accessor for what is played: the current shape of every chord, frets lowest string
   * first with null for a muted string (the form `ProgressionChordData.shape` locks), or null
   * for a chord with no playable shape. Empty while the core gives none. Playback (M13.3) and
   * the neck (M13.6) read this; the mode behind it is `settings.progressions.voiceLeading`.
   */
  readonly shapes = $derived.by(
    (): (ChordShape | null)[] =>
      this.led?.chords.map((chord) =>
        chord.voicing ? chord.voicing.strings.map((string) => string?.fret ?? null) : null,
      ) ?? [],
  );

  /** Whether the draft is one of the user's saved progressions. */
  readonly isMine = $derived(this.source !== null && !this.source.builtIn);

  /** Shows the progression the settings name, if it still exists. Call once the files loaded. */
  restore(): void {
    const { id, builtIn } = this.settings.current.progressions;
    if (id) this.choose(id, builtIn, false);
  }

  private find(id: string, builtIn: boolean): ProgressionData | undefined {
    return builtIn
      ? this.catalogs.progressionGroups.flatMap((g) => g.progressions).find((p) => p.id === id)
      : this.catalogs.userProgressions.find((p) => p.id === id);
  }

  private show(progression: ProgressionData, source: ProgressionState['source']): void {
    this.draft = plain(progression);
    this.source = source;
    this.base = JSON.stringify(this.draft);
    this.problem = null;
    this.chosen = this.draft.chords.length > 0 ? 0 : null;
    this.forget();
  }

  /** Drops the undo history: what was edited belongs to a progression no longer shown. */
  private forget(): void {
    this.past = [];
    this.future = [];
    this.last = null;
  }

  private remember(): void {
    const { source } = this;
    const progressions = { id: source?.id ?? '', builtIn: source?.builtIn ?? true };
    this.settings.update({ progressions }).catch(() => {});
  }

  /** Shows the built-in or the user's progression `id`; false if there is no such one. */
  choose(id: string, builtIn: boolean, remember = true): boolean {
    const found = this.find(id, builtIn);
    if (!found) return false;
    this.show(found, { id, builtIn });
    this.notice = null;
    if (remember) this.remember();
    return true;
  }

  /** Starts an empty progression in C major; it is saved under its name. */
  startNew(): void {
    this.draft = plain(NEW_PROGRESSION);
    this.source = null;
    this.base = null;
    this.problem = null;
    this.notice = null;
    this.chosen = null;
    this.forget();
    this.remember();
  }

  /** Puts the draft away: the page shows no progression. */
  clear(): void {
    this.draft = null;
    this.source = null;
    this.base = null;
    this.problem = null;
    this.chosen = null;
    this.forget();
    this.remember();
  }

  /**
   * Keeps the draft as it is for undo before an edit changes it. `kind` names the edit: the same
   * kind twice in a row (typing a name) is one step. A new edit drops what was undone.
   */
  private record(kind: string | null = null): void {
    if (!this.draft) return;
    if (kind !== null && kind === this.last) return;
    this.last = kind;
    this.past = [...this.past, JSON.stringify($state.snapshot(this.draft))].slice(-HISTORY);
    this.future = [];
  }

  private applyJson(json: string): void {
    this.draft = JSON.parse(json) as ProgressionData;
    this.last = null;
    this.problem = null;
    const count = this.draft.chords.length;
    this.chosen = count === 0 ? null : Math.min(this.chosen ?? 0, count - 1);
  }

  /** Takes back the last edit of the draft; false if there is none. */
  undo(): boolean {
    const before = this.past.at(-1);
    if (!this.draft || before === undefined) return false;
    this.future = [...this.future, JSON.stringify($state.snapshot(this.draft))];
    this.past = this.past.slice(0, -1);
    this.applyJson(before);
    return true;
  }

  /** Does again what undo took back; false if there is nothing to do again. */
  redo(): boolean {
    const after = this.future.at(-1);
    if (!this.draft || after === undefined) return false;
    this.past = [...this.past, JSON.stringify($state.snapshot(this.draft))];
    this.future = this.future.slice(0, -1);
    this.applyJson(after);
    return true;
  }

  rename(name: string): void {
    if (!this.draft) return;
    this.record('rename');
    this.draft.name = name;
  }

  setTime(time: string): void {
    if (!this.draft) return;
    this.record();
    this.draft.time = time;
  }

  /** Moves the draft to the key `name` (`D♭ major`) of its mode; its numerals stay. */
  setKey(name: string): void {
    const draft = this.draft;
    if (!draft) return;
    this.problem = null;
    const moved = transposeProgressionTo($state.snapshot(draft), name.split(' ')[0]);
    if (moved) {
      this.record();
      this.draft = plain(moved);
    } else this.problem = `${name} needs more than a double sharp or flat.`;
  }

  /** Moves the draft to the parallel key of `mode`: the same tonic and degrees. */
  setMode(mode: KeyMode): void {
    const draft = this.draft;
    if (!draft) return;
    this.problem = null;
    const parallel = parallelProgression($state.snapshot(draft), mode);
    if (parallel) {
      this.record();
      this.draft = plain(parallel);
    } else this.problem = `The ${mode} key on this tonic needs more than a double sharp or flat.`;
  }

  /** Transposes the draft by `semitones`; the key takes the name with fewer accidentals. */
  transpose(semitones: number): void {
    if (!this.draft) return;
    this.problem = null;
    const moved = transposeProgression($state.snapshot(this.draft), semitones);
    this.record();
    this.draft = plain(moved);
  }

  /** Chooses chord `index` (clamped to the chords there are); null chooses none. */
  select(index: number | null): void {
    const count = this.draft?.chords.length ?? 0;
    this.chosen = index === null || count === 0 ? null : Math.max(0, Math.min(index, count - 1));
  }

  /** Moves the chord at `from` to place `to`; it stays chosen. False if nothing moved. */
  moveChord(from: number, to: number): boolean {
    const chords = this.draft?.chords;
    if (!chords || !chords[from] || to < 0 || to >= chords.length || to === from) return false;
    this.record();
    const [chord] = chords.splice(from, 1);
    chords.splice(to, 0, chord);
    this.chosen = to;
    return true;
  }

  /**
   * Sets the length of chord `index` in beats, within 1 to `MAX_BEATS`. False if unchanged.
   * While an edge is dragged (`drag`) the steps are one undo step; `endDrag` ends it.
   */
  setBeats(index: number, beats: number, drag = false): boolean {
    const chord = this.draft?.chords[index];
    const next = Math.max(1, Math.min(MAX_BEATS, Math.round(beats)));
    if (!chord || next === chord.beats) return false;
    this.record(drag ? 'drag' : null);
    chord.beats = next;
    return true;
  }

  /** Ends a drag of a chord's edge: the next one is an undo step of its own. */
  endDrag(): void {
    this.last = null;
  }

  /**
   * Inserts a copy of chord `index` after it, `beats` long (its own length by default), and
   * chooses the copy. False if there is no such chord.
   */
  duplicateChord(index: number, beats?: number): boolean {
    const chords = this.draft?.chords;
    const chord = chords?.[index];
    if (!chords || !chord) return false;
    this.record();
    const copy = structuredClone($state.snapshot(chord));
    if (beats !== undefined) copy.beats = Math.max(1, Math.min(MAX_BEATS, Math.round(beats)));
    chords.splice(index + 1, 0, copy);
    this.chosen = index + 1;
    return true;
  }

  /**
   * Adds a bar: a copy of the chosen chord (or the last) one bar long, after it. In an empty
   * progression it is the tonic chord of the key as the core builds it (a triad), so a new
   * progression can be started here until the palette (M13.4) exists.
   */
  addBar(): boolean {
    const draft = this.draft;
    if (!draft) return false;
    const bar = beatsPerBar(draft.time);
    if (draft.chords.length > 0) {
      return this.duplicateChord(this.chosen ?? draft.chords.length - 1, bar);
    }
    const tonic = keyChords(draft.key, 'triads')[0]?.chordId;
    if (!tonic) return false;
    this.record();
    draft.chords.push({ root: '1', chord: tonic, beats: bar });
    this.chosen = 0;
    return true;
  }

  /**
   * Locks chord `index` to `shape` (frets lowest string first): the other chords' shapes are
   * chosen around it, and it is kept when the progression is saved. False if there is no such
   * chord or it already has this shape locked.
   */
  lockShape(index: number, shape: ChordShape): boolean {
    const chord = this.draft?.chords[index];
    if (!chord) return false;
    if (chord.shape && chord.shape.join() === shape.join()) return false;
    this.record();
    chord.shape = [...shape];
    return true;
  }

  /** Takes the lock off chord `index`; its shape is chosen with the others again. */
  unlockShape(index: number): boolean {
    const chord = this.draft?.chords[index];
    if (!chord || !chord.shape) return false;
    this.record();
    delete chord.shape;
    return true;
  }

  /**
   * Inserts `chord` after the chosen chord (at the start of an empty progression) and chooses
   * it: the one path the palette and the suggestions add chords by. `chord` is a
   * `ProgressionChordData` as the core gives it; it is copied. False if there is no draft.
   */
  insertAfter(chord: ProgressionChordData): boolean {
    const list = this.draft?.chords;
    if (!list) return false;
    this.record();
    const place = Math.min(list.length, (this.chosen ?? list.length - 1) + 1);
    list.splice(place, 0, structuredClone($state.snapshot(chord)));
    this.chosen = place;
    return true;
  }

  /**
   * Replaces chord `index` with `chords` (one, or two for a split into ii–V) and chooses the
   * first of them. False if there is no such chord or nothing to put in its place.
   */
  replaceChord(index: number, chords: readonly ProgressionChordData[]): boolean {
    const list = this.draft?.chords;
    if (!list?.[index] || chords.length === 0) return false;
    this.record();
    list.splice(index, 1, ...chords.map((chord) => structuredClone($state.snapshot(chord))));
    this.chosen = index;
    return true;
  }

  /** Removes chord `index`; the next one (or the last) is chosen. False if there is none. */
  removeChord(index: number): boolean {
    const chords = this.draft?.chords;
    if (!chords?.[index]) return false;
    this.record();
    chords.splice(index, 1);
    this.chosen = chords.length === 0 ? null : Math.min(index, chords.length - 1);
    return true;
  }

  /**
   * Saves the draft as one of the user's progressions: one of theirs keeps its id, a built-in
   * or a new one becomes a new progression named like it. Sets `problem` and changes nothing
   * if the core or the storage refuses.
   */
  async save(): Promise<void> {
    const draft = this.draft;
    if (!draft) return;
    this.problem = null;
    const mine = this.catalogs.userProgressions;
    const keep = this.isMine ? this.source?.id : undefined;
    const id =
      keep ??
      progressionId(
        draft.name,
        mine.map((p) => p.id),
      );
    const saved: ProgressionData = { ...plain(draft), id };
    const next = keep ? mine.map((p) => (p.id === keep ? saved : p)) : [...mine, saved];
    try {
      await this.catalogs.saveUserProgressions(next);
    } catch (error) {
      this.problem = message(error);
      return;
    }
    this.show(saved, { id, builtIn: false });
    this.remember();
  }

  /** Deletes the draft from the user's progressions (or just drops a new one). */
  async remove(): Promise<void> {
    if (!this.source) return this.clear();
    if (!this.isMine) return;
    const { id } = this.source;
    this.problem = null;
    try {
      await this.catalogs.saveUserProgressions(
        this.catalogs.userProgressions.filter((p) => p.id !== id),
      );
    } catch (error) {
      this.problem = message(error);
      return;
    }
    this.clear();
  }

  /**
   * Adds the progressions of a `progressions.toml` the user picks to their own, under a new id
   * where one is taken; says what was added, skipped and why in `notice` or `problem`.
   */
  async importFile(files: UserFiles): Promise<void> {
    this.problem = null;
    this.notice = null;
    try {
      const picked = await files.open();
      if (!picked) return;
      const report = parseProgressions(picked.content);
      if (report.error) {
        this.problem = `${picked.fileName} could not be used: ${report.error}`;
        return;
      }
      const taken = this.catalogs.userProgressions.map((p) => p.id);
      const added = report.progressions.map((p) => {
        const id = progressionId(p.id, taken);
        taken.push(id);
        return { ...p, id };
      });
      if (added.length === 0) {
        this.problem = `${picked.fileName} has no progressions to import.`;
        return;
      }
      await this.catalogs.saveUserProgressions([...this.catalogs.userProgressions, ...added]);
      const skipped = report.warnings.length;
      this.notice =
        `Imported ${added.length} ${added.length === 1 ? 'progression' : 'progressions'} from ` +
        `${picked.fileName}` +
        (skipped > 0 ? `; ${skipped} ${skipped === 1 ? 'problem' : 'problems'} in the file` : '') +
        '.';
    } catch (error) {
      this.problem = `Could not import: ${message(error)}`;
    }
  }

  /** Saves the user's progressions as a `progressions.toml` the user picks the place of. */
  async exportFile(files: UserFiles): Promise<void> {
    this.problem = null;
    this.notice = null;
    try {
      const content = writeProgressions($state.snapshot(this.catalogs.userProgressions));
      const saved = await files.save({
        suggestedName: 'progressions.toml',
        format: 'toml',
        content,
      });
      if (saved) this.notice = 'Exported progressions.toml.';
    } catch (error) {
      this.problem = `Could not export: ${message(error)}`;
    }
  }
}

/** `getProgressionState()` in any component below `App`; `App` calls `setProgressionState()`. */
export const [getProgressionState, setProgressionState] = createContext<ProgressionState>();
