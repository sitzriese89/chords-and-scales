//! Keys and spelling by key (ADR-72, ADR-75).
//!
//! On the Progressions and Circle pages notes are named by key, not by the global sharp/flat
//! preference: a key's seven degrees take consecutive letters from the tonic's, so E♭ major is
//! E♭ F G A♭ B♭ C D and F♯ major has E♯. Notes outside the key and chords are named from their
//! place in the key ([`Key::spell`], [`Key::chord`]). Where that would need more than a double
//! sharp or flat, the name falls back to the preference and says so ([`Spelled::fallback`]).

mod mode;
mod place;

#[cfg(test)]
mod tests;

use std::fmt;
use std::str::FromStr;

pub use mode::Mode;
pub use place::{ChordPlace, Degree};

use super::accidental::{Accidental, Glyphs};
use super::error::ParseError;
use super::interval::Interval;
use super::name::{Letter, NoteName};
use super::pitch::PitchClass;
use super::spelling::{Accidentals, Spelling};

/// Semitones of the major-scale degrees 1 … 7, for secondary chords.
const MAJOR: [u8; 7] = [0, 2, 4, 5, 7, 9, 11];

/// How a note outside the key is named, by its semitones above the tonic: the lowered degrees
/// of the parallel minor (♭2 ♭3 ♭6 ♭7), the raised degrees of the parallel major (3 6 7) and
/// ♯4, the leading tone of the dominant: the degree number whose letter each takes.
const CHROMATIC: [u8; 12] = [1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7];

/// A note named by key: the name, and whether it fell back to the global sharp/flat preference
/// because spelling it by key would need more than a double sharp or flat.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Spelled {
    pub name: NoteName,
    /// True if `name` is the preference's spelling, not the key's.
    pub fallback: bool,
}

impl Spelled {
    fn by_key(name: NoteName) -> Self {
        Self {
            name,
            fallback: false,
        }
    }

    /// `name` if there is one, else the preference's name for `pitch_class`, flagged.
    fn or_fallback(
        name: Option<NoteName>,
        pitch_class: PitchClass,
        accidentals: Accidentals,
    ) -> Self {
        name.map(Self::by_key).unwrap_or_else(|| Self {
            name: Spelling::new(accidentals).spell(pitch_class),
            fallback: true,
        })
    }
}

/// A key signature, as a place on the line of fifths: 3 is three sharps (F♯ C♯ G♯), -2 two
/// flats (B♭ E♭). Past seven, letters get a second sharp or flat: 8 is F𝄪 C♯ G♯ D♯ A♯ E♯ B♯.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct KeySignature {
    fifths: i8,
}

/// The letters in the order sharps are added to a signature (flats are added in reverse).
const SHARPS_ORDER: [Letter; 7] = [
    Letter::F,
    Letter::C,
    Letter::G,
    Letter::D,
    Letter::A,
    Letter::E,
    Letter::B,
];

impl KeySignature {
    /// Sharps (positive) or flats (negative), counting a double sharp or flat twice: -14 … 14
    /// for the keys a [`Key`] can be.
    pub fn fifths(self) -> i8 {
        self.fifths
    }

    /// Whether the signature has sharps, flats or neither.
    pub fn accidental(self) -> Accidental {
        match self.fifths {
            0 => Accidental::Natural,
            sharps if sharps > 0 => Accidental::Sharp,
            _ => Accidental::Flat,
        }
    }

    /// The accidental the signature gives `letter`.
    pub fn accidental_of(self, letter: Letter) -> Accidental {
        let place = SHARPS_ORDER
            .iter()
            .position(|&l| l == letter)
            .expect("every letter is listed") as i32;
        let semitones = (i32::from(self.fifths) + 6 - place).div_euclid(7);
        i8::try_from(semitones)
            .ok()
            .and_then(Accidental::from_semitones)
            .expect("a key's signature has at most double sharps or flats")
    }

    /// The altered letters as the signature is written: sharps from F♯, flats from B♭, at most
    /// seven, each with its final accidental (F𝄪 for eight sharps).
    pub fn notes(self) -> Vec<NoteName> {
        let count = usize::from(self.fifths.unsigned_abs()).min(7);
        let letters: Vec<Letter> = if self.fifths >= 0 {
            SHARPS_ORDER.iter().copied().take(count).collect()
        } else {
            SHARPS_ORDER.iter().rev().copied().take(count).collect()
        };
        letters
            .into_iter()
            .map(|letter| NoteName::new(letter, self.accidental_of(letter)))
            .collect()
    }
}

/// A key: a tonic as spelled (letter and accidental) and a [`Mode`]: `E♭ major`, `C♯ minor`,
/// `D Dorian`, `A harmonic minor`.
///
/// Only keys whose seven degrees need at most a double sharp or flat exist ([`Key::new`]), so a
/// key's own notes are always spelled by key.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Key {
    tonic: NoteName,
    mode: Mode,
}

impl Key {
    /// The key of `mode` on `tonic`, or `None` if one of its degrees or its signature would
    /// need more than a double sharp or flat (`B## major`; `D𝄫 melodic minor`, whose signature
    /// is D𝄫 minor's).
    pub fn new(tonic: NoteName, mode: Mode) -> Option<Self> {
        let key = Self { tonic, mode };
        let signature = tonic.fifths() + mode.signature_offset();
        ((-14..=14).contains(&signature)
            && (1..=7).all(|number| key.altered_degree(number, 0).is_some()))
        .then_some(key)
    }

    pub fn tonic(self) -> NoteName {
        self.tonic
    }

    pub fn mode(self) -> Mode {
        self.mode
    }

    /// The 15 keys of `mode` that have at most seven sharps or flats, from seven flats to seven
    /// sharps: for major C♭ G♭ D♭ A♭ E♭ B♭ F C G D A E B F♯ C♯, for minor A♭ … A♯. Three
    /// pitch classes have two names (C♯/D♭, F♯/G♭, B/C♭ in major).
    pub fn list(mode: Mode) -> Vec<Self> {
        (-7..=7)
            .map(|fifths| {
                Self::with_signature(fifths, mode).expect("keys of up to seven accidentals exist")
            })
            .collect()
    }

    /// The key of `mode` with the signature `fifths`, if it can be spelled.
    fn with_signature(fifths: i32, mode: Mode) -> Option<Self> {
        NoteName::from_fifths(fifths - mode.signature_offset())
            .and_then(|tonic| Self::new(tonic, mode))
    }

    /// The key signature. Harmonic and melodic minor have the natural minor's: their raised
    /// degrees are written as accidentals.
    pub fn signature(self) -> KeySignature {
        let fifths = self.tonic.fifths() + self.mode.signature_offset();
        KeySignature {
            fifths: i8::try_from(fifths).expect("a key's signature is within -14 … 14"),
        }
    }

    /// The seven degrees, tonic first, on consecutive letters: E♭ F G A♭ B♭ C D for E♭ major.
    pub fn scale(self) -> [NoteName; 7] {
        std::array::from_fn(|index| {
            self.altered_degree(index as u8 + 1, 0)
                .expect("checked by Key::new")
        })
    }

    /// Which degree (1 … 7) of the key `pitch_class` is, if any.
    pub fn degree_of(self, pitch_class: PitchClass) -> Option<u8> {
        let semitones = self
            .tonic
            .pitch_class()
            .interval_to(pitch_class)
            .semitones();
        let index = self.mode.semitones().iter().position(|&s| s == semitones)?;
        Some(index as u8 + 1)
    }

    /// The same tonic in another mode (C major → C minor), if it can be spelled.
    pub fn parallel(self, mode: Mode) -> Option<Self> {
        Self::new(self.tonic, mode)
    }

    /// The key of `mode` with the same signature: C major's relative minor is A minor, its
    /// Dorian D Dorian; A harmonic minor's relative major is C major. `None` if it can't be
    /// spelled.
    pub fn relative(self, mode: Mode) -> Option<Self> {
        Self::with_signature(i32::from(self.signature().fifths), mode)
    }

    /// The same key under its other name, as long as that one has at most seven sharps or
    /// flats: C♯ major ↔ D♭ major, F♯ ↔ G♭, B ↔ C♭, G♯ major → A♭ major. `None` for keys whose
    /// other name would be a theoretical key (E major is not F♭ major).
    pub fn enharmonic(self) -> Option<Self> {
        let fifths = i32::from(self.signature().fifths);
        let other = match fifths {
            0 => return None,
            sharps if sharps > 0 => sharps - 12,
            flats => flats + 12,
        };
        if other.abs() > 7 {
            return None;
        }
        Self::with_signature(other, self.mode)
    }

    /// The name of `pitch_class` in this key. A degree of the key is the key's note; any other
    /// pitch class is named by its interval above the tonic: ♭2, ♭3, 3, ♯4, ♭6, 6, ♭7 or 7, so
    /// in C major E♭, A♭ and B♭ but F♯, and in A minor C♯, D♯, F♯ and G♯.
    pub fn spell(self, pitch_class: PitchClass, fallback: Accidentals) -> Spelled {
        if let Some(number) = self.degree_of(pitch_class) {
            return Spelled::by_key(self.scale()[usize::from(number) - 1]);
        }
        let semitones = self
            .tonic
            .pitch_class()
            .interval_to(pitch_class)
            .semitones();
        let number = CHROMATIC[usize::from(semitones)];
        let name = self
            .tonic
            .shifted(i32::from(number) - 1, i32::from(semitones));
        Spelled::or_fallback(name, pitch_class, fallback)
    }

    /// The name of `degree`: the key's note on that degree, raised or lowered by its accidental
    /// (`♭6` in C major is A♭, `♯4` is F♯).
    pub fn degree(self, degree: Degree, fallback: Accidentals) -> Spelled {
        let alteration = degree.accidental().semitones();
        let name = self.altered_degree(degree.number(), alteration);
        let pitch_class = self.degree_pitch_class(degree.number(), alteration);
        Spelled::or_fallback(name, pitch_class, fallback)
    }

    /// The name of the root of the chord at `place` (ADR-72): a degree as [`Key::degree`]; a
    /// secondary chord from its target's letter (V/ii in C is A, in E♭ C; vii°/V in C is F♯);
    /// a tritone substitute a minor second above its target (D♭ for the V of C).
    pub fn chord_root(self, place: ChordPlace, fallback: Accidentals) -> Spelled {
        let (target, degree) = match place {
            ChordPlace::Degree(degree) => return self.degree(degree, fallback),
            ChordPlace::Secondary { degree, target } => (target, degree),
            ChordPlace::TritoneSubstitute { target } => (
                target,
                Degree::new(2, Accidental::Flat).expect("2 is a degree"),
            ),
        };
        let target = self.degree(target, fallback);
        let index = usize::from(degree.number()) - 1;
        let semitones = i32::from(MAJOR[index]) + i32::from(degree.accidental().semitones());
        let name = target.name.shifted(index as i32, semitones);
        let pitch_class = target.name.pitch_class().transpose(semitones);
        let root = Spelled::or_fallback(name, pitch_class, fallback);
        Spelled {
            fallback: root.fallback || target.fallback,
            ..root
        }
    }

    /// The notes of the chord at `place` with these `intervals` above its root (the chord's
    /// labels, `1 b3 5 b7`), one per interval in order. The root is named by
    /// [`Key::chord_root`], each other note from the root's letter by its label, so `ii7` in
    /// E♭ is F A♭ C E♭. A note whose root fell back is flagged too.
    pub fn chord(
        self,
        place: ChordPlace,
        intervals: &[Interval],
        fallback: Accidentals,
    ) -> Vec<Spelled> {
        let root = self.chord_root(place, fallback);
        intervals
            .iter()
            .map(|&interval| {
                let pitch_class = root.name.pitch_class().up(interval);
                let note = Spelled::or_fallback(root.name.up(interval), pitch_class, fallback);
                Spelled {
                    fallback: note.fallback || root.fallback,
                    ..note
                }
            })
            .collect()
    }

    /// The key's note on degree `number` (1 … 7), altered by `alteration` semitones, if it can
    /// be spelled.
    fn altered_degree(self, number: u8, alteration: i8) -> Option<NoteName> {
        let index = usize::from(number) - 1;
        let semitones = i32::from(self.mode.semitones()[index]) + i32::from(alteration);
        self.tonic.shifted(index as i32, semitones)
    }

    fn degree_pitch_class(self, number: u8, alteration: i8) -> PitchClass {
        let index = usize::from(number) - 1;
        let semitones = i32::from(self.mode.semitones()[index]) + i32::from(alteration);
        self.tonic.pitch_class().transpose(semitones)
    }

    /// The key as written: `E♭ major`, `D Dorian`, `A harmonic minor`.
    pub fn format(self, glyphs: Glyphs) -> String {
        format!("{} {}", self.tonic.format(glyphs), self.mode.name())
    }
}

impl fmt::Display for Key {
    /// The ASCII form, e.g. `Eb major` (use [`Key::format`] for Unicode).
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.format(Glyphs::Ascii))
    }
}

impl FromStr for Key {
    type Err = ParseError;

    /// Reads a note name, whitespace and a mode ([`Mode`]'s `FromStr`): `C major`, `f# minor`,
    /// `E♭ Major`, `D dorian`, `A harmonic-minor`. Surrounding whitespace is ignored.
    fn from_str(input: &str) -> Result<Self, Self::Err> {
        let error = || ParseError::Key(input.to_owned());
        let (tonic, mode) = input
            .trim()
            .split_once(char::is_whitespace)
            .ok_or_else(error)?;
        let tonic = NoteName::parse_exact(tonic).ok_or_else(error)?;
        let mode: Mode = mode.parse().map_err(|_| error())?;
        Self::new(tonic, mode).ok_or_else(|| ParseError::KeyAccidentals(input.to_owned()))
    }
}
