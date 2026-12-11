// The theory core, compiled to WASM from crates/theory-wasm by `pnpm wasm` (ADR-2, ADR-14).
// Components import theory functions from here, never from ./wasm directly.
import init from './wasm/theory_wasm.js';

export { version } from './wasm/theory_wasm.js';

// Notes and intervals (crates/theory-wasm/src/notes.rs). Inputs accept ASCII and Unicode
// (`Db`, `D♭`); outputs are Unicode, for display. Invalid input throws an Error.
export type { Accidentals, NoteParts } from './wasm/theory_wasm.js';
export {
  formatInterval,
  formatNote,
  formatNoteName,
  intervalLabel,
  intervalSemitones,
  noteFromParts,
  noteParts,
  parseNote,
  pitchClassOf,
  spellPitchClass,
} from './wasm/theory_wasm.js';

// Keys and spelling by key, for the Progressions and Circle pages only (ADR-72, ADR-75): a key
// is passed by name (`Eb major`, `D Dorian`); its degrees take consecutive letters, other notes
// and chords are named from their place in the key. The sharp/flat preference is only the
// fallback past a double sharp or flat, which `SpelledNote.fallback` flags.
export type {
  ChordPlace,
  KeyInfo,
  KeyMode,
  KeySignature,
  SpelledNote,
} from './wasm/theory_wasm.js';
export {
  keyInfo,
  listKeys,
  parallelKey,
  relativeKey,
  spellChordInKey,
  spellInKey,
} from './wasm/theory_wasm.js';

// Key relationships for the circle of fifths (crates/theory-wasm/src/keys.rs, ADR-77): the
// circle's keys, related keys, a mode's parent key, and a key's chords, pivot chords,
// secondary dominants and borrowed chords, spelled by key, with numerals and chord ids from the
// current chord catalog.
export type {
  KeyChord,
  KeyChordTone,
  KeyRelation,
  PivotChord,
  RelatedKey,
} from './wasm/theory_wasm.js';
export {
  borrowedChords,
  borrowedFrom,
  circleOfFifths,
  circlePlace,
  keyChords,
  parentKey,
  pivotChords,
  relatedKeys,
  secondaryDominants,
} from './wasm/theory_wasm.js';

// User catalog files (crates/theory-wasm/src/user_files.rs, ADR-23). Scales, chords and tunings
// load the same way: `setUserScales(toml)` / `setUserChords(toml)` / `setUserTunings(toml)`
// replace the user items in the
// current catalog and return a UserFileReport (0-based `item`, null for the whole file; a bad
// file never throws). Call them at start and after each change to the user file.
export type { UserFileError, UserFileReport } from './wasm/theory_wasm.js';

// Scale catalog (crates/theory-wasm/src/scales.rs): the built-ins, with the user scales last
// passed to setUserScales merged over them. Intervals and note names are Unicode.
// `writeScales` turns user scales into the text of `scales.toml` (checked by the core, which
// also refuses a duplicate id or name) and `newScaleId` makes the id of a new one (ADR-26).
export type { ScaleFamily, ScaleInfo, ScaleInput, ScaleNote } from './wasm/theory_wasm.js';
export {
  getScale,
  listScales,
  newScaleId,
  scaleNotes,
  setUserScales,
  writeScales,
} from './wasm/theory_wasm.js';

// Chord catalog (crates/theory-wasm/src/chords.rs): the built-ins, with the user chords last
// passed to setUserChords merged over them, same report as scales. Intervals and note names are
// Unicode; the suffixes (`symbol`, `aliases`, `jazzSymbol`) are stored as written, ASCII.
// `writeChords` turns user chords into the text of `chords.toml` (checked by the core, which
// also refuses a duplicate id, name or suffix, and a suffix it can't read back), `newChordId`
// makes the id of a new one and `chordIntervalLabels` names the intervals the editor offers
// (ADR-36).
export type { ChordFamily, ChordInfo, ChordInput, ChordNote } from './wasm/theory_wasm.js';
export {
  chordIntervalLabels,
  chordNotes,
  getChord,
  listChords,
  newChordId,
  setUserChords,
  writeChords,
} from './wasm/theory_wasm.js';

// Chord symbols (crates/theory-wasm/src/symbols.rs, SPEC §4.4): `parseChordSymbol` reads typed
// text against the current chord catalog and never throws (`ok: false` carries the position of
// the first unreadable character); `formatChordSymbol` is the one place symbols become display
// text, in the 'standard' or 'jazz' style. Bass notes are printed as given.
export type { ChordSymbolResult, SymbolStyle } from './wasm/theory_wasm.js';
export { formatChordSymbol, parseChordSymbol } from './wasm/theory_wasm.js';

// Harmonize (crates/theory-wasm/src/harmonize.rs): the chord on every degree of a scale, from
// the current scale and chord catalogs. Returns the spelled root, the catalog chord id (null
// where no chord forms), the stacked tones and the Roman numeral in parts. Chord symbols are
// written from the chord id (M2.2), not here.
export type {
  HarmonizedChord,
  HarmonizedDegree,
  RomanNumeralParts,
  Stacking,
} from './wasm/theory_wasm.js';
export { harmonizeScale } from './wasm/theory_wasm.js';

// Progressions (crates/theory-wasm/src/progressions.rs, ADR-71, ADR-76): a progression is a
// `ProgressionData` in the shape of a `[[progression]]` of `progressions.toml`, its key, roots and
// basses as text the core reads (`Eb major`, `5/2` for V/ii, `b6`, `Eb`). `parseProgressions` and
// `writeProgressions` read and write that file (a bad file never throws: `error` is set);
// `progressionView` gives each chord's numeral, Nashville number and symbol, spelled by key;
// `transposeProgression`, `transposeProgressionTo` and `parallelProgression` return a changed
// copy. `parseNumeral` / `parseNashville` read typed text against the current chord catalog and
// never throw (`ok: false` carries the position of the bad part).
export type {
  NashvilleResult,
  NumeralResult,
  ProgressionChordData,
  ProgressionChordView,
  ProgressionData,
  ProgressionsReport,
  ProgressionView,
  ProgressionWarning,
} from './wasm/theory_wasm.js';
export {
  formatNashville,
  formatNumeral,
  parallelProgression,
  parseNashville,
  parseNumeral,
  parseProgressions,
  progressionView,
  transposeProgression,
  transposeProgressionTo,
  writeProgressions,
} from './wasm/theory_wasm.js';

// The built-in progressions (crates/theory/data/progressions.toml, ADR-78) by group, with the
// user's `progressions.toml` beside them: `progressionCatalog(userToml?)` never throws for a bad
// file. A built-in is a `ProgressionData` with its group and mood tags.
export type {
  BuiltinProgressionData,
  ProgressionCatalogData,
  ProgressionGroupData,
} from './wasm/theory_wasm.js';
export { progressionCatalog } from './wasm/theory_wasm.js';

// Harmonic analysis (crates/theory-wasm/src/progressions/analysis.rs, ADR-80):
// `analyzeProgression` gives each chord's function (T, S, D or none), the place it is heard at
// (D7 in C major as V7/V) and why it is outside the key, and the cadences and patterns with
// the chords and bars they span. `keysThatFit` ranks the major and minor keys for chords typed
// as symbols by how many are diatonic.
export type {
  ChordAnalysis,
  HarmonicFunction,
  KeyFit,
  OutsideKey,
  ProgressionAnalysis,
  ProgressionPattern,
  ProgressionPatternKind,
} from './wasm/theory_wasm.js';
export { analyzeProgression, keysThatFit } from './wasm/theory_wasm.js';

// Suggestions (crates/theory-wasm/src/progressions/suggest.rs, ADR-81): for chord `index` of a
// `ProgressionData`, read as the analysis hears it, `chordSubstitutes` gives what can replace it
// and `nextChords` what tends to follow, each with its reason, an optional mood tag and the
// cadences and patterns it makes; suggested chords come as `ProgressionChordData` at the analysed
// place. `chordScales` ranks the scales to play over it (Mixolydian for V7). The rules are
// crates/theory/data/progression-rules.toml.
export type {
  ChordScaleSuggestion,
  ChordSubstitute,
  NextChordSuggestion,
  SubstituteKind,
  SuggestedChord,
} from './wasm/theory_wasm.js';
export { chordScales, chordSubstitutes, nextChords } from './wasm/theory_wasm.js';

// Reverse lookup and the scale finder (crates/theory-wasm/src/lookup.rs, ADR-31): clicked
// pitch classes (0 … 11) plus an optional bass note give ranked chords (slash chords and
// omitted 5ths included) and the scales/modes that contain them. They search the current
// chord and scale catalogs, user items included. Results hold ids, spelled names and the
// numbers the ranking used, not display strings: chord symbols come from the symbol formatter.
export type { ChordLookupMatch, ScaleLookupMatch } from './wasm/theory_wasm.js';
export { findScales, lookupChords } from './wasm/theory_wasm.js';

// Tunings and the fretboard mapping (crates/theory-wasm/src/fretboard.rs): the built-ins,
// with the user tunings last passed to setUserTunings on top. Tunings list MIDI notes lowest
// string first; positions use the fretboard's coordinates (string 1 = highest, absolute
// frets, ADR-18), so they pass straight to the Fretboard component. `writeTunings` turns
// tunings into the text of `tunings.toml` (checked by the core) and `newTuningId` makes the id
// of a new user tuning (ADR-24).
export type { NotePosition, Tuning } from './wasm/theory_wasm.js';
export {
  fretboardPositions,
  getTuning,
  listTunings,
  newTuningId,
  setUserTunings,
  writeTunings,
} from './wasm/theory_wasm.js';

// Scale positions (crates/theory-wasm/src/positions.rs): a fret window and 3-notes-per-string
// patterns, for a tuning and a scale given as pitch classes plus root. Positions use the
// fretboard's coordinates and come in tab order: lowest string first, then by fret.
// The finger functions take one such position's notes back and give the finger of each, or null
// (ADR-62).
export type { NoteFinger, ScalePattern } from './wasm/theory_wasm.js';
export {
  fretWindow,
  fretWindowFingers,
  threeNotesPerString,
  threeNotesPerStringFingers,
} from './wasm/theory_wasm.js';

// Chord voicings (crates/theory-wasm/src/voicings.rs, ADR-35): playable shapes of a catalog
// chord on any tuning, best first. Takes the neck as fretboardPositions does plus a chord id
// and root pitch class; `strings` come lowest string first (`x32010`), null for a muted one.
export type {
  ChordVoicing,
  VoicedString,
  VoicingBarre,
  VoicingOptions,
} from './wasm/theory_wasm.js';
export { chordVoicings } from './wasm/theory_wasm.js';

// Voice leading (crates/theory-wasm/src/voice_leading.rs, ADR-79): one shape per chord of a
// `ProgressionData` on the neck, chosen by how it follows the last (Smoothest, Stay in position,
// Open shapes, As chosen). Locked shapes stay; each chord carries the change from the one before
// (notes kept, strings held, frets moved).
export type {
  VoiceLedChord,
  VoiceLeading,
  VoiceLeadingMode,
  VoiceLeadingOptions,
  VoiceLeadingStep,
} from './wasm/theory_wasm.js';
export { voiceLead } from './wasm/theory_wasm.js';

// The capo helper (crates/theory-wasm/src/progressions/capo.rs, ADR-82): every capo fret from 0
// to 7 for a `ProgressionData`, best first, with the shapes voice-led in Open shapes mode and
// named as played in the key a capo's semitones lower ("Capo 3: C–G–Am–F shapes").
export type { CapoOption } from './wasm/theory_wasm.js';
export { capoOptions } from './wasm/theory_wasm.js';

// Mood tags (crates/theory-wasm/src/tags.rs, ADR-39, docs/tag-rules.md): derived from a scale's
// or chord's intervals by weighted rules, so user scales and chords get them too. `scaleTags` /
// `chordTags` look the id up in the current catalogs. `setUserTagRules(toml)` merges a user
// rules file over the built-in rules and returns a TagRulesReport (a bad file never throws; an
// empty string clears it).
export type { TagInfo, TagRuleError, TagRulesReport } from './wasm/theory_wasm.js';
export { chordTags, listTags, scaleTags, setUserTagRules } from './wasm/theory_wasm.js';

let ready: Promise<void> | undefined;

/**
 * Loads the WASM module. Call once before using any theory function; later calls return the
 * same promise. In the browser and in Tauri the module is fetched next to the bundle; tests
 * pass the module bytes instead.
 */
export function initTheory(wasm?: BufferSource): Promise<void> {
  ready ??= init(wasm ? { module_or_path: wasm } : undefined).then(() => undefined);
  return ready;
}
