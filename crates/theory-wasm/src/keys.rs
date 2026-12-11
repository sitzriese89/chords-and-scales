//! Key relationships for the circle of fifths (`theory::keys`, ADR-71, ADR-77).
//!
//! Keys cross the boundary by name, as in `notes.rs` (`Eb major`, `D Dorian`); outputs are
//! Unicode (`E♭ major`). Chords come with their place in the key (the `ChordPlace` object
//! `spellChordInKey` takes, degrees in ASCII), their Roman numeral in parts, the catalog chord
//! id and their tones spelled by key. Chords are named from the current chord catalog (user
//! chords count). Invalid input throws a JS `Error`.

use serde::Serialize;
use theory::{ChordPlace, ChordRoot, Glyphs, Key, KeyChord, RelatedKey};
use wasm_bindgen::prelude::*;

use crate::chords;
use crate::harmonize::{Numeral, Stacking};
use crate::notes::{Accidentals, KeyMode};
use crate::records::to_js;

#[wasm_bindgen(typescript_custom_section)]
const TYPES: &str = r#"
/** How a key relates to another: all but `parallel` are closely related (signatures within one). */
export type KeyRelation =
  | 'relative'
  | 'dominant'
  | 'dominant-relative'
  | 'subdominant'
  | 'subdominant-relative'
  | 'parallel';

/** A related key, named with at most seven sharps or flats. */
export interface RelatedKey {
  relation: KeyRelation;
  /** `A minor`. */
  key: string;
}

/** One tone of a chord in a key. */
export interface KeyChordTone {
  /** The label from the chord's root: `1`, `♭3`, `♯5`, `𝄫7`. */
  interval: string;
  /** Spelled by key: `A♭`. */
  name: string;
  pitchClass: number;
  /** True where spelling by key would need more than a double sharp or flat, so `name` follows the sharp/flat preference instead. */
  fallback: boolean;
}

/** A chord of a key, or one used in it (secondary, borrowed), spelled by key. */
export interface KeyChord {
  /** Where its root sits in the key, as `spellChordInKey` takes it. */
  place: ChordPlace;
  /** The place as a progression chord's `root` (`b6`, `5/2`): with `chordId` it makes a `ProgressionChordData`. */
  root: string;
  /** The chord's numeral; for a secondary chord its numeral in its target's key (`V7`). */
  numeral: RomanNumeralParts;
  /** A secondary chord's target: the key's triad on that degree (`ii`); null otherwise. */
  target: RomanNumeralParts | null;
  /** The numeral as written in the key: `ii7`, `♭VI`, `V7/ii`. */
  numeralText: string;
  /** The catalog chord with these intervals (a user chord wins over a built-in one); null if there is none. */
  chordId: string | null;
  /** Root first. */
  tones: KeyChordTone[];
  /** True if every tone is a degree of the key. */
  diatonic: boolean;
}

/** A chord diatonic to two keys, as a chord of each. */
export interface PivotChord {
  from: KeyChord;
  to: KeyChord;
}
"#;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(typescript_type = "string[][]")]
    pub type CircleValue;
    #[wasm_bindgen(typescript_type = "RelatedKey[]")]
    pub type RelatedKeysValue;
    #[wasm_bindgen(typescript_type = "KeyChord[]")]
    pub type KeyChordsValue;
    #[wasm_bindgen(typescript_type = "PivotChord[]")]
    pub type PivotChordsValue;
}

#[derive(Serialize)]
struct RelatedKeyRecord {
    relation: &'static str,
    key: String,
}

impl From<RelatedKey> for RelatedKeyRecord {
    fn from(related: RelatedKey) -> Self {
        Self {
            relation: related.relation.id(),
            key: name(related.key),
        }
    }
}

/// A `ChordPlace` object, degrees as ASCII text (`b6`).
#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub(crate) enum PlaceRecord {
    Degree { degree: String },
    Secondary { degree: String, target: String },
    TritoneSubstitute { target: String },
}

impl From<ChordPlace> for PlaceRecord {
    fn from(place: ChordPlace) -> Self {
        match place {
            ChordPlace::Degree(degree) => Self::Degree {
                degree: degree.to_string(),
            },
            ChordPlace::Secondary { degree, target } => Self::Secondary {
                degree: degree.to_string(),
                target: target.to_string(),
            },
            ChordPlace::TritoneSubstitute { target } => Self::TritoneSubstitute {
                target: target.to_string(),
            },
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ToneRecord {
    interval: String,
    name: String,
    pitch_class: u8,
    fallback: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ChordRecord {
    place: PlaceRecord,
    root: String,
    numeral: Numeral,
    target: Option<Numeral>,
    numeral_text: String,
    chord_id: Option<String>,
    tones: Vec<ToneRecord>,
    diatonic: bool,
}

impl From<KeyChord> for ChordRecord {
    fn from(chord: KeyChord) -> Self {
        Self {
            numeral_text: chord.format_numeral(Glyphs::Unicode),
            root: ChordRoot::Place(chord.place).to_string(),
            place: chord.place.into(),
            numeral: chord.numeral.into(),
            target: chord.target.map(Numeral::from),
            chord_id: chord.chord_id,
            tones: chord
                .tones
                .into_iter()
                .map(|tone| ToneRecord {
                    interval: tone.interval.format(Glyphs::Unicode),
                    name: tone.note.name.format(Glyphs::Unicode),
                    pitch_class: tone.note.name.pitch_class().value(),
                    fallback: tone.note.fallback,
                })
                .collect(),
            diatonic: chord.diatonic,
        }
    }
}

#[derive(Serialize)]
struct PivotRecord {
    from: ChordRecord,
    to: ChordRecord,
}

fn name(key: Key) -> String {
    key.format(Glyphs::Unicode)
}

fn records(chords: Vec<KeyChord>) -> Vec<ChordRecord> {
    chords.into_iter().map(ChordRecord::from).collect()
}

/// The keys of `mode` round the circle of fifths, clockwise from no sharps or flats: twelve
/// places, one name each, but two at place 6 (`F♯ major`, `G♭ major`). Reversed after place
/// 0 it is the circle of fourths.
#[wasm_bindgen(js_name = circleOfFifths)]
pub fn circle_of_fifths(mode: KeyMode) -> Result<CircleValue, JsError> {
    let circle: Vec<Vec<String>> = theory::circle_of_fifths(mode.try_into()?)
        .into_iter()
        .map(|keys| keys.into_iter().map(name).collect())
        .collect();
    to_js(&circle)
}

/// The place (0 to 11) of `key` on the circle: its signature round the circle, so `C♯ major`
/// and `D♭ major` are both at 7, `C major`, `A minor` and `B Locrian` at 0.
#[wasm_bindgen(js_name = circlePlace)]
pub fn circle_place(key: &str) -> Result<u8, JsError> {
    let key: Key = key.parse()?;
    Ok(theory::circle_place(key) as u8)
}

/// The keys related to `key`: relative, dominant, its relative, subdominant, its relative,
/// parallel (C major: A minor, G major, E minor, F major, D minor, C minor).
#[wasm_bindgen(js_name = relatedKeys)]
pub fn related_keys(key: &str) -> Result<RelatedKeysValue, JsError> {
    let key: Key = key.parse()?;
    let related: Vec<RelatedKeyRecord> = theory::related_keys(key)
        .into_iter()
        .map(RelatedKeyRecord::from)
        .collect();
    to_js(&related)
}

/// The major key whose scale `key`'s mode is a mode of (`C Dorian` → `B♭ major`), or
/// `undefined` if it would need more than a double sharp or flat.
#[wasm_bindgen(js_name = parentKey)]
pub fn parent_key(key: &str) -> Result<Option<String>, JsError> {
    let key: Key = key.parse()?;
    Ok(theory::parent_key(key).map(name))
}

/// The key's chord on each of its seven degrees, as triads or sevenths, with numerals.
#[wasm_bindgen(js_name = keyChords)]
pub fn key_chords(key: &str, stacking: Stacking) -> Result<KeyChordsValue, JsError> {
    let key: Key = key.parse()?;
    let stacking = stacking.try_into()?;
    let chords = chords::with_catalog(|catalog| theory::key_chords(key, stacking, catalog));
    to_js(&records(chords))
}

/// The chords diatonic to both keys, in `from`'s degree order, as a chord of each.
#[wasm_bindgen(js_name = pivotChords)]
pub fn pivot_chords(from: &str, to: &str, stacking: Stacking) -> Result<PivotChordsValue, JsError> {
    let from: Key = from.parse()?;
    let to: Key = to.parse()?;
    let stacking = stacking.try_into()?;
    let pivots: Vec<PivotRecord> =
        chords::with_catalog(|catalog| theory::pivot_chords(from, to, stacking, catalog))
            .into_iter()
            .map(|(from, to)| PivotRecord {
                from: from.into(),
                to: to.into(),
            })
            .collect();
    to_js(&pivots)
}

/// The dominant (`V` or `V7`) of each degree whose triad is major or minor, spelled from its
/// target's letter. `accidentals` is the fallback.
#[wasm_bindgen(js_name = secondaryDominants)]
pub fn secondary_dominants(
    key: &str,
    stacking: Stacking,
    accidentals: Accidentals,
) -> Result<KeyChordsValue, JsError> {
    let key: Key = key.parse()?;
    let stacking = stacking.try_into()?;
    let accidentals = accidentals.try_into()?;
    let chords = chords::with_catalog(|catalog| {
        theory::secondary_dominants(key, stacking, catalog, accidentals)
    });
    to_js(&records(chords))
}

/// The mode chords are usually borrowed from: `minor` for a key with a major third, `major`
/// for the others.
#[wasm_bindgen(js_name = borrowedFrom)]
pub fn borrowed_from(key: &str) -> Result<KeyMode, JsError> {
    let key: Key = key.parse()?;
    Ok(KeyMode::from(theory::borrowed_from(key)))
}

/// The chords of `key`'s parallel key in `from` that are not diatonic to `key`, numbered and
/// spelled as raised or lowered degrees of `key` (`♭VI` is A♭ C E♭ in C major). `accidentals`
/// is the fallback.
#[wasm_bindgen(js_name = borrowedChords)]
pub fn borrowed_chords(
    key: &str,
    from: KeyMode,
    stacking: Stacking,
    accidentals: Accidentals,
) -> Result<KeyChordsValue, JsError> {
    let key: Key = key.parse()?;
    let from = from.try_into()?;
    let stacking = stacking.try_into()?;
    let accidentals = accidentals.try_into()?;
    let chords = chords::with_catalog(|catalog| {
        theory::borrowed_chords(key, from, stacking, catalog, accidentals)
    });
    to_js(&records(chords))
}

impl From<theory::Mode> for KeyMode {
    fn from(mode: theory::Mode) -> Self {
        match mode {
            theory::Mode::Major => Self::Major,
            theory::Mode::Dorian => Self::Dorian,
            theory::Mode::Phrygian => Self::Phrygian,
            theory::Mode::Lydian => Self::Lydian,
            theory::Mode::Mixolydian => Self::Mixolydian,
            theory::Mode::Minor => Self::Minor,
            theory::Mode::Locrian => Self::Locrian,
            theory::Mode::HarmonicMinor => Self::HarmonicMinor,
            theory::Mode::MelodicMinor => Self::MelodicMinor,
        }
    }
}
