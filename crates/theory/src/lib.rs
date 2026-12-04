//! Pure music theory for Chords & Scales.
//!
//! No IO, no UI, no `wasm-bindgen`: everything here is testable with `cargo test` (ADR-2).
//! The frontend reaches it through the `theory-wasm` crate.

mod catalog_file;
pub mod chords;
pub mod formula;
pub mod fretboard;
pub mod harmonize;
pub mod keys;
pub mod lookup;
pub mod notes;
pub mod numerals;
pub mod position_fingers;
pub mod progressions;
pub mod scale_positions;
pub mod scales;
pub mod tags;
pub mod tuning;
pub mod voicings;

pub use catalog_file::CatalogError;
pub use chords::{
    Chord, ChordCatalog, ChordError, ChordFamily, ChordNote, ChordSpec, ParsedChords,
    chord_interval_labels, parse_user_chords, write_chords,
};
pub use chords::{
    ChordSymbol, SymbolError, SymbolErrorKind, SymbolStyle, format_symbol, parse_symbol,
};
pub use formula::{Formula, FormulaError};
pub use fretboard::{FretboardError, Position, positions};
pub use harmonize::{
    HarmonizedChord, HarmonizedDegree, NumeralMark, NumeralSeventh, RomanNumeral, Stacking,
    harmonize,
};
pub use keys::{
    CIRCLE_PLACES, KeyChord, KeyTone, RelatedKey, Relation, borrowed_chords, borrowed_from,
    circle_of_fifths, circle_place, key_chords, parent_key, pivot_chords, related_keys,
    secondary_dominants,
};
pub use lookup::{ChordMatch, NoteSet, ScaleMatch, ScaleSearch, find_scales, lookup_chords};
pub use notes::{
    Accidental, Accidentals, ChordPlace, Degree, Glyphs, Interval, Key, KeySignature, Letter, Mode,
    Note, NoteName, ParseError, PitchClass, Spelled, Spelling,
};
pub use numerals::{NashvilleNumber, Numeral, NumeralError, NumeralErrorKind};
pub use position_fingers::{FretCell, three_nps_fingers, window_fingers};
pub use progressions::{
    ChordBass, ChordRoot, ParsedProgressions, Progression, ProgressionChord, ProgressionFileError,
    ProgressionWarning, ProgressionWriteError, TimeSignature, parse_progressions,
    write_progressions,
};
pub use scale_positions::{ThreeNpsPattern, fret_window, three_notes_per_string};
pub use scales::{
    CUSTOM_FAMILY, ParsedScales, Scale, ScaleCatalog, ScaleError, ScaleFamily, ScaleNote, Source,
    parse_user_scales, write_scales,
};
pub use tags::{Feature, Features, ItemKind, ParsedTagRules, TagRule, TagRuleError, TagRules};
pub use tuning::{
    InstrumentKind, ParsedTunings, Tuning, TuningCatalog, TuningError, TuningFileError,
    TuningItemError, builtin_tunings, parse_tunings, write_tunings,
};
pub use voicings::{Barre, VoicedNote, Voicing, VoicingError, VoicingOptions, voicings};

/// The version of the theory core, as set in the workspace `Cargo.toml`.
pub fn version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn version_is_major_minor_patch() {
        let parts: Vec<&str> = version().split('.').collect();
        assert_eq!(parts.len(), 3, "version {:?}", version());
        for part in parts {
            assert!(part.parse::<u32>().is_ok(), "version {:?}", version());
        }
    }
}
