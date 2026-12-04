use std::fmt;
use std::str::FromStr;

use crate::notes::accidental::{Accidental, Glyphs, split_accidental};
use crate::notes::error::ParseError;

/// A degree of a key, raised or lowered: `2`, `♭6`, `♯4`.
///
/// The number counts the key's own degrees and the accidental alters the key's note on that
/// degree: in C major `♭6` is A♭; in A minor `6` is F and `♯6` is F♯ (as Roman numerals count
/// in seven-note scales, ADR-30).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Degree {
    number: u8,
    accidental: Accidental,
}

impl Degree {
    /// The tonic, `1`.
    pub const TONIC: Degree = Degree {
        number: 1,
        accidental: Accidental::Natural,
    };

    /// Degree `number` (1 … 7) altered by `accidental`, or `None` outside 1 … 7.
    pub fn new(number: u8, accidental: Accidental) -> Option<Self> {
        (1..=7)
            .contains(&number)
            .then_some(Self { number, accidental })
    }

    /// Degree `number` (1 … 7), unaltered.
    pub fn natural(number: u8) -> Option<Self> {
        Self::new(number, Accidental::Natural)
    }

    /// 1 … 7.
    pub fn number(self) -> u8 {
        self.number
    }

    pub fn accidental(self) -> Accidental {
        self.accidental
    }

    /// The degree with ASCII (`b6`) or Unicode (`♭6`) accidentals.
    pub fn format(self, glyphs: Glyphs) -> String {
        format!("{}{}", self.accidental.symbol(glyphs), self.number)
    }
}

impl fmt::Display for Degree {
    /// The ASCII form, e.g. `b6`.
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.format(Glyphs::Ascii))
    }
}

impl FromStr for Degree {
    type Err = ParseError;

    /// Reads up to two sharps or flats, ASCII or Unicode, then 1 … 7: `2`, `b6`, `♭6`, `#4`.
    /// Surrounding whitespace is ignored.
    fn from_str(input: &str) -> Result<Self, Self::Err> {
        let error = || ParseError::Degree(input.to_owned());
        let (accidental, number) = split_accidental(input.trim()).ok_or_else(error)?;
        match number.as_bytes() {
            [digit @ b'1'..=b'7'] => Self::new(*digit - b'0', accidental).ok_or_else(error),
            _ => Err(error()),
        }
    }
}

/// Where a chord's root sits in a key, which decides how the chord is spelled (ADR-72).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ChordPlace {
    /// On a degree of the key: diatonic (`ii` is `2`), or raised or lowered (`♭VI` is `b6`,
    /// borrowed from the parallel mode, so it is spelled as that mode spells it: A♭ in C, not
    /// G♯).
    Degree(Degree),
    /// A secondary chord: `degree` of the major scale on the root of `target`. `V/ii` is degree
    /// `5` of target `2`, `vii°7/V` degree `7` of target `5`. The root takes its letter from the
    /// target's: V7/ii is A7 in C and C7 in E♭.
    Secondary { degree: Degree, target: Degree },
    /// The tritone substitute for the dominant of `target` (`subV7` targets `1`, `subV7/ii`
    /// targets `2`): a minor second above the target, so on the flat side: D♭7 for G7 in C.
    TritoneSubstitute { target: Degree },
}
