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
import type { SettingsStore } from '../settings';
import type { UserFiles } from '../storage';
import {
  keyInfo,
  parallelProgression,
  parseProgressions,
  transposeProgression,
  transposeProgressionTo,
  writeProgressions,
  type KeyMode,
  type ProgressionData,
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
    this.remember();
  }

  /** Puts the draft away: the page shows no progression. */
  clear(): void {
    this.draft = null;
    this.source = null;
    this.base = null;
    this.problem = null;
    this.remember();
  }

  rename(name: string): void {
    if (this.draft) this.draft.name = name;
  }

  setTime(time: string): void {
    if (this.draft) this.draft.time = time;
  }

  /** Moves the draft to the key `name` (`D♭ major`) of its mode; its numerals stay. */
  setKey(name: string): void {
    const draft = this.draft;
    if (!draft) return;
    this.problem = null;
    const moved = transposeProgressionTo($state.snapshot(draft), name.split(' ')[0]);
    if (moved) this.draft = plain(moved);
    else this.problem = `${name} needs more than a double sharp or flat.`;
  }

  /** Moves the draft to the parallel key of `mode`: the same tonic and degrees. */
  setMode(mode: KeyMode): void {
    const draft = this.draft;
    if (!draft) return;
    this.problem = null;
    const parallel = parallelProgression($state.snapshot(draft), mode);
    if (parallel) this.draft = plain(parallel);
    else this.problem = `The ${mode} key on this tonic needs more than a double sharp or flat.`;
  }

  /** Transposes the draft by `semitones`; the key takes the name with fewer accidentals. */
  transpose(semitones: number): void {
    if (!this.draft) return;
    this.problem = null;
    this.draft = plain(transposeProgression($state.snapshot(this.draft), semitones));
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
