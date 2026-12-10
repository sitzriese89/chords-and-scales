//! WebAssembly bindings for the `theory` crate.
//!
//! A thin layer: one module per core area, no theory logic here (ADR-2). The app builds it
//! with `wasm-pack` (`pnpm --dir app wasm`, ADR-14).

mod chords;
mod fretboard;
mod harmonize;
mod keys;
mod lookup;
mod meta;
mod notes;
mod positions;
mod progressions;
mod records;
mod scales;
mod symbols;
mod tags;
mod user_files;
mod voice_leading;
mod voicings;

pub use chords::{
    chord_interval_labels_js, chord_notes, get_chord, list_chords, new_chord_id, set_user_chords,
    write_chords_toml,
};
pub use fretboard::{
    fretboard_positions, get_tuning, list_tunings, new_tuning_id, set_user_tunings,
    write_tunings_toml,
};
pub use harmonize::{Stacking, harmonize_scale};
pub use keys::{
    borrowed_chords, borrowed_from, circle_of_fifths, circle_place, key_chords, parent_key,
    pivot_chords, related_keys, secondary_dominants,
};
pub use lookup::{find_scales_js, lookup_chords_js};
pub use meta::version;
pub use notes::{
    Accidentals, KeyMode, format_interval, format_note, format_note_name, interval_label,
    interval_semitones, key_info, list_keys, note_from_parts, note_parts, parallel_key, parse_note,
    pitch_class_of, relative_key, spell_chord_in_key, spell_in_key, spell_pitch_class,
};
pub use positions::{fret_window_positions, three_nps_patterns};
pub use progressions::capo_options_js;
pub use progressions::progression_catalog;
pub use progressions::{analyze_progression, keys_that_fit_js};
pub use progressions::{chord_scales_js, chord_substitutes, next_chords_js};
pub use progressions::{
    format_nashville, format_numeral, parallel_progression, parse_nashville, parse_numeral,
    parse_progressions_js, progression_view, transpose_progression, transpose_progression_to,
    write_progressions_js,
};
pub use scales::{
    get_scale, list_scales, new_scale_id, scale_notes, set_user_scales, write_scales_toml,
};
pub use symbols::{SymbolStyle, format_chord_symbol, parse_chord_symbol};
pub use tags::{chord_tags, list_tags, scale_tags, set_user_tag_rules};
pub use voice_leading::voice_lead;
pub use voicings::chord_voicings;
