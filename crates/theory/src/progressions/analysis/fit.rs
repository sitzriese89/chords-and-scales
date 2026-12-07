//! Keys that fit chords typed as symbols.

use std::cmp::Reverse;

use crate::chords::{ChordCatalog, ChordSymbol};
use crate::lookup::{NoteSet, ScaleSearch, find_scales};
use crate::notes::{Accidentals, Key, Mode, NoteName, PitchClass};
use crate::scales::ScaleCatalog;

/// How many keys callers get when they have no preference.
pub const DEFAULT_KEY_LIMIT: usize = 6;

/// A key that fits a list of chords: a [`keys_that_fit`] result.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct KeyFit {
    pub key: Key,
    /// For each chord, in order, whether all its notes (and its bass) are in the key.
    pub diatonic: Vec<bool>,
    /// The chords' notes that are not in the key, ascending from the tonic, named by key.
    pub outside: Vec<NoteName>,
}

impl KeyFit {
    /// How many of the chords are diatonic.
    pub fn diatonic_count(&self) -> usize {
        self.diatonic.iter().filter(|&&fits| fits).count()
    }
}

/// The major and minor keys that fit `chords`, best first, at most `limit`.
///
/// The candidates come from the scale finder (ADR-31): the built-in major and natural minor
/// scales on every root, with the notes of all the chords as the input, so a key lacking some
/// notes is still found. A key with no diatonic chord is left out. They are ranked by:
///
/// 1. how many chords are diatonic (every note and the bass in the key), most first;
/// 2. the tonic chord at the ends: the last chord on the tonic with the key's 3rd (major or
///    minor) counts 2, the first 1, so `Am F C G Am` is A minor and `C Am F G` C major;
/// 3. how many of the notes are outside the key, fewest first;
/// 4. fewer sharps or flats in the signature, then major before minor.
///
/// A pitch class with two key names (D♭/C♯, G♭/F♯, C♭/B major) is named as the chords spell
/// their roots and basses, and otherwise with fewer sharps or flats. A chord id the catalog
/// doesn't have counts as its root (and bass) alone.
pub fn keys_that_fit(chords: &[ChordSymbol], catalog: &ChordCatalog, limit: usize) -> Vec<KeyFit> {
    let notes: Vec<Vec<PitchClass>> = chords
        .iter()
        .map(|chord| {
            let root = chord.root.pitch_class();
            let mut notes = catalog
                .get(&chord.chord_id)
                .map_or_else(|| vec![root], |found| found.pitch_classes(root));
            notes.extend(chord.bass.map(|bass| bass.pitch_class()));
            notes
        })
        .collect();
    let set = NoteSet::new(notes.iter().flatten().copied(), None);
    let search = ScaleSearch {
        max_missing: 12,
        limit: usize::MAX,
    };
    let typed: Vec<NoteName> = chords
        .iter()
        .flat_map(|chord| std::iter::once(chord.root).chain(chord.bass))
        .collect();

    let mut fits: Vec<(KeyFit, u8, usize)> =
        find_scales(ScaleCatalog::builtin(), &set, Accidentals::Sharps, search)
            .into_iter()
            .filter_map(|found| {
                let mode = [Mode::Major, Mode::Minor]
                    .into_iter()
                    .find(|mode| mode.scale_id() == found.scale.id())?;
                let key = name_key(found.root.pitch_class(), mode, &typed)?;
                let in_key = |pc: &PitchClass| key.degree_of(*pc).is_some();
                let diatonic: Vec<bool> =
                    notes.iter().map(|notes| notes.iter().all(in_key)).collect();
                if !diatonic.contains(&true) {
                    return None;
                }
                let outside = found
                    .unmatched
                    .iter()
                    .map(|name| key.spell(name.pitch_class(), Accidentals::Sharps).name)
                    .collect();
                let ends = u8::from(on_tonic(key, chords.first(), catalog))
                    + 2 * u8::from(on_tonic(key, chords.last(), catalog));
                Some((
                    KeyFit {
                        key,
                        diatonic,
                        outside,
                    },
                    ends,
                    found.unmatched.len(),
                ))
            })
            .collect();
    fits.sort_by_key(|(fit, ends, outside)| {
        (
            Reverse(fit.diatonic_count()),
            Reverse(*ends),
            *outside,
            fit.key.signature().fifths().unsigned_abs(),
            fit.key.mode() != Mode::Major,
        )
    });
    fits.into_iter()
        .take(limit)
        .map(|(fit, _, _)| fit)
        .collect()
}

/// The key of `mode` on `tonic` with at most seven sharps or flats ([`Key::list`]) that names
/// the most of `typed` as typed, then the one with fewer sharps or flats.
fn name_key(tonic: PitchClass, mode: Mode, typed: &[NoteName]) -> Option<Key> {
    Key::list(mode)
        .into_iter()
        .filter(|key| key.tonic().pitch_class() == tonic)
        .max_by_key(|key| {
            let matches = typed
                .iter()
                .filter(|&&name| key.spell(name.pitch_class(), Accidentals::Sharps).name == name)
                .count();
            (matches, Reverse(key.signature().fifths().unsigned_abs()))
        })
}

/// Whether `chord` is on the tonic of `key` with the key's 3rd.
fn on_tonic(key: Key, chord: Option<&ChordSymbol>, catalog: &ChordCatalog) -> bool {
    let Some(chord) = chord else {
        return false;
    };
    let third = key.mode().semitones()[2];
    chord.root.pitch_class() == key.tonic().pitch_class()
        && catalog.get(&chord.chord_id).is_some_and(|found| {
            let semitones: Vec<u8> = found.formula().semitones().map(|s| s % 12).collect();
            semitones.contains(&third) && !semitones.contains(&(7 - third))
        })
}
