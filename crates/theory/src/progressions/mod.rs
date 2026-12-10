//! Chord progressions (SPEC §4.5, ADR-71, ADR-76).
//!
//! A [`Progression`] is a name, a [`Key`], a [`TimeSignature`] and chords in order, each a
//! number of beats long; bars follow from the beats. A chord's root is either a place in the
//! key ([`ChordPlace`]: `ii` is degree `2`, `V7/vi` is the `5` of `6`) or a note name, so the
//! same chords can be shown as Roman numerals ([`Numeral`]), Nashville numbers
//! ([`NashvilleNumber`]) or symbols, spelled by key (ADR-72, ADR-75).
//!
//! The model stores places and chord ids, never spelled names: transposing a progression
//! changes its key, and the names follow ([`Progression::transposed`]). The user's progressions
//! are `progressions.toml` ([`parse_progressions`], [`write_progressions`]).
//!
//! Files here: the model (this file), transposition and the parallel key (`transpose`), the
//! file format (`file`). Later items add their own: analysis, voice leading, suggestions
//! (`suggest`: substitutes, next chords and chord-scales), the capo helper (`capo`).
//! The built-in progressions, and the catalog that lists the user's beside them: `catalog`.

mod analysis;
pub mod capo;
mod catalog;
mod file;
mod suggest;
mod transpose;
pub mod voice_leading;

#[cfg(test)]
mod tests;

use std::fmt;
use std::str::FromStr;

pub use analysis::{
    Analysis, ChordAnalysis, DEFAULT_KEY_LIMIT, HarmonicFunction, KeyFit, Outside, Pattern,
    PatternKind, analyze, analyze_chord, borrowing_modes, keys_that_fit,
};
pub use file::{
    PROGRESSIONS_VERSION, ParsedProgressions, ProgressionFileError, ProgressionWarning,
    ProgressionWriteError, new_progression_id, parse_progressions, write_progressions,
};

pub use suggest::{
    ChordScale, DEFAULT_CHORD_SCALE_LIMIT, NextChord, Substitute, SubstituteKind, SuggestedChord,
    chord_scales, next_chords, substitutes,
};

pub use catalog::{
    BuiltinProgression, BuiltinProgressionError, LoadedProgressions, ProgressionCatalog,
    ProgressionGroup, builtin_progressions,
};

use crate::chords::{ChordCatalog, SymbolStyle, format_symbol};
use crate::notes::{Accidentals, ChordPlace, Degree, Glyphs, Key, NoteName, Spelled};
use crate::numerals::{NashvilleNumber, Numeral, degree_at, root_degree};

/// The most beats one chord may last.
pub const MAX_CHORD_BEATS: u16 = 256;

/// The highest fret a locked shape may use.
pub const MAX_SHAPE_FRET: u8 = 36;

/// A time signature: `beats` per bar of `unit` notes (`4/4`, `3/4`, `6/8`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct TimeSignature {
    beats: u8,
    unit: u8,
}

impl TimeSignature {
    /// `4/4`.
    pub const COMMON: TimeSignature = TimeSignature { beats: 4, unit: 4 };

    /// `beats` (1 … 32) per bar of `unit` notes (1, 2, 4, 8, 16 or 32), or `None`.
    pub fn new(beats: u8, unit: u8) -> Option<Self> {
        ((1..=32).contains(&beats) && matches!(unit, 1 | 2 | 4 | 8 | 16 | 32))
            .then_some(Self { beats, unit })
    }

    /// Beats in a bar: the upper number.
    pub fn beats(self) -> u8 {
        self.beats
    }

    /// The note value of a beat: the lower number.
    pub fn unit(self) -> u8 {
        self.unit
    }
}

impl Default for TimeSignature {
    fn default() -> Self {
        Self::COMMON
    }
}

impl fmt::Display for TimeSignature {
    /// `4/4`.
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}/{}", self.beats, self.unit)
    }
}

impl FromStr for TimeSignature {
    type Err = ValueError;

    /// Reads `4/4`, `3/4`, `6/8`; white space around the numbers is ignored.
    fn from_str(input: &str) -> Result<Self, Self::Err> {
        let (beats, unit) = input
            .split_once('/')
            .ok_or_else(|| ValueError::Time(input.to_owned()))?;
        beats
            .trim()
            .parse()
            .ok()
            .zip(unit.trim().parse().ok())
            .and_then(|(beats, unit)| Self::new(beats, unit))
            .ok_or_else(|| ValueError::Time(input.to_owned()))
    }
}

/// A value of a progression that could not be read from text.
#[derive(Debug, Clone, PartialEq, Eq)]
#[non_exhaustive]
pub enum ValueError {
    /// Not a chord root: a degree (`2`, `b6`), a secondary place (`5/2`), a tritone substitute
    /// (`sub`, `sub/2`) or a note name (`Eb`).
    Root(String),
    /// Not a bass: a degree (`3`, `b7`) or a note name (`E`).
    Bass(String),
    /// Not a time signature such as `4/4`.
    Time(String),
    /// Not a shape such as `x,3,2,0,1,0`.
    Shape(String),
}

impl fmt::Display for ValueError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Root(input) => write!(
                f,
                "{input:?} is not a chord root (a degree such as 2 or b6, 5/2 for the 5 of 2, sub or sub/2 for a tritone substitute, or a note name)"
            ),
            Self::Bass(input) => write!(
                f,
                "{input:?} is not a bass (a degree such as 3 or b7, or a note name)"
            ),
            Self::Time(input) => write!(
                f,
                "{input:?} is not a time signature (1 to 32 beats over 1, 2, 4, 8, 16 or 32, e.g. 4/4, 6/8)"
            ),
            Self::Shape(input) => write!(
                f,
                "{input:?} is not a shape (4 to 9 frets from the lowest string, 0 to {MAX_SHAPE_FRET} or x, e.g. x,3,2,0,1,0)"
            ),
        }
    }
}

impl std::error::Error for ValueError {}

/// The root of a progression's chord: a place in the key, which moves with the key, or a note.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ChordRoot {
    Place(ChordPlace),
    Note(NoteName),
}

impl ChordRoot {
    /// As text: a degree `2`, `b6`; a secondary chord `5/2` (the 5 of 2); a tritone substitute
    /// `sub` (for the V of the tonic) or `sub/2`; a note name `Eb`.
    pub fn format(self, glyphs: Glyphs) -> String {
        match self {
            Self::Place(ChordPlace::Degree(degree)) => degree.format(glyphs),
            Self::Place(ChordPlace::Secondary { degree, target }) => {
                format!("{}/{}", degree.format(glyphs), target.format(glyphs))
            }
            Self::Place(ChordPlace::TritoneSubstitute { target }) if target == Degree::TONIC => {
                "sub".to_owned()
            }
            Self::Place(ChordPlace::TritoneSubstitute { target }) => {
                format!("sub/{}", target.format(glyphs))
            }
            Self::Note(name) => name.format(glyphs),
        }
    }
}

impl fmt::Display for ChordRoot {
    /// The ASCII form ([`ChordRoot::format`]).
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.format(Glyphs::Ascii))
    }
}

impl FromStr for ChordRoot {
    type Err = ValueError;

    /// Reads what [`ChordRoot::format`] writes, ASCII or Unicode. A text with a digit is a
    /// place, any other a note name (`b6` is a degree, `bb` is B♭).
    fn from_str(input: &str) -> Result<Self, Self::Err> {
        let error = || ValueError::Root(input.to_owned());
        let text = input.trim();
        let degree = |text: &str| text.parse::<Degree>().map_err(|_| error());
        if let Some(rest) = text.strip_prefix("sub") {
            let target = match rest.trim_start().strip_prefix('/') {
                _ if rest.trim().is_empty() => Degree::TONIC,
                Some(target) => degree(target)?,
                None => return Err(error()),
            };
            return Ok(Self::Place(ChordPlace::TritoneSubstitute { target }));
        }
        if let Some((first, second)) = text.split_once('/') {
            return Ok(Self::Place(ChordPlace::Secondary {
                degree: degree(first)?,
                target: degree(second)?,
            }));
        }
        if text.chars().any(|c| c.is_ascii_digit()) {
            return Ok(Self::Place(ChordPlace::Degree(degree(text)?)));
        }
        text.parse().map(Self::Note).map_err(|_| error())
    }
}

/// The bass of a slash chord: a degree of the key, which moves with the key, or a note.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ChordBass {
    Degree(Degree),
    Note(NoteName),
}

impl ChordBass {
    /// As text: a degree `3`, `b7`, or a note name `E`.
    pub fn format(self, glyphs: Glyphs) -> String {
        match self {
            Self::Degree(degree) => degree.format(glyphs),
            Self::Note(name) => name.format(glyphs),
        }
    }
}

impl fmt::Display for ChordBass {
    /// The ASCII form ([`ChordBass::format`]).
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.format(Glyphs::Ascii))
    }
}

impl FromStr for ChordBass {
    type Err = ValueError;

    /// Reads a degree (`3`, `b7`, `♭7`) or a note name (`E`, `Bb`).
    fn from_str(input: &str) -> Result<Self, Self::Err> {
        let text = input.trim();
        if text.chars().any(|c| c.is_ascii_digit()) {
            text.parse().map(Self::Degree)
        } else {
            text.parse().map(Self::Note)
        }
        .map_err(|_| ValueError::Bass(input.to_owned()))
    }
}

/// A locked shape as text: frets from the lowest string, `x` for a muted one (`x,3,2,0,1,0`).
pub fn format_shape(shape: &[Option<u8>]) -> String {
    shape
        .iter()
        .map(|fret| fret.map_or_else(|| "x".to_owned(), |fret| fret.to_string()))
        .collect::<Vec<_>>()
        .join(",")
}

/// Reads what [`format_shape`] writes: 4 to 9 frets (0 … [`MAX_SHAPE_FRET`]) or `x`, separated
/// by commas.
pub fn parse_shape(text: &str) -> Result<Vec<Option<u8>>, ValueError> {
    let error = || ValueError::Shape(text.to_owned());
    let shape = text
        .split(',')
        .map(|part| match part.trim() {
            "x" | "X" => Ok(None),
            fret => fret
                .parse::<u8>()
                .ok()
                .filter(|&fret| fret <= MAX_SHAPE_FRET)
                .map(Some)
                .ok_or_else(error),
        })
        .collect::<Result<Vec<_>, _>>()?;
    if (4..=9).contains(&shape.len()) {
        Ok(shape)
    } else {
        Err(error())
    }
}

/// One chord of a progression.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct ProgressionChord {
    pub root: ChordRoot,
    /// The id of the catalog chord (built-in or the user's). Whether the catalog has it is
    /// checked where the chord is named.
    pub chord_id: String,
    /// How long it lasts, 1 … [`MAX_CHORD_BEATS`] beats of the time signature.
    pub beats: u16,
    pub bass: Option<ChordBass>,
    /// A locked shape for the voice leading to keep: frets from the lowest string, `None` for
    /// a muted string.
    pub shape: Option<Vec<Option<u8>>>,
}

impl ProgressionChord {
    /// A chord without bass or shape.
    pub fn new(root: ChordRoot, chord_id: impl Into<String>, beats: u16) -> Self {
        Self {
            root,
            chord_id: chord_id.into(),
            beats,
            bass: None,
            shape: None,
        }
    }

    /// The root's place in `key`: its place, or for a note its degree, counted by letter from
    /// the tonic's (in C major `A♭` is `♭6` and `G♯` is `♯5`).
    pub fn place(&self, key: Key) -> ChordPlace {
        match self.root {
            ChordRoot::Place(place) => place,
            ChordRoot::Note(name) => ChordPlace::Degree(degree_of_name(key, name)),
        }
    }

    /// The root's name in `key` ([`Key::chord_root`]); a note as it is.
    pub fn root_name(&self, key: Key, fallback: Accidentals) -> Spelled {
        match self.root {
            ChordRoot::Place(place) => key.chord_root(place, fallback),
            ChordRoot::Note(name) => Spelled {
                name,
                fallback: false,
            },
        }
    }

    /// The bass's name in `key`: a degree spelled by key, a note as it is.
    pub fn bass_name(&self, key: Key, fallback: Accidentals) -> Option<Spelled> {
        self.bass.map(|bass| match bass {
            ChordBass::Degree(degree) => key.degree(degree, fallback),
            ChordBass::Note(name) => Spelled {
                name,
                fallback: false,
            },
        })
    }

    /// The chord as a Roman numeral in `key` (format it with [`Numeral::format`]). The bass
    /// is not part of a numeral.
    pub fn numeral(&self, key: Key) -> Numeral {
        Numeral {
            place: self.place(key),
            chord_id: self.chord_id.clone(),
        }
    }

    /// The chord as a Nashville number in `key`: the root's degree (a secondary chord or
    /// tritone substitute by its own degree, V7/vi in C major is `3⁷`) and the bass's.
    pub fn nashville(&self, key: Key) -> NashvilleNumber {
        NashvilleNumber {
            degree: root_degree(self.place(key), key.mode()),
            chord_id: self.chord_id.clone(),
            bass: self.bass.map(|bass| match bass {
                ChordBass::Degree(degree) => degree,
                ChordBass::Note(name) => degree_of_name(key, name),
            }),
        }
    }

    /// The chord symbol in `key` (`D♭7`, `Am7/G`), spelled by key, or `None` if `catalog` has
    /// no chord `chord_id`.
    pub fn symbol(
        &self,
        key: Key,
        catalog: &ChordCatalog,
        fallback: Accidentals,
        style: SymbolStyle,
    ) -> Option<String> {
        let chord = catalog.get(&self.chord_id)?;
        let root = self.root_name(key, fallback).name;
        let bass = self.bass_name(key, fallback).map(|bass| bass.name);
        Some(format_symbol(root, chord, bass, style))
    }
}

/// The degree of `name` in `key`, counted by letter from the tonic's: in C major `A♭` is `♭6`,
/// `G♯` is `♯5`. A name more than a double sharp or flat from the key's note on its letter is
/// the nearest degree instead.
pub(crate) fn degree_of_name(key: Key, name: NoteName) -> Degree {
    let tonic = key.tonic();
    let index = (name.letter() as i32 - tonic.letter() as i32).rem_euclid(7) as usize;
    let semitones = tonic
        .pitch_class()
        .interval_to(name.pitch_class())
        .semitones();
    degree_at(index, i32::from(semitones), key.mode())
}

/// A chord progression: a name, a key, a time signature and its chords in order.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Progression {
    /// Lowercase kebab-case, unique among the user's progressions.
    pub id: String,
    pub name: String,
    pub key: Key,
    pub time: TimeSignature,
    pub chords: Vec<ProgressionChord>,
}

impl Progression {
    /// An empty progression in `key`, in 4/4.
    pub fn new(id: impl Into<String>, name: impl Into<String>, key: Key) -> Self {
        Self {
            id: id.into(),
            name: name.into(),
            key,
            time: TimeSignature::COMMON,
            chords: Vec::new(),
        }
    }

    /// The beats of all chords.
    pub fn total_beats(&self) -> u32 {
        self.chords.iter().map(|chord| u32::from(chord.beats)).sum()
    }

    /// How many bars the chords fill; a last bar that is not full counts.
    pub fn bar_count(&self) -> u32 {
        self.total_beats().div_ceil(u32::from(self.time.beats()))
    }

    /// The beat each chord starts on, from 0. A chord may run over a bar line.
    pub fn starts(&self) -> Vec<u32> {
        self.chords
            .iter()
            .scan(0, |beat, chord| {
                let start = *beat;
                *beat += u32::from(chord.beats);
                Some(start)
            })
            .collect()
    }
}
