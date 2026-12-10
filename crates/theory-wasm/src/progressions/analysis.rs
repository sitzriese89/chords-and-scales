//! Harmonic analysis of a progression (`theory::progressions::analyze`, ADR-80).
//!
//! Places cross as the `ChordPlace` objects `spellChordInKey` takes (degrees in ASCII),
//! numerals and key names as Unicode display text. Chords are looked up in the current chord
//! catalog, user chords included.

use serde::Serialize;
use theory::progressions::{DEFAULT_KEY_LIMIT, KeyFit, Outside, Pattern, analyze, keys_that_fit};
use theory::{ChordSymbol, Glyphs, Key, Numeral};
use wasm_bindgen::prelude::*;

use super::{ProgressionDataValue, progression_arg};
use crate::chords::with_catalog;
use crate::keys::PlaceRecord;
use crate::user_files::to_js;

#[wasm_bindgen(typescript_custom_section)]
const TYPES: &'static str = r#"
/** A chord's function in its key: T, S or D on its card. */
export type HarmonicFunction = 'tonic' | 'subdominant' | 'dominant';

/** Why a chord is outside the key. */
export type OutsideKey =
  /** A secondary chord: `place` is `secondary`; degree 5 or 7 is a secondary dominant. */
  | { kind: 'secondary' }
  /** Borrowed from the parallel key in `mode`; `key` names it (`C minor`), null if it can't be spelled. */
  | { kind: 'borrowed'; mode: KeyMode; key: string | null }
  /** A tritone substitute: `place` is `tritone-substitute`. */
  | { kind: 'tritone-substitute' }
  /** Chromatic, and none of the above. */
  | { kind: 'chromatic' };

/** One chord of a progression, analysed in its key. */
export interface ChordAnalysis {
  /**
   * Where the analysis puts the chord: its own place, or for a chord on a degree heard as a
   * secondary chord or tritone substitute, that place (D7 in C major is `{ kind: 'secondary',
   * degree: '5', target: '5' }`).
   */
  place: ChordPlace;
  /** The chord as a numeral at `place`: `V7/V`; null if the catalog has no such chord. */
  numeral: string | null;
  /** null for a chromatic chord. For a secondary chord, its function towards its target. */
  function: HarmonicFunction | null;
  /** The degree a secondary chord or tritone substitute leads to (`6` for V7/vi), ASCII. */
  target: string | null;
  /** null if every note (and the bass) is in the key. */
  outside: OutsideKey | null;
}

/** A cadence or pattern: a bracket under the bars. */
export type ProgressionPatternKind =
  | 'authentic'
  | 'plagal'
  | 'minor-plagal'
  | 'half'
  | 'deceptive'
  | 'two-five'
  | 'two-five-one'
  | 'secondary-resolution'
  | 'backdoor';

export interface ProgressionPattern {
  kind: ProgressionPatternKind;
  /** True for the cadences: authentic, plagal, minor plagal, half, deceptive. */
  cadence: boolean;
  /** The degree it arrives at or points to (`1`, `5`, `6`), ASCII. */
  target: string;
  /** The chords it spans, 0-based, both included. */
  firstChord: number;
  lastChord: number;
  /** The bars those chords touch, 0-based, both included. */
  firstBar: number;
  lastBar: number;
}

/** The result of `analyzeProgression`. */
export interface ProgressionAnalysis {
  /** One per chord, in order. */
  chords: ChordAnalysis[];
  /** By first chord, then shortest first. */
  patterns: ProgressionPattern[];
}

/** A key that fits a list of chord symbols. */
export interface KeyFit {
  /** `E♭ major`, `C♯ minor`. */
  key: string;
  /** Per chord, in order: true if all its notes are in the key. */
  diatonic: boolean[];
  diatonicCount: number;
  /** The chords' notes outside the key, from the tonic up, spelled by key. */
  outside: string[];
}
"#;

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub(super) enum OutsideRecord {
    Secondary,
    Borrowed {
        mode: &'static str,
        key: Option<String>,
    },
    TritoneSubstitute,
    Chromatic,
}

impl OutsideRecord {
    pub(super) fn new(outside: Outside, key: Key) -> Self {
        match outside {
            Outside::Secondary => Self::Secondary,
            Outside::Borrowed { mode } => Self::Borrowed {
                mode: mode.id(),
                key: key.parallel(mode).map(|key| key.format(Glyphs::Unicode)),
            },
            Outside::TritoneSubstitute => Self::TritoneSubstitute,
            Outside::Chromatic => Self::Chromatic,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ChordRecord {
    place: PlaceRecord,
    numeral: Option<String>,
    function: Option<&'static str>,
    target: Option<String>,
    outside: Option<OutsideRecord>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PatternRecord {
    kind: &'static str,
    cadence: bool,
    target: String,
    first_chord: usize,
    last_chord: usize,
    first_bar: u32,
    last_bar: u32,
}

impl From<&Pattern> for PatternRecord {
    fn from(pattern: &Pattern) -> Self {
        Self {
            kind: pattern.kind.id(),
            cadence: pattern.kind.is_cadence(),
            target: pattern.target.to_string(),
            first_chord: *pattern.chords.start(),
            last_chord: *pattern.chords.end(),
            first_bar: *pattern.bars.start(),
            last_bar: *pattern.bars.end(),
        }
    }
}

#[derive(Serialize)]
struct AnalysisRecord {
    chords: Vec<ChordRecord>,
    patterns: Vec<PatternRecord>,
}

/// Each chord's function, place and why it is outside the key, and the cadences and patterns
/// with the chords and bars they span. Throws for a progression that can't be read.
#[wasm_bindgen(js_name = analyzeProgression, unchecked_return_type = "ProgressionAnalysis")]
pub fn analyze_progression(progression: ProgressionDataValue) -> Result<JsValue, JsError> {
    let progression = progression_arg(progression.into())?;
    let key = progression.key;
    let record = with_catalog(|catalog| {
        let analysis = analyze(&progression, catalog);
        AnalysisRecord {
            chords: analysis
                .chords
                .iter()
                .zip(&progression.chords)
                .map(|(chord, original)| ChordRecord {
                    place: chord.place.into(),
                    numeral: Numeral {
                        place: chord.place,
                        chord_id: original.chord_id.clone(),
                    }
                    .format(key.mode(), catalog, Glyphs::Unicode),
                    function: chord.function.map(|function| function.id()),
                    target: chord.target().map(|target| target.to_string()),
                    outside: chord
                        .outside
                        .map(|outside| OutsideRecord::new(outside, key)),
                })
                .collect(),
            patterns: analysis.patterns.iter().map(PatternRecord::from).collect(),
        }
    });
    to_js(&record)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct KeyFitRecord {
    key: String,
    diatonic: Vec<bool>,
    diatonic_count: usize,
    outside: Vec<String>,
}

impl From<KeyFit> for KeyFitRecord {
    fn from(fit: KeyFit) -> Self {
        Self {
            key: fit.key.format(Glyphs::Unicode),
            diatonic_count: fit.diatonic_count(),
            diatonic: fit.diatonic,
            outside: fit
                .outside
                .iter()
                .map(|name| name.format(Glyphs::Unicode))
                .collect(),
        }
    }
}

/// The major and minor keys that fit chords typed as symbols (`Am`, `F`, `G7`, `C/E`), best
/// first: most diatonic chords, then the tonic chord last and first, then fewest notes outside,
/// then fewest sharps or flats. At most `limit` (default 6). Throws, naming the chord, if a
/// symbol can't be read.
#[wasm_bindgen(js_name = keysThatFit, unchecked_return_type = "KeyFit[]")]
pub fn keys_that_fit_js(symbols: Vec<String>, limit: Option<u32>) -> Result<JsValue, JsError> {
    let limit = limit.map_or(DEFAULT_KEY_LIMIT, |limit| limit as usize);
    let fits = with_catalog(|catalog| {
        let chords = symbols
            .iter()
            .enumerate()
            .map(|(index, symbol)| {
                catalog.parse_symbol(symbol).map_err(|error| {
                    JsError::new(&format!("chord {} ({symbol:?}): {error}", index + 1))
                })
            })
            .collect::<Result<Vec<ChordSymbol>, JsError>>()?;
        Ok::<_, JsError>(keys_that_fit(&chords, catalog, limit))
    })?;
    to_js(&fits.into_iter().map(KeyFitRecord::from).collect::<Vec<_>>())
}
