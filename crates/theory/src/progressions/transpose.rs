//! Transposing a progression and switching it to the parallel key (ADR-76).

use super::{ChordBass, ChordRoot, Progression, ProgressionChord};
use crate::chords::ChordCatalog;
use crate::harmonize::name_chord;
use crate::notes::{Accidentals, ChordPlace, Degree, Key, Mode, NoteName, PitchClass, Spelling};
use crate::numerals::degree_at;

impl Progression {
    /// The progression `semitones` higher (lower if negative), in the same mode. The new key is
    /// the one of the 15 with at most seven sharps or flats ([`Key::list`]) on that pitch, the
    /// one with fewer if there are two (D♭ major, not C♯), and on the side of the old key's
    /// signature when both have six (F♯ from a sharp key, G♭ from a flat one or C). A whole
    /// number of octaves changes nothing. See [`Progression::transposed_to`] for the chords.
    pub fn transposed(&self, semitones: i32) -> Self {
        if semitones.rem_euclid(12) == 0 {
            return self.clone();
        }
        let pitch_class = self.key.tonic().pitch_class().transpose(semitones);
        let sharps = self.key.signature().fifths() > 0;
        let key = Key::list(self.key.mode())
            .into_iter()
            .filter(|key| key.tonic().pitch_class() == pitch_class)
            .min_by_key(|key| {
                let fifths = key.signature().fifths();
                (fifths.unsigned_abs(), (fifths > 0) != sharps)
            })
            .expect("every pitch class has a key of up to seven sharps or flats");
        self.with_key(key)
    }

    /// The progression on `tonic`, in the same mode, or `None` if that key can't be spelled
    /// (`B## major`). Chords by place keep their place, so they follow the key; a root or bass
    /// given as a note moves by the same interval and keeps its letter distance from the tonic
    /// (`F♯` in D major is `G` in E♭ major), falling back to the new key's side of sharps or
    /// flats where that would need more than a double sharp or flat. Locked shapes are dropped
    /// when the pitch changes: they no longer fit.
    pub fn transposed_to(&self, tonic: NoteName) -> Option<Self> {
        Key::new(tonic, self.key.mode()).map(|key| self.with_key(key))
    }

    /// The progression in the parallel key of `mode` (C major → C minor), keeping degrees, or
    /// `None` if that key can't be spelled:
    ///
    /// - A chord on a degree of the key with the key's own triad or seventh chord there becomes
    ///   the new key's chord of the same size on that degree (`vi` in C major is `♭VI`'s A♭
    ///   in C minor, written `VI`; `V7` becomes `v7`). The new chord is looked up in `catalog`;
    ///   if it has none, the chord stays.
    /// - Other chords on a natural degree keep their degree and chord (`II7` stays D7).
    /// - A raised or lowered degree (a root, a secondary chord's target or a bass) keeps its
    ///   pitch, written for the new mode: `♭VI` in C major is A♭, so it is `VI` in C minor.
    /// - Notes stay as they are: the tonic doesn't move.
    ///
    /// Shapes are dropped from chords whose notes change.
    pub fn with_parallel(&self, mode: Mode, catalog: &ChordCatalog) -> Option<Self> {
        let key = self.key.parallel(mode)?;
        let old = self.key.mode();
        let altered = |degree: Degree| keep_pitch(degree, old, mode);
        let chords = self
            .chords
            .iter()
            .map(|chord| {
                let mut new = chord.clone();
                new.root = match chord.root {
                    ChordRoot::Place(ChordPlace::Degree(degree)) => {
                        if degree.accidental().semitones() == 0
                            && let Some(id) =
                                diatonic_in(&chord.chord_id, degree.number(), old, mode, catalog)
                        {
                            new.chord_id = id;
                        }
                        ChordRoot::Place(ChordPlace::Degree(altered(degree)))
                    }
                    ChordRoot::Place(ChordPlace::Secondary { degree, target }) => {
                        ChordRoot::Place(ChordPlace::Secondary {
                            degree,
                            target: altered(target),
                        })
                    }
                    ChordRoot::Place(ChordPlace::TritoneSubstitute { target }) => {
                        ChordRoot::Place(ChordPlace::TritoneSubstitute {
                            target: altered(target),
                        })
                    }
                    ChordRoot::Note(name) => ChordRoot::Note(name),
                };
                new.bass = chord.bass.map(|bass| match bass {
                    ChordBass::Degree(degree) => ChordBass::Degree(altered(degree)),
                    note => note,
                });
                if sound(chord, self.key) != sound(&new, key) {
                    new.shape = None;
                }
                new
            })
            .collect();
        Some(Self {
            key,
            chords,
            ..self.clone()
        })
    }

    /// The progression in `key`: places kept, notes moved with the tonic.
    fn with_key(&self, key: Key) -> Self {
        let old = self.key;
        let moved = old.tonic().pitch_class() != key.tonic().pitch_class();
        let chords = self
            .chords
            .iter()
            .map(|chord| {
                let mut new = chord.clone();
                if let ChordRoot::Note(name) = chord.root {
                    new.root = ChordRoot::Note(respell(name, old, key));
                }
                if let Some(ChordBass::Note(name)) = chord.bass {
                    new.bass = Some(ChordBass::Note(respell(name, old, key)));
                }
                if moved {
                    new.shape = None;
                }
                new
            })
            .collect();
        Self {
            key,
            chords,
            ..self.clone()
        }
    }
}

/// `name` moved from `old` to `new`: as many letters and semitones above the new tonic as it
/// was above the old one, or past a double sharp or flat, the pitch by the new key's side.
fn respell(name: NoteName, old: Key, new: Key) -> NoteName {
    let steps = name.letter() as i32 - old.tonic().letter() as i32;
    let semitones = old
        .tonic()
        .pitch_class()
        .interval_to(name.pitch_class())
        .semitones();
    new.tonic()
        .shifted(steps, i32::from(semitones))
        .unwrap_or_else(|| {
            let accidentals = if new.signature().fifths() > 0 {
                Accidentals::Sharps
            } else {
                Accidentals::Flats
            };
            let pitch_class = new.tonic().pitch_class().transpose(i32::from(semitones));
            Spelling::new(accidentals).spell(pitch_class)
        })
}

/// A raised or lowered `degree` of `old`, as the degree of `new` with the same pitch; a natural
/// degree as it is.
fn keep_pitch(degree: Degree, old: Mode, new: Mode) -> Degree {
    let alteration = degree.accidental().semitones();
    if alteration == 0 {
        return degree;
    }
    let index = usize::from(degree.number()) - 1;
    degree_at(
        index,
        i32::from(old.semitones()[index]) + i32::from(alteration),
        new,
    )
}

/// The id of `new`'s chord on degree `number` if `chord_id` is `old`'s triad or seventh chord
/// there, with as many tones.
fn diatonic_in(
    chord_id: &str,
    number: u8,
    old: Mode,
    new: Mode,
    catalog: &ChordCatalog,
) -> Option<String> {
    let chord = catalog.get(chord_id)?;
    let semitones: Vec<u8> = chord.formula().semitones().collect();
    let size = semitones.len();
    if !(3..=4).contains(&size) || semitones != stack(old, number, size) {
        return None;
    }
    name_chord(catalog, &stack(new, number, size))
}

/// The `size` tones stacked in thirds from degree `number` of `mode`, in semitones above it.
fn stack(mode: Mode, number: u8, size: usize) -> Vec<u8> {
    let scale = mode.semitones();
    let index = usize::from(number) - 1;
    (0..size)
        .map(|tone| (scale[(index + 2 * tone) % 7] + 12 - scale[index]) % 12)
        .collect()
}

/// What a chord sounds like in `key`: its root, chord and bass, as pitch classes and id.
fn sound(chord: &ProgressionChord, key: Key) -> (PitchClass, &str, Option<PitchClass>) {
    (
        chord.root_name(key, Accidentals::Sharps).name.pitch_class(),
        chord.chord_id.as_str(),
        chord
            .bass_name(key, Accidentals::Sharps)
            .map(|bass| bass.name.pitch_class()),
    )
}
