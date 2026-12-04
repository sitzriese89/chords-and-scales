//! Key relationships for the circle of fifths (SPEC §4.1, ADR-71, ADR-77).
//!
//! Built on [`Key`] (ADR-75), which already knows a key's signature, scale, relative, parallel
//! and enharmonic partner. This module adds what the Circle page shows around a key:
//!
//! - [`circle_of_fifths`]: the keys of a mode in twelve places, clockwise from no sharps or
//!   flats, with both names at six o'clock (F♯/G♭ in major); [`circle_place`] finds a key's.
//! - [`related_keys`]: relative, parallel, dominant and subdominant keys and their relatives,
//!   which make the closely related keys; [`parent_key`] is a mode's major key.
//! - [`key_chords`]: the key's triads or seventh chords with their numerals, from Harmonize
//!   (ADR-30), spelled by key.
//! - [`pivot_chords`]: chords diatonic to two keys, with their numeral in each.
//! - [`secondary_dominants`] and [`borrowed_chords`]: chromatic chords spelled by their place
//!   in the key (ADR-72).

mod chords;
mod circle;
mod relations;

#[cfg(test)]
mod tests;

pub use chords::{
    KeyChord, KeyTone, borrowed_chords, borrowed_from, key_chords, pivot_chords,
    secondary_dominants,
};
pub use circle::{CIRCLE_PLACES, circle_of_fifths, circle_place};
pub use relations::{RelatedKey, Relation, parent_key, related_keys};

#[cfg(doc)]
use crate::notes::Key;
