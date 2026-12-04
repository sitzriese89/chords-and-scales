use std::fmt;
use std::str::FromStr;

use crate::notes::error::ParseError;

/// The mode of a key: the seven diatonic modes, and harmonic and melodic minor.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Mode {
    /// Major (Ionian).
    Major,
    Dorian,
    Phrygian,
    Lydian,
    Mixolydian,
    /// Natural minor (Aeolian).
    Minor,
    Locrian,
    /// Natural minor with a raised 7th; written with the natural minor's key signature.
    HarmonicMinor,
    /// Natural minor with a raised 6th and 7th (as it ascends); written with the natural minor's
    /// key signature.
    MelodicMinor,
}

impl Mode {
    /// Every mode, in the order of [`Mode::id`]'s list: the diatonic modes from major, then
    /// harmonic and melodic minor.
    pub const ALL: [Mode; 9] = [
        Self::Major,
        Self::Dorian,
        Self::Phrygian,
        Self::Lydian,
        Self::Mixolydian,
        Self::Minor,
        Self::Locrian,
        Self::HarmonicMinor,
        Self::MelodicMinor,
    ];

    /// The id for files and the WASM boundary: `major`, `dorian`, `phrygian`, `lydian`,
    /// `mixolydian`, `minor`, `locrian`, `harmonic-minor`, `melodic-minor`.
    pub fn id(self) -> &'static str {
        match self {
            Self::Major => "major",
            Self::Dorian => "dorian",
            Self::Phrygian => "phrygian",
            Self::Lydian => "lydian",
            Self::Mixolydian => "mixolydian",
            Self::Minor => "minor",
            Self::Locrian => "locrian",
            Self::HarmonicMinor => "harmonic-minor",
            Self::MelodicMinor => "melodic-minor",
        }
    }

    /// The mode with this id ([`Mode::id`]).
    pub fn from_id(id: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|mode| mode.id() == id)
    }

    /// The name as written after the tonic: `major`, `minor`, `Dorian`, `harmonic minor`.
    pub fn name(self) -> &'static str {
        match self {
            Self::Major => "major",
            Self::Dorian => "Dorian",
            Self::Phrygian => "Phrygian",
            Self::Lydian => "Lydian",
            Self::Mixolydian => "Mixolydian",
            Self::Minor => "minor",
            Self::Locrian => "Locrian",
            Self::HarmonicMinor => "harmonic minor",
            Self::MelodicMinor => "melodic minor",
        }
    }

    /// The id of the mode's scale in the built-in scale catalog (`aeolian` for minor).
    pub fn scale_id(self) -> &'static str {
        match self {
            Self::Minor => "aeolian",
            other => other.id(),
        }
    }

    /// Semitones of the seven degrees above the tonic.
    pub fn semitones(self) -> [u8; 7] {
        match self {
            Self::Major => [0, 2, 4, 5, 7, 9, 11],
            Self::Dorian => [0, 2, 3, 5, 7, 9, 10],
            Self::Phrygian => [0, 1, 3, 5, 7, 8, 10],
            Self::Lydian => [0, 2, 4, 6, 7, 9, 11],
            Self::Mixolydian => [0, 2, 4, 5, 7, 9, 10],
            Self::Minor => [0, 2, 3, 5, 7, 8, 10],
            Self::Locrian => [0, 1, 3, 5, 6, 8, 10],
            Self::HarmonicMinor => [0, 2, 3, 5, 7, 8, 11],
            Self::MelodicMinor => [0, 2, 3, 5, 7, 9, 11],
        }
    }

    /// How far the key signature sits from the tonic on the line of fifths: a key's signature
    /// has `tonic.fifths() + offset` sharps (or flats, if negative). Dorian is two fifths flatter
    /// than major on the same tonic (D Dorian has C major's signature).
    pub(super) fn signature_offset(self) -> i32 {
        match self {
            Self::Lydian => 1,
            Self::Major => 0,
            Self::Mixolydian => -1,
            Self::Dorian => -2,
            Self::Minor | Self::HarmonicMinor | Self::MelodicMinor => -3,
            Self::Phrygian => -4,
            Self::Locrian => -5,
        }
    }
}

impl fmt::Display for Mode {
    /// The name ([`Mode::name`]).
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.name())
    }
}

impl FromStr for Mode {
    type Err = ParseError;

    /// Reads an id or a name, in any letter case, with spaces, `-` or `_` between words:
    /// `major`, `Minor`, `dorian`, `harmonic minor`, `harmonic-minor`. `ionian`, `aeolian` and
    /// `natural minor` are read too.
    fn from_str(input: &str) -> Result<Self, Self::Err> {
        let words: Vec<String> = input
            .split(|c: char| c.is_whitespace() || c == '-' || c == '_')
            .filter(|word| !word.is_empty())
            .map(str::to_lowercase)
            .collect();
        let normalized = words.join("-");
        match normalized.as_str() {
            "ionian" => Ok(Self::Major),
            "aeolian" | "natural-minor" => Ok(Self::Minor),
            id => Self::from_id(id).ok_or_else(|| ParseError::Key(input.to_owned())),
        }
    }
}
