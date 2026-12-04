use std::fmt;
use std::str::FromStr;

use super::accidental::{Accidental, Glyphs, split_accidental};
use super::error::ParseError;
use super::interval::Interval;
use super::pitch::PitchClass;

/// A note letter, C … B.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Letter {
    C,
    D,
    E,
    F,
    G,
    A,
    B,
}

/// The letters in the order sharps are added to a key signature: the line of fifths.
const FIFTHS_ORDER: [Letter; 7] = [
    Letter::F,
    Letter::C,
    Letter::G,
    Letter::D,
    Letter::A,
    Letter::E,
    Letter::B,
];

impl Letter {
    /// The seven letters, C first.
    pub const ALL: [Letter; 7] = [
        Self::C,
        Self::D,
        Self::E,
        Self::F,
        Self::G,
        Self::A,
        Self::B,
    ];

    /// The letter `steps` letters above this one (below, if negative), wrapping from B to C.
    pub fn step(self, steps: i32) -> Self {
        Self::ALL[(self as i32 + steps).rem_euclid(7) as usize]
    }

    /// Where the natural note sits on the line of fifths: F -1, C 0, G 1, D 2, … B 5.
    fn fifths(self) -> i32 {
        let place = FIFTHS_ORDER.iter().position(|&letter| letter == self);
        place.expect("every letter is listed") as i32 - 1
    }

    /// The pitch class of the natural note.
    pub fn pitch_class(self) -> PitchClass {
        PitchClass::from_semitones(self.semitones_from_c())
    }

    fn semitones_from_c(self) -> i32 {
        match self {
            Self::C => 0,
            Self::D => 2,
            Self::E => 4,
            Self::F => 5,
            Self::G => 7,
            Self::A => 9,
            Self::B => 11,
        }
    }

    /// The letter, case-insensitively.
    fn from_char(c: char) -> Option<Self> {
        match c.to_ascii_uppercase() {
            'C' => Some(Self::C),
            'D' => Some(Self::D),
            'E' => Some(Self::E),
            'F' => Some(Self::F),
            'G' => Some(Self::G),
            'A' => Some(Self::A),
            'B' => Some(Self::B),
            _ => None,
        }
    }
}

impl fmt::Display for Letter {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        fmt::Debug::fmt(self, f)
    }
}

/// A spelled note without an octave: a letter and an accidental, such as `D♭` or `F##`.
///
/// Different names can share a pitch class (`C#`, `Db`, `B##`); equality compares spellings.
/// Compare [`NoteName::pitch_class`] to compare pitches.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct NoteName {
    letter: Letter,
    accidental: Accidental,
}

impl NoteName {
    pub fn new(letter: Letter, accidental: Accidental) -> Self {
        Self { letter, accidental }
    }

    pub fn letter(self) -> Letter {
        self.letter
    }

    pub fn accidental(self) -> Accidental {
        self.accidental
    }

    /// The pitch class this name sounds as (`B#` → C).
    pub fn pitch_class(self) -> PitchClass {
        PitchClass::from_semitones(self.semitones_from_c())
    }

    /// Semitones above the C of the letter's octave: -2 (`Cbb`) … 13 (`B##`).
    pub(super) fn semitones_from_c(self) -> i32 {
        self.letter.semitones_from_c() + i32::from(self.accidental.semitones())
    }

    /// The name `interval` higher, keeping letters: the interval's degree counts letters, so
    /// `E♭` up a `3` is `G`, up a `b3` is `G♭` and up a `#2` is `F♯`. `None` if the result needs
    /// more than a double sharp or flat (`B##` up a `3` would be `D###`).
    pub fn up(self, interval: Interval) -> Option<Self> {
        self.shifted(
            i32::from(interval.degree()) - 1,
            i32::from(interval.semitones()),
        )
    }

    /// The name `interval` lower, keeping letters: `C` down a `3` is `A♭`. `None` past a double
    /// sharp or flat.
    pub fn down(self, interval: Interval) -> Option<Self> {
        self.shifted(
            1 - i32::from(interval.degree()),
            -i32::from(interval.semitones()),
        )
    }

    /// The name `steps` letters and `semitones` semitones away (either may be negative), or
    /// `None` if that letter would need more than a double sharp or flat.
    pub(crate) fn shifted(self, steps: i32, semitones: i32) -> Option<Self> {
        let letter = self.letter.step(steps);
        let target = self.semitones_from_c() + semitones;
        // Alterations of at most two semitones are unambiguous within the octave.
        let alteration = match (target - letter.semitones_from_c()).rem_euclid(12) {
            high if high > 6 => high - 12,
            low => low,
        };
        let accidental = i8::try_from(alteration)
            .ok()
            .and_then(Accidental::from_semitones)?;
        Some(Self::new(letter, accidental))
    }

    /// Where the name sits on the line of fifths: C 0, G 1, D 2, … F♯ 6, B♯ 12, and F -1,
    /// B♭ -2, … C♭ -7. A sharp adds 7, a flat takes 7 away. A major key has as many sharps
    /// (positive) or flats (negative) in its signature as its tonic's number.
    pub fn fifths(self) -> i32 {
        self.letter.fifths() + 7 * i32::from(self.accidental.semitones())
    }

    /// The name at `fifths` on the line of fifths ([`NoteName::fifths`]), or `None` past a
    /// double sharp (above 19) or a double flat (below -15).
    pub fn from_fifths(fifths: i32) -> Option<Self> {
        let letter = FIFTHS_ORDER[(fifths + 1).rem_euclid(7) as usize];
        let accidental = i8::try_from((fifths + 1).div_euclid(7))
            .ok()
            .and_then(Accidental::from_semitones)?;
        Some(Self::new(letter, accidental))
    }

    /// The name with ASCII (`Db`) or Unicode (`D♭`) accidentals.
    pub fn format(self, glyphs: Glyphs) -> String {
        format!("{}{}", self.letter, self.accidental.symbol(glyphs))
    }

    /// Parses `input` with nothing around it: a letter, then accidental signs.
    pub(super) fn parse_exact(input: &str) -> Option<Self> {
        let mut chars = input.chars();
        let letter = Letter::from_char(chars.next()?)?;
        match split_accidental(chars.as_str())? {
            (accidental, "") => Some(Self::new(letter, accidental)),
            _ => None,
        }
    }
}

impl fmt::Display for NoteName {
    /// The ASCII spelling, e.g. `Db` (use [`NoteName::format`] for Unicode).
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.format(Glyphs::Ascii))
    }
}

impl FromStr for NoteName {
    type Err = ParseError;

    /// Parses a letter (either case) and up to two sharps or flats, ASCII or Unicode: `C`,
    /// `c#`, `Db`, `D♭`, `F##`, `Fx`, `F𝄪`, `Ebb`, `E♭♭`, `E𝄫`. Surrounding whitespace is
    /// ignored.
    fn from_str(input: &str) -> Result<Self, Self::Err> {
        Self::parse_exact(input.trim()).ok_or_else(|| ParseError::NoteName(input.to_owned()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn name(input: &str) -> NoteName {
        input.parse().unwrap()
    }

    #[test]
    fn parses_naturals_sharps_and_flats() {
        assert_eq!(name("C"), NoteName::new(Letter::C, Accidental::Natural));
        assert_eq!(name("c"), NoteName::new(Letter::C, Accidental::Natural));
        assert_eq!(name("C#"), NoteName::new(Letter::C, Accidental::Sharp));
        assert_eq!(name("Db"), NoteName::new(Letter::D, Accidental::Flat));
        assert_eq!(name("bb"), NoteName::new(Letter::B, Accidental::Flat));
        assert_eq!(
            name("Bbb"),
            NoteName::new(Letter::B, Accidental::DoubleFlat)
        );
        assert_eq!(
            name(" F## "),
            NoteName::new(Letter::F, Accidental::DoubleSharp)
        );
    }

    #[test]
    fn ascii_and_unicode_parse_to_the_same_name() {
        for (ascii, unicode) in [
            ("C#", "C♯"),
            ("Db", "D♭"),
            ("Ebb", "E♭♭"),
            ("Ebb", "E𝄫"),
            ("F##", "F♯♯"),
            ("F##", "F𝄪"),
            ("F##", "Fx"),
        ] {
            assert_eq!(name(ascii), name(unicode), "{ascii} vs {unicode}");
        }
    }

    #[test]
    fn pitch_classes_include_enharmonics() {
        let value = |input| name(input).pitch_class().value();
        assert_eq!(value("C"), 0);
        assert_eq!(value("C#"), 1);
        assert_eq!(value("Db"), 1);
        assert_eq!(value("B#"), 0);
        assert_eq!(value("Cb"), 11);
        assert_eq!(value("Cbb"), 10);
        assert_eq!(value("B##"), 1);
        assert_eq!(value("Ebb"), 2);
    }

    #[test]
    fn formats_ascii_and_unicode() {
        assert_eq!(name("Db").to_string(), "Db");
        assert_eq!(name("D♭").format(Glyphs::Unicode), "D♭");
        assert_eq!(name("F#").format(Glyphs::Unicode), "F♯");
        assert_eq!(name("Ebb").format(Glyphs::Unicode), "E𝄫");
        assert_eq!(name("Fx").to_string(), "F##");
        assert_eq!(name("Fx").format(Glyphs::Unicode), "F𝄪");
        assert_eq!(name("g").format(Glyphs::Unicode), "G");
    }

    #[test]
    fn steps_by_interval_keeping_letters() {
        let up = |from: &str, label: &str| name(from).up(label.parse().unwrap());
        let down = |from: &str, label: &str| name(from).down(label.parse().unwrap());
        assert_eq!(up("Eb", "3"), Some(name("G")));
        assert_eq!(up("Eb", "b3"), Some(name("Gb")));
        assert_eq!(up("Eb", "#2"), Some(name("F#")));
        assert_eq!(up("B", "b2"), Some(name("C")));
        assert_eq!(up("F#", "7"), Some(name("E#")));
        assert_eq!(up("G", "b5"), Some(name("Db")));
        assert_eq!(up("G", "#4"), Some(name("C#")));
        assert_eq!(up("C", "13"), Some(name("A")));
        assert_eq!(up("D#", "7"), Some(name("C##")));
        assert_eq!(up("B##", "3"), None);
        assert_eq!(up("Fbb", "b5"), None);
        assert_eq!(down("C", "3"), Some(name("Ab")));
        assert_eq!(down("A", "5"), Some(name("D")));
        assert_eq!(down("Db", "b2"), Some(name("C")));
    }

    #[test]
    fn line_of_fifths() {
        for (input, fifths) in [
            ("C", 0),
            ("G", 1),
            ("F", -1),
            ("B", 5),
            ("F#", 6),
            ("C#", 7),
            ("Bb", -2),
            ("Cb", -7),
            ("B#", 12),
            ("Fbb", -15),
            ("B##", 19),
        ] {
            assert_eq!(name(input).fifths(), fifths, "{input}");
            assert_eq!(NoteName::from_fifths(fifths), Some(name(input)), "{input}");
        }
        assert_eq!(NoteName::from_fifths(20), None);
        assert_eq!(NoteName::from_fifths(-16), None);
    }

    #[test]
    fn letters_step_around() {
        assert_eq!(Letter::B.step(1), Letter::C);
        assert_eq!(Letter::C.step(-1), Letter::B);
        assert_eq!(Letter::E.step(9), Letter::G);
    }

    #[test]
    fn invalid_names_are_errors() {
        for input in [
            "", " ", "H", "Cb#", "C#b", "Dbbb", "E###", "C4", "#", "Do", "C ♯", "♯C",
        ] {
            assert_eq!(
                input.parse::<NoteName>(),
                Err(ParseError::NoteName(input.to_owned())),
                "{input:?}"
            );
        }
    }
}
