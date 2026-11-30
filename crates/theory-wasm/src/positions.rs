//! Scale positions (`theory::scale_positions`): the fret window and 3-notes-per-string
//! patterns, and their fingers (`theory::position_fingers`).
//!
//! Takes the same inputs as `fretboardPositions`: a `Tuning` object, fret count, capo, the
//! scale as pitch classes 0 … 11 and the root. Returns `NotePosition`s (string 1 = highest,
//! absolute frets, ADR-18) in **tab order**: the lowest string first, then by fret. Invalid
//! input throws a JS `Error`. The tuning and position records are shared with `fretboard.rs`
//! (`records`).
//!
//! The finger functions take such a position back, as `NotePosition`s or anything with a
//! string and a fret, so they never generate it a second time.

use serde::{Deserialize, Serialize};
use theory::{FretCell, fret_window, three_notes_per_string, three_nps_fingers, window_fingers};
use wasm_bindgen::prelude::*;

use crate::records::{PositionRecord, pitch_classes_arg, small, to_js, to_pitch_class, tuning_arg};

#[wasm_bindgen(typescript_custom_section)]
const TS_TYPES: &str = r#"
/** A 3-notes-per-string pattern of a scale. */
export interface ScalePattern {
  /**
   * The scale degree it starts on, counted up from the root from 0: 0 starts on the root
   * (or the first scale note above it). A degree whose pattern doesn't fit on the neck is
   * missing from the list.
   */
  degree: number;
  /** Three positions per string, lowest string first, ascending in pitch. */
  positions: NotePosition[];
}

/** The finger that plays one note of a position. */
export interface NoteFinger {
  /** Fretboard coordinates: string 1 = highest, absolute fret. */
  string: number;
  fret: number;
  /**
   * 0 for an open string (the capo fret, with a capo), 1 (index) to 4 (little finger)
   * otherwise; null for a note without a sensible finger.
   */
  finger: number | null;
}
"#;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(typescript_type = "Tuning")]
    pub type PatternTuning;
    #[wasm_bindgen(typescript_type = "readonly number[]")]
    pub type ScalePitchClasses;
    #[wasm_bindgen(typescript_type = "NotePosition[]")]
    pub type WindowPositions;
    #[wasm_bindgen(typescript_type = "ScalePattern[]")]
    pub type ScalePatterns;
    #[wasm_bindgen(typescript_type = "readonly { string: number; fret: number }[]")]
    pub type PositionCells;
    #[wasm_bindgen(typescript_type = "NoteFinger[]")]
    pub type NoteFingers;
}

#[derive(Serialize)]
struct PatternRecord {
    degree: usize,
    positions: Vec<PositionRecord>,
}

#[derive(Deserialize)]
struct CellRecord {
    string: u8,
    fret: u8,
}

#[derive(Serialize)]
struct FingerRecord {
    string: u8,
    fret: u8,
    finger: Option<u8>,
}

fn cells_arg(positions: JsValue) -> Result<Vec<FretCell>, JsError> {
    let records: Vec<CellRecord> = serde_wasm_bindgen::from_value(positions)
        .map_err(|err| JsError::new(&format!("not a list of positions: {err}")))?;
    Ok(records
        .into_iter()
        .map(|CellRecord { string, fret }| FretCell { string, fret })
        .collect())
}

fn finger_records(cells: &[FretCell], fingers: Vec<Option<u8>>) -> Result<NoteFingers, JsError> {
    let records: Vec<FingerRecord> = cells
        .iter()
        .zip(fingers)
        .map(|(cell, finger)| FingerRecord {
            string: cell.string,
            fret: cell.fret,
            finger,
        })
        .collect();
    to_js(&records)
}

/// Every position of `pitchClasses` in the frets `start` to `start + span - 1`: exactly the
/// `fretboardPositions` output inside the window, so frets below the capo or past the last
/// fret give nothing. Ordered for tab: lowest string first, then by fret.
#[wasm_bindgen(js_name = fretWindow)]
pub fn fret_window_positions(
    tuning: PatternTuning,
    frets: u32,
    capo: u32,
    pitch_classes: ScalePitchClasses,
    root: u32,
    start: u32,
    span: u32,
) -> Result<WindowPositions, JsError> {
    let result = fret_window(
        &tuning_arg(tuning.into())?,
        small(frets, "frets")?,
        small(capo, "capo fret")?,
        &pitch_classes_arg(pitch_classes.into())?,
        to_pitch_class(root)?,
        small(start, "start fret")?,
        small(span, "fret span")?,
    )?;
    to_js(&result.iter().map(PositionRecord::from).collect::<Vec<_>>())
}

/// The 3-notes-per-string patterns of the scale `pitchClasses` (degrees counted up from
/// `root`), one per degree, each at the lowest octave that fits between the capo and the last
/// fret; a pattern that doesn't fit at all is left out. Ordered by degree.
#[wasm_bindgen(js_name = threeNotesPerString)]
pub fn three_nps_patterns(
    tuning: PatternTuning,
    frets: u32,
    capo: u32,
    pitch_classes: ScalePitchClasses,
    root: u32,
) -> Result<ScalePatterns, JsError> {
    let patterns = three_notes_per_string(
        &tuning_arg(tuning.into())?,
        small(frets, "frets")?,
        small(capo, "capo fret")?,
        &pitch_classes_arg(pitch_classes.into())?,
        to_pitch_class(root)?,
    )?;
    to_js(
        &patterns
            .iter()
            .map(|pattern| PatternRecord {
                degree: pattern.degree,
                positions: pattern.positions.iter().map(PositionRecord::from).collect(),
            })
            .collect::<Vec<_>>(),
    )
}

/// The finger of each of `positions`, the `fretWindow` starting on fret `start` with a capo on
/// `capo` (0 for none), in the same order.
#[wasm_bindgen(js_name = fretWindowFingers)]
pub fn fret_window_fingers(
    positions: PositionCells,
    capo: u32,
    start: u32,
) -> Result<NoteFingers, JsError> {
    let cells = cells_arg(positions.into())?;
    let fingers = window_fingers(
        &cells,
        small(capo, "capo fret")?,
        small(start, "start fret")?,
    );
    finger_records(&cells, fingers)
}

/// The finger of each of `positions`, one pattern of `threeNotesPerString` with a capo on
/// `capo` (0 for none), in the same order.
#[wasm_bindgen(js_name = threeNotesPerStringFingers)]
pub fn three_nps_pattern_fingers(
    positions: PositionCells,
    capo: u32,
) -> Result<NoteFingers, JsError> {
    let cells = cells_arg(positions.into())?;
    let fingers = three_nps_fingers(&cells, small(capo, "capo fret")?);
    finger_records(&cells, fingers)
}
