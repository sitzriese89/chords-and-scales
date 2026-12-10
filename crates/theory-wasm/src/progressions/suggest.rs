//! Suggestions for a chord of a progression (`theory::progressions::{substitutes, next_chords,
//! chord_scales}`, ADR-81).
//!
//! The chord is given as a progression and the chord's index, so the core reads it in its
//! place (D7 in C major as V7/V). Suggested chords cross as `ProgressionChordData` with their
//! root at the analysed place, and their numerals as Unicode display text. Chords are looked
//! up in the current chord catalog and chord-scales in the current scale catalog, user items
//! included; the rules are the built-in ones.

use serde::Serialize;
use theory::progressions::{
    DEFAULT_CHORD_SCALE_LIMIT, PatternKind, SuggestedChord, chord_scales, next_chords, substitutes,
};
use theory::{Glyphs, Key, Numeral, Progression};
use wasm_bindgen::prelude::*;

use super::analysis::OutsideRecord;
use super::{ChordRecord, ProgressionDataValue, progression_arg};
use crate::chords::with_catalog;
use crate::notes::Accidentals;
use crate::user_files::to_js;

#[wasm_bindgen(typescript_custom_section)]
const TYPES: &'static str = r#"
/** Why a chord can replace another. */
export type SubstituteKind =
  | 'tritone'
  | 'same-function'
  | 'relative'
  | 'two-five'
  | 'backdoor'
  | 'altered';

/** A suggested chord, placed where the analysis hears it. */
export interface SuggestedChord {
  /** The chord, its root at the analysed place (`sub`, `5/2`, `b7`), no bass or shape. */
  chord: ProgressionChordData;
  /** The numeral at that place: `subV7`, `V7/ii`; null if the catalog has no such chord. */
  numeral: string | null;
  /** null for a chromatic chord. */
  function: HarmonicFunction | null;
  /** null if every note is in the key. */
  outside: OutsideKey | null;
}

/** What can replace a chord: a `chordSubstitutes` result. */
export interface ChordSubstitute {
  kind: SubstituteKind;
  /** Why, from the rules. */
  reason: string;
  /** A mood tag, if the rule gives one. */
  tag: string | null;
  /** One chord, or two (a split into ii–V); together as long as the chord they replace. */
  chords: SuggestedChord[];
  /** Cadences and patterns the progression has with the substitute in place, through it. */
  patterns: ProgressionPatternKind[];
}

/** What can follow a chord: a `nextChords` result. */
export interface NextChordSuggestion {
  /** As long as the chord it follows. */
  chord: SuggestedChord;
  /** Why, from the rules. */
  reason: string;
  /** A mood tag, if the rule gives one. */
  tag: string | null;
  /** Cadences and patterns that end on it after the progression up to the chord. */
  patterns: ProgressionPatternKind[];
}

/** A scale to play over a chord: a `chordScales` result. */
export interface ChordScaleSuggestion {
  /** The catalog scale's id (`getScale` gives the rest). */
  scaleId: string;
  name: string;
  /** The chord's root, spelled by key, Unicode: the scale's root. */
  root: string;
  rootPitchClass: number;
  /** The scale's notes from the root, Unicode, named from the root's letter. */
  notes: string[];
  /** The notes that are not in the key. */
  outside: string[];
}
"#;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SuggestedRecord {
    chord: ChordRecord,
    numeral: Option<String>,
    function: Option<&'static str>,
    outside: Option<OutsideRecord>,
}

impl SuggestedRecord {
    fn new(suggested: &SuggestedChord, key: Key, catalog: &theory::ChordCatalog) -> Self {
        let chord = &suggested.chord;
        Self {
            chord: ChordRecord {
                root: chord.root.to_string(),
                chord: chord.chord_id.clone(),
                beats: u32::from(chord.beats),
                bass: None,
                shape: None,
            },
            numeral: Numeral {
                place: suggested.analysis.place,
                chord_id: chord.chord_id.clone(),
            }
            .format(key.mode(), catalog, Glyphs::Unicode),
            function: suggested.analysis.function.map(|function| function.id()),
            outside: suggested
                .analysis
                .outside
                .map(|outside| OutsideRecord::new(outside, key)),
        }
    }
}

fn pattern_ids(patterns: &[PatternKind]) -> Vec<&'static str> {
    patterns.iter().map(|kind| kind.id()).collect()
}

#[derive(Serialize)]
struct SubstituteRecord {
    kind: &'static str,
    reason: String,
    tag: Option<String>,
    chords: Vec<SuggestedRecord>,
    patterns: Vec<&'static str>,
}

#[derive(Serialize)]
struct NextRecord {
    chord: SuggestedRecord,
    reason: String,
    tag: Option<String>,
    patterns: Vec<&'static str>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ScaleRecord {
    scale_id: String,
    name: String,
    root: String,
    root_pitch_class: u8,
    notes: Vec<String>,
    outside: Vec<String>,
}

/// The progression, checked to have a chord `index`.
fn chosen(progression: ProgressionDataValue, index: u32) -> Result<(Progression, usize), JsError> {
    let progression = progression_arg(progression.into())?;
    let index = index as usize;
    if index >= progression.chords.len() {
        return Err(JsError::new(&format!(
            "no chord {index}: the progression has {}",
            progression.chords.len()
        )));
    }
    Ok((progression, index))
}

/// What can replace chord `index` (from 0) of `progression`, in the rules' order: tritone
/// substitutes, relative major or minor, same-function chords, a split into ii–V, backdoor
/// chords, altered dominants. Throws for a progression that can't be read or no chord `index`.
#[wasm_bindgen(js_name = chordSubstitutes, unchecked_return_type = "ChordSubstitute[]")]
pub fn chord_substitutes(
    progression: ProgressionDataValue,
    index: u32,
) -> Result<JsValue, JsError> {
    let (progression, index) = chosen(progression, index)?;
    let key = progression.key;
    let records: Vec<SubstituteRecord> = with_catalog(|catalog| {
        substitutes(&progression, index, catalog)
            .iter()
            .map(|sub| SubstituteRecord {
                kind: sub.kind.id(),
                reason: sub.reason.clone(),
                tag: sub.tag.clone(),
                chords: sub
                    .chords
                    .iter()
                    .map(|chord| SuggestedRecord::new(chord, key, catalog))
                    .collect(),
                patterns: pattern_ids(&sub.patterns),
            })
            .collect()
    });
    to_js(&records)
}

/// What tends to follow chord `index` (from 0) of `progression`, in the rules' order, each
/// with the cadences and patterns it makes. Throws for a progression that can't be read or no
/// chord `index`.
#[wasm_bindgen(js_name = nextChords, unchecked_return_type = "NextChordSuggestion[]")]
pub fn next_chords_js(progression: ProgressionDataValue, index: u32) -> Result<JsValue, JsError> {
    let (progression, index) = chosen(progression, index)?;
    let key = progression.key;
    let records: Vec<NextRecord> = with_catalog(|catalog| {
        next_chords(&progression, index, catalog)
            .iter()
            .map(|next| NextRecord {
                chord: SuggestedRecord::new(&next.chord, key, catalog),
                reason: next.reason.clone(),
                tag: next.tag.clone(),
                patterns: pattern_ids(&next.patterns),
            })
            .collect()
    });
    to_js(&records)
}

/// The scales to play over chord `index` (from 0) of `progression`, best first, at most
/// `limit` (default 6): scales on its root that hold all its notes, those the rules prefer
/// first, then by how well they fit the key (Mixolydian for V7, Phrygian dominant for V7/vi).
/// Names that can't be spelled from the root follow `accidentals`. Throws for a progression
/// that can't be read or no chord `index`.
#[wasm_bindgen(js_name = chordScales, unchecked_return_type = "ChordScaleSuggestion[]")]
pub fn chord_scales_js(
    progression: ProgressionDataValue,
    index: u32,
    accidentals: Accidentals,
    limit: Option<u32>,
) -> Result<JsValue, JsError> {
    let (progression, index) = chosen(progression, index)?;
    let accidentals = accidentals.try_into()?;
    let limit = limit.map_or(DEFAULT_CHORD_SCALE_LIMIT, |limit| limit as usize);
    let records: Vec<ScaleRecord> = with_catalog(|chords| {
        crate::scales::with_catalog(|scales| {
            chord_scales(&progression, index, chords, scales, accidentals, limit)
                .iter()
                .map(|found| ScaleRecord {
                    scale_id: found.scale.id().to_owned(),
                    name: found.scale.name().to_owned(),
                    root: found.root.format(Glyphs::Unicode),
                    root_pitch_class: found.root.pitch_class().value(),
                    notes: found
                        .notes
                        .iter()
                        .map(|name| name.format(Glyphs::Unicode))
                        .collect(),
                    outside: found
                        .outside
                        .iter()
                        .map(|name| name.format(Glyphs::Unicode))
                        .collect(),
                })
                .collect()
        })
    });
    to_js(&records)
}
