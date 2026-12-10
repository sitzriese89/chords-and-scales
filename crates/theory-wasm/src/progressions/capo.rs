//! The capo helper (`theory::progressions::capo`, ADR-82).
//!
//! Takes a `ProgressionData`, the neck as `voiceLead` does without the capo (a `Tuning`
//! object and a fret count), the spelling fallback and symbol style for the shapes' names, and
//! optional `VoicingOptions`. Returns every capo fret from 0 to 7, best first, each with the
//! shapes' key and names as played (spelled by the core, Unicode) and the shapes as `voiceLead`
//! gives them in Open shapes mode. Chords are looked up in the current chord catalog, user
//! chords included. Invalid input throws a JS `Error`.

use serde::Serialize;
use theory::progressions::capo::{CapoOption, capo_options};
use theory::{ChordCatalog, Glyphs};
use wasm_bindgen::prelude::*;

use super::{ProgressionDataValue, progression_arg};
use crate::chords::with_catalog;
use crate::notes::Accidentals;
use crate::records::{small, to_js, tuning_arg};
use crate::symbols::SymbolStyle;
use crate::voice_leading::LeadRecord;
use crate::voicings::{OptionsRecord, VoicingOptionsArg, VoicingTuning};

#[wasm_bindgen(typescript_custom_section)]
const TYPES: &'static str = r#"
/** One capo fret for a progression, as `capoOptions` ranks them (ADR-82). */
export interface CapoOption {
  /** The capo fret, 0 for none. */
  capo: number;
  /** The key the shapes are in: the progression's key a capo's semitones lower (`C major`). */
  shapeKey: string;
  /**
   * The shapes' names as played, one per chord, spelled in `shapeKey` (`C`, `G`, `Am`, `F` for
   * E♭–B♭–Cm–A♭ with a capo on 3); null for a chord the catalog lacks.
   */
  shapes: (string | null)[];
  /** The shapes at this capo, voice-led in Open shapes mode; frets are absolute. */
  leading: VoiceLeading;
  /** The ranking cost (ADR-82): lower is more playable; comparable across capos. */
  cost: number;
  /** Open strings (the capo fret) over all shapes. */
  openStrings: number;
  /** Shapes that need a barre. */
  barres: number;
  /** The widest shape's fretted span, in frets (0 with only open strings). */
  widest: number;
  /** Chords with no shape at this capo; they rank a capo below every capo with fewer. */
  missing: number;
}
"#;

#[wasm_bindgen]
extern "C" {
    #[wasm_bindgen(typescript_type = "CapoOption[]")]
    pub type CapoOptions;
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CapoRecord {
    capo: u8,
    shape_key: String,
    shapes: Vec<Option<String>>,
    leading: LeadRecord,
    cost: i32,
    open_strings: usize,
    barres: usize,
    widest: u8,
    missing: usize,
}

fn record(
    option: &CapoOption,
    catalog: &ChordCatalog,
    accidentals: theory::Accidentals,
    style: theory::SymbolStyle,
) -> CapoRecord {
    CapoRecord {
        capo: option.capo,
        shape_key: option.shape_key().format(Glyphs::Unicode),
        shapes: option.shape_symbols(catalog, accidentals, style),
        leading: LeadRecord::from(&option.leading),
        cost: option.cost,
        open_strings: option.open_strings,
        barres: option.barres,
        widest: option.widest,
        missing: option.missing,
    }
}

/// Every capo fret from 0 to 7 for `progression` on a neck of `frets` frets (12 to 27) in
/// `tuning`, best first: the shapes voice-led in Open shapes mode at each, named as played in
/// `style` with `accidentals` as the fallback, ranked by how playable they are (ADR-82). Locked
/// shapes and the start fret are not used; the other `options` apply at every capo.
#[wasm_bindgen(js_name = capoOptions)]
pub fn capo_options_js(
    progression: ProgressionDataValue,
    tuning: VoicingTuning,
    frets: u32,
    accidentals: Accidentals,
    style: SymbolStyle,
    options: Option<VoicingOptionsArg>,
) -> Result<CapoOptions, JsError> {
    let progression = progression_arg(progression.into())?;
    let tuning = tuning_arg(tuning.into())?;
    let frets = small(frets, "frets")?;
    let accidentals = accidentals.try_into()?;
    let style = style.try_into()?;
    let record_options: OptionsRecord = match options {
        Some(options) => serde_wasm_bindgen::from_value(options.into())
            .map_err(|err| JsError::new(&format!("not voicing options: {err}")))?,
        None => OptionsRecord::default(),
    };
    let constraints = record_options
        .into_options()
        .map_err(|err| JsError::new(&err))?;
    with_catalog(|catalog| {
        let ranked = capo_options(&progression, catalog, &tuning, frets, &constraints)
            .map_err(|err| JsError::new(&err.to_string()))?;
        to_js(
            &ranked
                .iter()
                .map(|option| record(option, catalog, accidentals, style))
                .collect::<Vec<_>>(),
        )
    })
}
