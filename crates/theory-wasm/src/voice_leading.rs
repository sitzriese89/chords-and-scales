//! Voice leading across a progression (`theory::progressions::voice_leading`, ADR-71, ADR-79).
//!
//! Takes a `ProgressionData` (`progressions.rs`), the neck as `chordVoicings` does (a `Tuning`
//! object, fret count, capo) and optional `VoiceLeadingOptions`: the voicing constraints of
//! `chordVoicings` plus the mode and, for Stay in position, the window. Returns one shape per
//! chord, a `ChordVoicing` as `chordVoicings` gives it, with the change from the chord before.
//! Chords are looked up in the current chord catalog, user chords included. Invalid input
//! throws a JS `Error`; an unknown chord or one with no playable shape gets `voicing: null`.

use serde::{Deserialize, Serialize};
use theory::progressions::voice_leading::{
    Transition, VoiceLeading, VoiceLeadingMode, VoiceLeadingOptions, voice_lead as lead,
};
use wasm_bindgen::prelude::*;

use crate::chords::with_catalog;
use crate::progressions::{ProgressionDataValue, progression_arg};
use crate::records::{small, to_js, tuning_arg};
use crate::voicings::{OptionsRecord, VoicingRecord, VoicingTuning};

#[wasm_bindgen(typescript_custom_section)]
const TS_TYPES: &str = r#"
/**
 * How `voiceLead` chooses shapes (ADR-79): `smoothest` (fewest frets moved, notes held),
 * `stay-in-position` (every shape in one fret window), `open-shapes` (open strings low on the
 * neck), `as-chosen` (each chord's locked shape, or its best-ranked one).
 */
export type VoiceLeadingMode = 'smoothest' | 'stay-in-position' | 'open-shapes' | 'as-chosen';

/**
 * What `voiceLead` may do: the constraints of `chordVoicings` (`limit` is the candidates per
 * chord, default 50), the mode (default `smoothest`) and the window. Every field is optional.
 */
export interface VoiceLeadingOptions extends VoicingOptions {
  mode?: VoiceLeadingMode;
  /**
   * Stay in position: the window's first fret (absolute, above the capo); absent or null lets
   * the search choose. The window is 5 frets. Other modes ignore it.
   */
  window?: number | null;
}

/** The change from one chord's shape to the next. */
export interface VoiceLeadingStep {
  /** The pitch classes both shapes sound (the notes kept), ascending. */
  kept: number[];
  /** Fretboard strings (1 = highest) whose note stays on the same fret. */
  held: number[];
  /** Frets the notes move, summed over the strings both shapes play. */
  fretsMoved: number;
  /** What the change costs (ADR-79); lower is smoother, may be negative. */
  cost: number;
}

/** One chord of a voice-led progression. */
export interface VoiceLedChord {
  /** The chosen shape; null for an unknown chord or one with no playable shape. */
  voicing: ChordVoicing | null;
  /** Whether it is the chord's locked shape (a lock that doesn't fit the chord is dropped). */
  locked: boolean;
  /** The change from the chord before; null for the first and next to a chord with no shape. */
  fromPrevious: VoiceLeadingStep | null;
}

/** A `voiceLead` result: one entry per chord, in order. */
export interface VoiceLeading {
  chords: VoiceLedChord[];
  /** The total cost of the choice (ADR-79). */
  cost: number;
  /** Stay in position: the window's first fret; null in the other modes. */
  window: number | null;
}
"#;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(typescript_type = "VoiceLeadingOptions")]
    pub type VoiceLeadingOptionsArg;
}

#[derive(Deserialize, Clone, Copy, Default)]
#[serde(rename_all = "kebab-case")]
enum ModeRecord {
    #[default]
    Smoothest,
    StayInPosition,
    OpenShapes,
    AsChosen,
}

impl From<ModeRecord> for VoiceLeadingMode {
    fn from(mode: ModeRecord) -> Self {
        match mode {
            ModeRecord::Smoothest => Self::Smoothest,
            ModeRecord::StayInPosition => Self::StayInPosition,
            ModeRecord::OpenShapes => Self::OpenShapes,
            ModeRecord::AsChosen => Self::AsChosen,
        }
    }
}

/// The voice-leading fields of a `VoiceLeadingOptions` object; the constraints are read as an
/// `OptionsRecord` from the same object.
#[derive(Deserialize, Default)]
struct LeadingRecord {
    mode: Option<ModeRecord>,
    window: Option<u32>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StepRecord {
    kept: Vec<u8>,
    held: Vec<u8>,
    frets_moved: u32,
    cost: i32,
}

impl From<&Transition> for StepRecord {
    fn from(step: &Transition) -> Self {
        Self {
            kept: step.kept.iter().map(|pc| pc.value()).collect(),
            held: step.held.clone(),
            frets_moved: step.frets_moved,
            cost: step.cost,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ChordRecord {
    voicing: Option<VoicingRecord>,
    locked: bool,
    from_previous: Option<StepRecord>,
}

/// A `VoiceLeading` object (also part of `capoOptions`' results).
#[derive(Serialize)]
pub(crate) struct LeadRecord {
    chords: Vec<ChordRecord>,
    cost: i32,
    window: Option<u8>,
}

impl From<&VoiceLeading> for LeadRecord {
    fn from(led: &VoiceLeading) -> Self {
        Self {
            chords: led
                .chords
                .iter()
                .map(|chord| ChordRecord {
                    voicing: chord.voicing.as_ref().map(VoicingRecord::from),
                    locked: chord.locked,
                    from_previous: chord.from_previous.as_ref().map(StepRecord::from),
                })
                .collect(),
            cost: led.cost,
            window: led.window,
        }
    }
}

fn options_arg(options: Option<VoiceLeadingOptionsArg>) -> Result<VoiceLeadingOptions, JsError> {
    let Some(options) = options else {
        return Ok(VoiceLeadingOptions::default());
    };
    let value: JsValue = options.into();
    let not =
        |err: serde_wasm_bindgen::Error| JsError::new(&format!("not voice-leading options: {err}"));
    let constraints: OptionsRecord = serde_wasm_bindgen::from_value(value.clone()).map_err(not)?;
    let leading: LeadingRecord = serde_wasm_bindgen::from_value(value).map_err(not)?;
    Ok(VoiceLeadingOptions {
        mode: leading.mode.unwrap_or_default().into(),
        constraints: constraints
            .into_options()
            .map_err(|err| JsError::new(&err))?,
        window: leading
            .window
            .map(|fret| small(fret, "window fret"))
            .transpose()?,
    })
}

/// One shape per chord of `progression` on a neck of `frets` frets (12 to 27) in `tuning` with
/// a capo on fret `capo` (0 = none), chosen by voice leading (ADR-79): locked shapes stay and
/// the others are chosen around them.
#[wasm_bindgen(js_name = voiceLead, unchecked_return_type = "VoiceLeading")]
pub fn voice_lead(
    progression: ProgressionDataValue,
    tuning: VoicingTuning,
    frets: u32,
    capo: u32,
    options: Option<VoiceLeadingOptionsArg>,
) -> Result<JsValue, JsError> {
    let progression = progression_arg(progression.into())?;
    let tuning = tuning_arg(tuning.into())?;
    let frets = small(frets, "frets")?;
    let capo = small(capo, "capo fret")?;
    let options = options_arg(options)?;
    let led = with_catalog(|catalog| lead(&progression, catalog, &tuning, frets, capo, &options))
        .map_err(|err| JsError::new(&err.to_string()))?;
    to_js(&LeadRecord::from(&led))
}
