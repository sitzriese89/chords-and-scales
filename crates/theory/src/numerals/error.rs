use std::fmt;

/// Why a Roman numeral or Nashville number could not be read, and where.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NumeralError {
    position: usize,
    kind: NumeralErrorKind,
}

/// What is wrong with a Roman numeral or Nashville number. Each variant carries the part that
/// could not be read, as typed.
#[derive(Debug, Clone, PartialEq, Eq)]
#[non_exhaustive]
pub enum NumeralErrorKind {
    /// Nothing but white space.
    Empty,
    /// Mixed sharps and flats, or more than two (`#b`, `bbb`).
    Accidental(String),
    /// Not a Roman numeral `I` … `VII` (or `i` … `vii`) where one belongs; for a tritone
    /// substitute, not `V` after `sub`.
    Numeral(String),
    /// A numeral in mixed case (`Ii`, `vII`).
    MixedCase(String),
    /// Not a Nashville number `1` … `7` where one belongs.
    Number(String),
    /// The quality after the numeral or number (`7b99`) is no chord of the catalog.
    Chord(String),
    /// The part after `/` of a secondary chord (`V/viii`) is not a numeral.
    Target(String),
    /// The part after `/` of a Nashville number (`1/8`) is not a number.
    Bass(String),
}

impl NumeralError {
    pub(crate) fn new(position: usize, kind: NumeralErrorKind) -> Self {
        Self { position, kind }
    }

    /// The 0-based index, in characters, of the first character of the part that could not be
    /// read.
    pub fn position(&self) -> usize {
        self.position
    }

    pub fn kind(&self) -> &NumeralErrorKind {
        &self.kind
    }

    /// What is wrong, in a sentence naming the part, without the position.
    pub fn message(&self) -> String {
        match &self.kind {
            NumeralErrorKind::Empty => "enter a numeral, e.g. ii7, bVII, V7/vi or 5m7".to_owned(),
            NumeralErrorKind::Accidental(part) => {
                format!("{part:?} is not an accidental (one or two sharps or flats, not both)")
            }
            NumeralErrorKind::Numeral(part) => {
                format!("{part:?} is not a Roman numeral (I to VII, or i to vii)")
            }
            NumeralErrorKind::MixedCase(part) => format!(
                "{part:?} mixes upper and lower case (upper case for a major third, lower case for a minor one)"
            ),
            NumeralErrorKind::Number(part) => {
                format!("{part:?} is not a Nashville number (1 to 7)")
            }
            NumeralErrorKind::Chord(part) => format!("{part:?} is not a chord quality"),
            NumeralErrorKind::Target(part) => {
                format!("{part:?} is not a numeral to resolve to (I to VII, e.g. V7/vi)")
            }
            NumeralErrorKind::Bass(part) => {
                format!("{part:?} is not a bass degree (1 to 7, e.g. 1/3)")
            }
        }
    }
}

impl fmt::Display for NumeralError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{} (at position {})", self.message(), self.position)
    }
}

impl std::error::Error for NumeralError {}
