//! Progressions (`theory::progressions`, `theory::numerals`, ADR-71, ADR-76).
//!
//! A progression crosses the boundary as a `ProgressionData` object in the shape of a
//! `[[progression]]` of `progressions.toml`: the key, time signature, roots and basses as text
//! (`Eb major`, `4/4`, `5/2`, `b6`, `Eb`), read by the core. Display text (numerals, Nashville
//! numbers, symbols, note names) is Unicode; the data the app keeps is ASCII, as in the file.
//! Numerals and Nashville numbers are read against the current chord catalog, user chords
//! included. Parsing typed text and reading the file never throw; bad data passed in does.
//!
//! Later M12 items add their own functions here (built-ins, analysis, voice leading).

mod analysis;
mod capo;
mod suggest;

pub use analysis::{analyze_progression, keys_that_fit_js};
pub use capo::capo_options_js;
pub use suggest::{chord_scales_js, chord_substitutes, next_chords_js};

use serde::{Deserialize, Serialize};
use theory::progressions::ProgressionCatalog;
use theory::{
    ChordBass, ChordRoot, Glyphs, Key, NashvilleNumber, Numeral, NumeralError, Progression,
    ProgressionChord, Spelled, TimeSignature, parse_progressions, progressions::parse_shape,
    write_progressions,
};
use wasm_bindgen::prelude::*;

use crate::chords::with_catalog;
use crate::notes::{Accidentals, KeyMode};
use crate::symbols::SymbolStyle;
use crate::user_files::to_js;

#[wasm_bindgen(typescript_custom_section)]
const TYPES: &'static str = r#"
/**
 * One chord of a progression, as a `[[progression.chord]]` of `progressions.toml`.
 * Text may be ASCII or Unicode when passed in; results are ASCII.
 */
export interface ProgressionChordData {
  /**
   * The root: a degree of the key (`1`, `b6`: the key's own degrees, so `b6` is A♭ in C major),
   * a secondary chord (`5/2`: the 5 of the major scale on degree 2, V/ii), a tritone
   * substitute (`sub` for subV, `sub/2` for subV/ii), or a note name (`Eb`), which doesn't
   * move with the key's degrees.
   */
  root: string;
  /** The id of the catalog chord: `maj7`, `dom7`, a user chord's id. */
  chord: string;
  /** 1 to 256 beats of the time signature. */
  beats: number;
  /** The bass of a slash chord: a degree (`3`, `b7`) or a note name; absent or null for none. */
  bass?: string | null;
  /** A locked shape: frets from the lowest string, null for a muted one; absent or null for none. */
  shape?: (number | null)[] | null;
}

/** A progression, as a `[[progression]]` of `progressions.toml`. */
export interface ProgressionData {
  /** Lowercase kebab-case, unique among the user's progressions. */
  id: string;
  name: string;
  /** `C major`, `Eb minor`, `D Dorian`. */
  key: string;
  /** `4/4`, `6/8`. */
  time: string;
  chords: ProgressionChordData[];
}

/** Something in `progressions.toml` that was dropped or replaced by its default. */
export interface ProgressionWarning {
  /** 0-based `[[progression]]`, or null for the file as a whole. */
  progression: number | null;
  id: string | null;
  /** 0-based chord within the progression, if the warning is about one. */
  chord: number | null;
  /** The full message, numbered from 1 as in the file: `progression 2 ("blues"), chord 3: …`. */
  message: string;
}

/** What `parseProgressions` read. */
export interface ProgressionsReport {
  progressions: ProgressionData[];
  warnings: ProgressionWarning[];
  /** Why the file can't be used at all (not TOML, no or an unknown version); null if it can. */
  error: string | null;
}

/** A chord of a progression as shown. */
export interface ProgressionChordView {
  /** The beat the chord starts on, from 0. */
  start: number;
  beats: number;
  /** The Roman numeral, `V7/vi`; null if the catalog has no such chord. */
  numeral: string | null;
  /** The Nashville number, `3⁷`; null if the catalog has no such chord. */
  nashville: string | null;
  /** The chord symbol spelled by key, `E7`; null if the catalog has no such chord. */
  symbol: string | null;
  root: SpelledNote;
  bass: SpelledNote | null;
}

/** A progression as shown. */
export interface ProgressionView {
  /** Bars the chords fill; a last bar that is not full counts. */
  bars: number;
  totalBeats: number;
  chords: ProgressionChordView[];
}

/** The result of `parseNumeral`. */
export type NumeralResult =
  | {
      ok: true;
      /** The root as `ProgressionChordData.root` writes it: `5/6` for V7/vi. */
      root: string;
      chordId: string;
    }
  | {
      ok: false;
      /** 0-based index (in characters) of the first character of the part that could not be read. */
      position: number;
      /** What is wrong, naming the part. */
      message: string;
    };

/** The result of `parseNashville`. */
export type NashvilleResult =
  | {
      ok: true;
      /** The root's degree, as `ProgressionChordData.root` writes it: `b7`. */
      root: string;
      chordId: string;
      /** The bass's degree; absent without a slash. */
      bass?: string;
    }
  | {
      ok: false;
      position: number;
      message: string;
    };
"#;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(typescript_type = "ProgressionData")]
    pub type ProgressionDataValue;
    #[wasm_bindgen(typescript_type = "ProgressionData[]")]
    pub type ProgressionDataList;
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ChordRecord {
    root: String,
    chord: String,
    beats: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    bass: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    shape: Option<Vec<Option<u32>>>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProgressionRecord {
    id: String,
    name: String,
    key: String,
    time: String,
    chords: Vec<ChordRecord>,
}

impl From<&Progression> for ProgressionRecord {
    fn from(progression: &Progression) -> Self {
        Self {
            id: progression.id.clone(),
            name: progression.name.clone(),
            key: progression.key.to_string(),
            time: progression.time.to_string(),
            chords: progression
                .chords
                .iter()
                .map(|chord| ChordRecord {
                    root: chord.root.to_string(),
                    chord: chord.chord_id.clone(),
                    beats: u32::from(chord.beats),
                    bass: chord.bass.map(|bass| bass.to_string()),
                    shape: chord
                        .shape
                        .as_ref()
                        .map(|shape| shape.iter().map(|fret| fret.map(u32::from)).collect()),
                })
                .collect(),
        }
    }
}

impl ProgressionRecord {
    /// The progression, or why a value can't be read.
    fn into_progression(self) -> Result<Progression, JsError> {
        let key: Key = self.key.parse()?;
        let time: TimeSignature = self.time.parse()?;
        let chords = self
            .chords
            .into_iter()
            .enumerate()
            .map(|(index, chord)| {
                let at = |error: String| JsError::new(&format!("chord {}: {error}", index + 1));
                let root: ChordRoot = chord.root.parse().map_err(|e| at(format!("{e}")))?;
                let beats = u16::try_from(chord.beats)
                    .map_err(|_| at(format!("{} beats is too long", chord.beats)))?;
                let bass = chord
                    .bass
                    .map(|bass| bass.parse::<ChordBass>())
                    .transpose()
                    .map_err(|e| at(format!("{e}")))?;
                let shape = chord
                    .shape
                    .map(|shape| {
                        let text = shape
                            .iter()
                            .map(|fret| fret.map_or_else(|| "x".to_owned(), |f| f.to_string()))
                            .collect::<Vec<_>>()
                            .join(",");
                        parse_shape(&text)
                    })
                    .transpose()
                    .map_err(|e| at(format!("{e}")))?;
                Ok(ProgressionChord {
                    root,
                    chord_id: chord.chord,
                    beats,
                    bass,
                    shape,
                })
            })
            .collect::<Result<_, JsError>>()?;
        Ok(Progression {
            id: self.id,
            name: self.name,
            key,
            time,
            chords,
        })
    }
}

pub(crate) fn progression_arg(value: JsValue) -> Result<Progression, JsError> {
    let record: ProgressionRecord = serde_wasm_bindgen::from_value(value)
        .map_err(|err| JsError::new(&format!("not a progression: {err}")))?;
    record.into_progression()
}

fn progression_js(progression: &Progression) -> Result<JsValue, JsError> {
    to_js(&ProgressionRecord::from(progression))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct WarningRecord {
    progression: Option<usize>,
    id: Option<String>,
    chord: Option<usize>,
    message: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ReportRecord {
    progressions: Vec<ProgressionRecord>,
    warnings: Vec<WarningRecord>,
    error: Option<String>,
}

/// Reads the text of `progressions.toml`. Never throws: a file that can't be used at all has
/// `error` set and no progressions; bad values and items are in `warnings`.
#[wasm_bindgen(js_name = parseProgressions, unchecked_return_type = "ProgressionsReport")]
pub fn parse_progressions_js(toml: &str) -> Result<JsValue, JsError> {
    let report = match parse_progressions(toml) {
        Ok(parsed) => ReportRecord {
            progressions: parsed.progressions.iter().map(Into::into).collect(),
            warnings: parsed
                .warnings
                .iter()
                .map(|warning| WarningRecord {
                    progression: warning.progression,
                    id: warning.id.clone(),
                    chord: warning.chord,
                    message: warning.to_string(),
                })
                .collect(),
            error: None,
        },
        Err(error) => ReportRecord {
            progressions: Vec::new(),
            warnings: Vec::new(),
            error: Some(error.to_string()),
        },
    };
    to_js(&report)
}

/// The text of `progressions.toml` for `progressions`. Throws if one can't be read or would
/// not read back as it is (a bad or duplicate id, a blank name, a bad key, root or shape).
#[wasm_bindgen(js_name = writeProgressions)]
pub fn write_progressions_js(progressions: ProgressionDataList) -> Result<String, JsError> {
    let records: Vec<ProgressionRecord> = serde_wasm_bindgen::from_value(progressions.into())
        .map_err(|err| JsError::new(&format!("not a list of progressions: {err}")))?;
    let progressions = records
        .into_iter()
        .map(ProgressionRecord::into_progression)
        .collect::<Result<Vec<_>, _>>()?;
    Ok(write_progressions(&progressions)?)
}

#[derive(Serialize)]
struct SpelledRecord {
    name: String,
    fallback: bool,
}

impl From<Spelled> for SpelledRecord {
    fn from(note: Spelled) -> Self {
        Self {
            name: note.name.format(Glyphs::Unicode),
            fallback: note.fallback,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ChordView {
    start: u32,
    beats: u16,
    numeral: Option<String>,
    nashville: Option<String>,
    symbol: Option<String>,
    root: SpelledRecord,
    bass: Option<SpelledRecord>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProgressionView {
    bars: u32,
    total_beats: u32,
    chords: Vec<ChordView>,
}

/// Every chord of `progression` as shown: its start, numeral, Nashville number and symbol
/// (in `style`), spelled by key with `accidentals` as the fallback (ADR-72).
#[wasm_bindgen(js_name = progressionView, unchecked_return_type = "ProgressionView")]
pub fn progression_view(
    progression: ProgressionDataValue,
    accidentals: Accidentals,
    style: SymbolStyle,
) -> Result<JsValue, JsError> {
    let progression = progression_arg(progression.into())?;
    let accidentals = accidentals.try_into()?;
    let style = style.try_into()?;
    let key = progression.key;
    let chords = with_catalog(|catalog| {
        progression
            .chords
            .iter()
            .zip(progression.starts())
            .map(|(chord, start)| ChordView {
                start,
                beats: chord.beats,
                numeral: chord
                    .numeral(key)
                    .format(key.mode(), catalog, Glyphs::Unicode),
                nashville: chord.nashville(key).format(catalog, Glyphs::Unicode),
                symbol: chord.symbol(key, catalog, accidentals, style),
                root: chord.root_name(key, accidentals).into(),
                bass: chord.bass_name(key, accidentals).map(Into::into),
            })
            .collect()
    });
    to_js(&ProgressionView {
        bars: progression.bar_count(),
        total_beats: progression.total_beats(),
        chords,
    })
}

/// `progression` moved `semitones` up (down if negative), in the key with fewer sharps or
/// flats on the new tonic. Places stay, notes move; locked shapes are dropped.
#[wasm_bindgen(js_name = transposeProgression, unchecked_return_type = "ProgressionData")]
pub fn transpose_progression(
    progression: ProgressionDataValue,
    semitones: i32,
) -> Result<JsValue, JsError> {
    progression_js(&progression_arg(progression.into())?.transposed(semitones))
}

/// `progression` moved to the key of its mode on `tonic` (a note name, keeping its spelling),
/// or `undefined` if that key would need more than a double sharp or flat.
#[wasm_bindgen(
    js_name = transposeProgressionTo,
    unchecked_return_type = "ProgressionData | undefined"
)]
pub fn transpose_progression_to(
    progression: ProgressionDataValue,
    tonic: &str,
) -> Result<JsValue, JsError> {
    match progression_arg(progression.into())?.transposed_to(tonic.parse()?) {
        Some(moved) => progression_js(&moved),
        None => Ok(JsValue::UNDEFINED),
    }
}

/// `progression` in the parallel key of `mode`, keeping degrees: the key's own chords become
/// the new key's, raised and lowered degrees keep their pitch. `undefined` if that key would
/// need more than a double sharp or flat.
#[wasm_bindgen(
    js_name = parallelProgression,
    unchecked_return_type = "ProgressionData | undefined"
)]
pub fn parallel_progression(
    progression: ProgressionDataValue,
    mode: KeyMode,
) -> Result<JsValue, JsError> {
    let progression = progression_arg(progression.into())?;
    let mode = mode.try_into()?;
    match with_catalog(|catalog| progression.with_parallel(mode, catalog)) {
        Some(parallel) => progression_js(&parallel),
        None => Ok(JsValue::UNDEFINED),
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ParseResult {
    ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    root: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    chord_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    bass: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    position: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    message: Option<String>,
}

impl ParseResult {
    fn found(root: ChordRoot, chord_id: String, bass: Option<String>) -> Self {
        Self {
            ok: true,
            root: Some(root.to_string()),
            chord_id: Some(chord_id),
            bass,
            position: None,
            message: None,
        }
    }

    fn error(error: &NumeralError) -> Self {
        Self {
            ok: false,
            root: None,
            chord_id: None,
            bass: None,
            position: Some(error.position()),
            message: Some(error.message()),
        }
    }
}

/// Reads a Roman numeral such as `ii7`, `bVII`, `V7/vi`, `viiø7/V` or `subV7` against the
/// current chord catalog. Never throws.
#[wasm_bindgen(js_name = parseNumeral, unchecked_return_type = "NumeralResult")]
pub fn parse_numeral(text: &str) -> Result<JsValue, JsError> {
    let result = match with_catalog(|catalog| Numeral::parse(text, catalog)) {
        Ok(numeral) => ParseResult::found(ChordRoot::Place(numeral.place), numeral.chord_id, None),
        Err(error) => ParseResult::error(&error),
    };
    to_js(&result)
}

/// Reads a Nashville number such as `6m`, `5⁷`, `b7` or `1/3` against the current chord
/// catalog. Never throws.
#[wasm_bindgen(js_name = parseNashville, unchecked_return_type = "NashvilleResult")]
pub fn parse_nashville(text: &str) -> Result<JsValue, JsError> {
    let result = match with_catalog(|catalog| NashvilleNumber::parse(text, catalog)) {
        Ok(number) => ParseResult::found(
            ChordRoot::Place(theory::ChordPlace::Degree(number.degree)),
            number.chord_id,
            number.bass.map(|bass| bass.to_string()),
        ),
        Err(error) => ParseResult::error(&error),
    };
    to_js(&result)
}

/// A chord as a Roman numeral in `key` (`Eb major`): `root` as in `ProgressionChordData`
/// (a note is placed by its letter), `chordId` a catalog chord. Throws for a bad key or root or
/// an unknown chord.
#[wasm_bindgen(js_name = formatNumeral)]
pub fn format_numeral(root: &str, chord_id: &str, key: &str) -> Result<String, JsError> {
    let key: Key = key.parse()?;
    let chord = ProgressionChord::new(root.parse()?, chord_id, 1);
    with_catalog(|catalog| {
        chord
            .numeral(key)
            .format(key.mode(), catalog, Glyphs::Unicode)
            .ok_or_else(|| JsError::new(&format!("no chord with id {chord_id:?}")))
    })
}

/// A chord as a Nashville number in `key`: `root` and `bass` as in `ProgressionChordData`.
/// Throws for a bad key, root or bass, or an unknown chord.
#[wasm_bindgen(js_name = formatNashville)]
pub fn format_nashville(
    root: &str,
    chord_id: &str,
    bass: Option<String>,
    key: &str,
) -> Result<String, JsError> {
    let key: Key = key.parse()?;
    let mut chord = ProgressionChord::new(root.parse()?, chord_id, 1);
    chord.bass = bass.map(|bass| bass.parse()).transpose()?;
    with_catalog(|catalog| {
        chord
            .nashville(key)
            .format(catalog, Glyphs::Unicode)
            .ok_or_else(|| JsError::new(&format!("no chord with id {chord_id:?}")))
    })
}

// --- Built-in progressions and the catalog beside the user's (M12.3, ADR-78) ---------------

#[wasm_bindgen(typescript_custom_section)]
const CATALOG_TYPES: &'static str = r#"
/**
 * A built-in progression: a `ProgressionData` (so it can be passed wherever one is taken)
 * with the group it is listed under and its mood tags.
 */
export interface BuiltinProgressionData extends ProgressionData {
  /** `Pop`, `Jazz`, `Blues`, `Rock and modal`, `Classical`. */
  group: string;
  /** Mood tag names of the tag rules: `happy`, `jazzy`, `bluesy`, … */
  tags: string[];
}

/** A group of built-in progressions, in the order of the built-in file. */
export interface ProgressionGroupData {
  name: string;
  progressions: BuiltinProgressionData[];
}

/** What `progressionCatalog` read: the built-ins by group and the user's beside them. */
export interface ProgressionCatalogData {
  groups: ProgressionGroupData[];
  /** The user's progressions from `progressions.toml`, in file order. */
  user: ProgressionData[];
  /** User progressions and chords that were skipped, and values replaced by their default. */
  warnings: ProgressionWarning[];
  /** Why the user's file can't be used at all (the built-ins are still there); null if it can. */
  error: string | null;
}
"#;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BuiltinRecord {
    #[serde(flatten)]
    progression: ProgressionRecord,
    group: String,
    tags: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GroupRecord {
    name: String,
    progressions: Vec<BuiltinRecord>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CatalogRecord {
    groups: Vec<GroupRecord>,
    user: Vec<ProgressionRecord>,
    warnings: Vec<WarningRecord>,
    error: Option<String>,
}

/// The built-in progressions by group, with the user's `progressions.toml` (its text, or
/// nothing) beside them. Never throws for a bad file: skipped items are in `warnings`, a file
/// that can't be used at all is `error` and leaves the built-ins.
#[wasm_bindgen(
    js_name = progressionCatalog,
    unchecked_return_type = "ProgressionCatalogData"
)]
pub fn progression_catalog(user_toml: Option<String>) -> Result<JsValue, JsError> {
    let loaded = ProgressionCatalog::with_user_file(user_toml.as_deref().unwrap_or(""));
    let groups = loaded
        .catalog
        .groups()
        .into_iter()
        .map(|group| GroupRecord {
            name: group.name.to_owned(),
            progressions: group
                .progressions
                .into_iter()
                .map(|builtin| BuiltinRecord {
                    progression: (&builtin.progression).into(),
                    group: builtin.group.clone(),
                    tags: builtin.tags.clone(),
                })
                .collect(),
        })
        .collect();
    to_js(&CatalogRecord {
        groups,
        user: loaded.catalog.user().iter().map(Into::into).collect(),
        warnings: loaded
            .warnings
            .iter()
            .map(|warning| WarningRecord {
                progression: warning.progression,
                id: warning.id.clone(),
                chord: warning.chord,
                message: warning.to_string(),
            })
            .collect(),
        error: loaded.error.map(|error| error.to_string()),
    })
}
