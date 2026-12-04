//! Note names, notes, intervals and keys (`theory::notes`).
//!
//! Values cross the boundary as plain numbers and strings: pitch classes 0 … 11, MIDI
//! numbers 0 … 127, interval widths in semitones, keys by name (`E♭ major`). Inputs accept
//! ASCII and Unicode (`Db`, `D♭`); outputs are Unicode, for display. Invalid input throws a JS
//! `Error`.

use theory::{ChordPlace, Degree, Glyphs, Interval, Key, Mode, Note, NoteName, Spelled, Spelling};
use wasm_bindgen::prelude::*;

use crate::records::to_pitch_class;

/// The global sharp/flat preference.
#[wasm_bindgen]
#[derive(Clone, Copy)]
pub enum Accidentals {
    Sharps = "sharps",
    Flats = "flats",
}

impl TryFrom<Accidentals> for theory::Accidentals {
    type Error = JsError;

    fn try_from(accidentals: Accidentals) -> Result<Self, JsError> {
        match accidentals {
            Accidentals::Sharps => Ok(Self::Sharps),
            Accidentals::Flats => Ok(Self::Flats),
            // Any other string from untyped JS.
            Accidentals::__Invalid => {
                Err(JsError::new("accidentals must be \"sharps\" or \"flats\""))
            }
        }
    }
}

/// The pitch class (0 = C … 11 = B) of a note name such as `C#`, `Db` or `E♭`.
#[wasm_bindgen(js_name = pitchClassOf)]
pub fn pitch_class_of(name: &str) -> Result<u8, JsError> {
    Ok(name.parse::<NoteName>()?.pitch_class().value())
}

/// A note name as displayed: `db` → `D♭`, `F##` → `F𝄪`. Keeps the spelling.
#[wasm_bindgen(js_name = formatNoteName)]
pub fn format_note_name(name: &str) -> Result<String, JsError> {
    Ok(name.parse::<NoteName>()?.format(Glyphs::Unicode))
}

/// The display name of `pitchClass` by the sharp/flat preference; the `root` note name, if
/// given, keeps its own spelling (SPEC §4.1).
#[wasm_bindgen(js_name = spellPitchClass)]
pub fn spell_pitch_class(
    pitch_class: u32,
    accidentals: Accidentals,
    root: Option<String>,
) -> Result<String, JsError> {
    let mut spelling = Spelling::new(accidentals.try_into()?);
    if let Some(root) = root {
        spelling = spelling.with_root(root.parse()?);
    }
    Ok(spelling
        .spell(to_pitch_class(pitch_class)?)
        .format(Glyphs::Unicode))
}

/// The MIDI number of a note with octave such as `E2`, `C#4` or `B♭-1` (C4 = 60).
#[wasm_bindgen(js_name = parseNote)]
pub fn parse_note(note: &str) -> Result<u8, JsError> {
    Ok(note.parse::<Note>()?.midi())
}

/// The display name of MIDI note `midi` with its octave, by the preference: `E2`, `C♯4`.
#[wasm_bindgen(js_name = formatNote)]
pub fn format_note(midi: u32, accidentals: Accidentals) -> Result<String, JsError> {
    let note = u8::try_from(midi)
        .ok()
        .and_then(Note::from_midi)
        .ok_or_else(|| JsError::new(&format!("{midi} is not a MIDI note (0 to 127)")))?;
    Ok(note.format(accidentals.try_into()?, Glyphs::Unicode))
}

#[wasm_bindgen(typescript_custom_section)]
const NOTE_PARTS: &str = r#"
/** A note as pitch class and octave: `{ pitchClass: 4, octave: 2 }` is E2 (C4 = middle C). */
export interface NoteParts {
  pitchClass: number;
  octave: number;
}
"#;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(typescript_type = "NoteParts")]
    pub type NotePartsValue;
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct NotePartsRecord {
    pitch_class: u8,
    octave: i8,
}

/// The pitch class and octave of MIDI note `midi`: 40 → `{ pitchClass: 4, octave: 2 }`.
#[wasm_bindgen(js_name = noteParts)]
pub fn note_parts(midi: u32) -> Result<NotePartsValue, JsError> {
    let note = u8::try_from(midi)
        .ok()
        .and_then(Note::from_midi)
        .ok_or_else(|| JsError::new(&format!("{midi} is not a MIDI note (0 to 127)")))?;
    crate::records::to_js(&NotePartsRecord {
        pitch_class: note.pitch_class().value(),
        octave: note.octave(),
    })
}

/// The MIDI number of `pitchClass` in `octave`: `(4, 2)` → 40. Throws outside the MIDI range.
#[wasm_bindgen(js_name = noteFromParts)]
pub fn note_from_parts(pitch_class: u32, octave: i32) -> Result<u8, JsError> {
    let pitch_class = to_pitch_class(pitch_class)?;
    i8::try_from(octave)
        .ok()
        .and_then(|octave| Note::new(pitch_class, octave))
        .map(Note::midi)
        .ok_or_else(|| JsError::new(&format!("octave {octave} is outside the MIDI range")))
}

/// The width in semitones of an interval label such as `b3`, `#4` or `13`.
#[wasm_bindgen(js_name = intervalSemitones)]
pub fn interval_semitones(label: &str) -> Result<u8, JsError> {
    Ok(label.parse::<Interval>()?.semitones())
}

/// An interval label as displayed: `b3` → `♭3`. Keeps the label (`#4` stays `♯4`).
#[wasm_bindgen(js_name = formatInterval)]
pub fn format_interval(label: &str) -> Result<String, JsError> {
    Ok(label.parse::<Interval>()?.format(Glyphs::Unicode))
}

/// The default display label for an interval of `semitones`: `1 ♭2 2 ♭3 3 4 ♭5 5 ♭6 6 ♭7 7`
/// within an octave, then `8`, `♭9`, `9`, ….
#[wasm_bindgen(js_name = intervalLabel)]
pub fn interval_label(semitones: u32) -> Result<String, JsError> {
    u8::try_from(semitones)
        .ok()
        .and_then(Interval::from_semitones)
        .map(|interval| interval.format(Glyphs::Unicode))
        .ok_or_else(|| {
            JsError::new(&format!(
                "{semitones} semitones is not an interval (0 to 127)"
            ))
        })
}

// Keys and spelling by key (ADR-72, ADR-75): for the Progressions and Circle pages only. A key
// crosses the boundary as its name, read by the core: `Eb major`, `f# minor`, `D Dorian`.

/// The mode of a key.
#[wasm_bindgen]
#[derive(Clone, Copy)]
pub enum KeyMode {
    Major = "major",
    Dorian = "dorian",
    Phrygian = "phrygian",
    Lydian = "lydian",
    Mixolydian = "mixolydian",
    Minor = "minor",
    Locrian = "locrian",
    HarmonicMinor = "harmonic-minor",
    MelodicMinor = "melodic-minor",
}

impl TryFrom<KeyMode> for Mode {
    type Error = JsError;

    fn try_from(mode: KeyMode) -> Result<Self, JsError> {
        match mode {
            KeyMode::Major => Ok(Self::Major),
            KeyMode::Dorian => Ok(Self::Dorian),
            KeyMode::Phrygian => Ok(Self::Phrygian),
            KeyMode::Lydian => Ok(Self::Lydian),
            KeyMode::Mixolydian => Ok(Self::Mixolydian),
            KeyMode::Minor => Ok(Self::Minor),
            KeyMode::Locrian => Ok(Self::Locrian),
            KeyMode::HarmonicMinor => Ok(Self::HarmonicMinor),
            KeyMode::MelodicMinor => Ok(Self::MelodicMinor),
            // Any other string from untyped JS.
            KeyMode::__Invalid => {
                let ids: Vec<String> = Mode::ALL
                    .iter()
                    .map(|mode| format!("{:?}", mode.id()))
                    .collect();
                Err(JsError::new(&format!(
                    "mode must be one of {}",
                    ids.join(", ")
                )))
            }
        }
    }
}

#[wasm_bindgen(typescript_custom_section)]
const KEY_TYPES: &str = r#"
/** A key: its name, signature and seven degrees, spelled by key. */
export interface KeyInfo {
  /** `E♭ major`, `D Dorian`, `A harmonic minor`. */
  name: string;
  /** `E♭`. */
  tonic: string;
  mode: KeyMode;
  /** The id of the mode's scale in the scale catalog (`aeolian` for minor). */
  scaleId: string;
  signature: KeySignature;
  /** The seven degrees, tonic first, on consecutive letters: `E♭ F G A♭ B♭ C D`. */
  scale: string[];
  /** The same key under its other name (`C♯ major` for `D♭ major`), if that has at most seven sharps or flats. */
  enharmonic: string | null;
}

/** A key signature. */
export interface KeySignature {
  /** Sharps (positive) or flats (negative); a double sharp or flat counts twice. */
  fifths: number;
  /** The altered letters as written, sharps from F♯, flats from B♭: `B♭ E♭ A♭`. */
  notes: string[];
}

/** A note spelled by key. */
export interface SpelledNote {
  name: string;
  /** True where spelling by key would need more than a double sharp or flat, so `name` follows the sharp/flat preference instead. */
  fallback: boolean;
}

/**
 * Where a chord's root sits in a key. Degrees are `1` to `7` with optional sharps or flats,
 * counting the key's own degrees: `b6` is A♭ in C major, `#6` is F♯ in A minor.
 * - `degree`: on a degree, diatonic (`2` for ii) or borrowed (`b6` for ♭VI).
 * - `secondary`: `degree` of the major scale on `target`'s root (`5` of `2` for V/ii).
 * - `tritone-substitute`: the tritone substitute for the dominant of `target` (`1` for subV7).
 */
export type ChordPlace =
  | { kind: 'degree'; degree: string }
  | { kind: 'secondary'; degree: string; target: string }
  | { kind: 'tritone-substitute'; target: string };
"#;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(typescript_type = "KeyInfo")]
    pub type KeyInfoValue;
    #[wasm_bindgen(typescript_type = "SpelledNote")]
    pub type SpelledNoteValue;
    #[wasm_bindgen(typescript_type = "SpelledNote[]")]
    pub type SpelledNotesValue;
    #[wasm_bindgen(typescript_type = "ChordPlace")]
    pub type ChordPlaceValue;
    #[wasm_bindgen(typescript_type = "readonly string[]")]
    pub type IntervalLabels;
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct KeyInfoRecord {
    name: String,
    tonic: String,
    mode: &'static str,
    scale_id: &'static str,
    signature: SignatureRecord,
    scale: Vec<String>,
    enharmonic: Option<String>,
}

#[derive(serde::Serialize)]
struct SignatureRecord {
    fifths: i8,
    notes: Vec<String>,
}

#[derive(serde::Serialize)]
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

/// A `ChordPlace` object, its degrees as text.
#[derive(serde::Deserialize)]
#[serde(tag = "kind", rename_all = "kebab-case", deny_unknown_fields)]
enum PlaceRecord {
    Degree { degree: String },
    Secondary { degree: String, target: String },
    TritoneSubstitute { target: String },
}

impl PlaceRecord {
    fn into_place(self) -> Result<ChordPlace, JsError> {
        let read = |text: &str| text.parse::<Degree>();
        Ok(match self {
            Self::Degree { degree } => ChordPlace::Degree(read(&degree)?),
            Self::Secondary { degree, target } => ChordPlace::Secondary {
                degree: read(&degree)?,
                target: read(&target)?,
            },
            Self::TritoneSubstitute { target } => ChordPlace::TritoneSubstitute {
                target: read(&target)?,
            },
        })
    }
}

fn unicode_names(notes: impl IntoIterator<Item = NoteName>) -> Vec<String> {
    notes
        .into_iter()
        .map(|note| note.format(Glyphs::Unicode))
        .collect()
}

/// The 15 keys of `mode` with at most seven sharps or flats, from seven flats to seven sharps:
/// `C♭ major` … `C♯ major`.
#[wasm_bindgen(js_name = listKeys)]
pub fn list_keys(mode: KeyMode) -> Result<Vec<String>, JsError> {
    Ok(Key::list(mode.try_into()?)
        .into_iter()
        .map(|key| key.format(Glyphs::Unicode))
        .collect())
}

/// A key's name, signature, scale and enharmonic partner. `key` is a name such as `Eb major`,
/// `f# minor` or `D Dorian`.
#[wasm_bindgen(js_name = keyInfo)]
pub fn key_info(key: &str) -> Result<KeyInfoValue, JsError> {
    let key: Key = key.parse()?;
    let signature = key.signature();
    crate::records::to_js(&KeyInfoRecord {
        name: key.format(Glyphs::Unicode),
        tonic: key.tonic().format(Glyphs::Unicode),
        mode: key.mode().id(),
        scale_id: key.mode().scale_id(),
        signature: SignatureRecord {
            fifths: signature.fifths(),
            notes: unicode_names(signature.notes()),
        },
        scale: unicode_names(key.scale()),
        enharmonic: key.enharmonic().map(|other| other.format(Glyphs::Unicode)),
    })
}

/// The key of `mode` with the same signature (`C major`, `minor` → `A minor`), or `undefined`
/// if it would need more than a double sharp or flat.
#[wasm_bindgen(js_name = relativeKey)]
pub fn relative_key(key: &str, mode: KeyMode) -> Result<Option<String>, JsError> {
    let key: Key = key.parse()?;
    Ok(key
        .relative(mode.try_into()?)
        .map(|other| other.format(Glyphs::Unicode)))
}

/// The key of `mode` on the same tonic (`C major`, `minor` → `C minor`), or `undefined` if it
/// would need more than a double sharp or flat.
#[wasm_bindgen(js_name = parallelKey)]
pub fn parallel_key(key: &str, mode: KeyMode) -> Result<Option<String>, JsError> {
    let key: Key = key.parse()?;
    Ok(key
        .parallel(mode.try_into()?)
        .map(|other| other.format(Glyphs::Unicode)))
}

/// The name of `pitchClass` in `key`: the key's own note, or a note outside the key by its
/// interval above the tonic (♭2 ♭3 3 ♯4 ♭6 6 ♭7 7). `accidentals` is the fallback.
#[wasm_bindgen(js_name = spellInKey)]
pub fn spell_in_key(
    pitch_class: u32,
    key: &str,
    accidentals: Accidentals,
) -> Result<SpelledNoteValue, JsError> {
    let key: Key = key.parse()?;
    let note = key.spell(to_pitch_class(pitch_class)?, accidentals.try_into()?);
    crate::records::to_js(&SpelledRecord::from(note))
}

/// The notes of the chord at `place` in `key`, one per interval label (`1`, `b3`, `5`, `b7`),
/// in order: the root by its place, the others from the root's letter. `accidentals` is the
/// fallback.
#[wasm_bindgen(js_name = spellChordInKey)]
pub fn spell_chord_in_key(
    key: &str,
    place: ChordPlaceValue,
    intervals: IntervalLabels,
    accidentals: Accidentals,
) -> Result<SpelledNotesValue, JsError> {
    let key: Key = key.parse()?;
    let place: PlaceRecord = serde_wasm_bindgen::from_value(place.into())
        .map_err(|err| JsError::new(&format!("not a chord place: {err}")))?;
    let labels: Vec<String> = serde_wasm_bindgen::from_value(intervals.into())
        .map_err(|err| JsError::new(&format!("not a list of interval labels: {err}")))?;
    let intervals = labels
        .iter()
        .map(|label| label.parse::<Interval>())
        .collect::<Result<Vec<_>, _>>()?;
    let notes: Vec<SpelledRecord> = key
        .chord(place.into_place()?, &intervals, accidentals.try_into()?)
        .into_iter()
        .map(SpelledRecord::from)
        .collect();
    crate::records::to_js(&notes)
}
