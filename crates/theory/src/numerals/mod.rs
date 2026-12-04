//! Roman numerals and Nashville numbers (SPEC §4.5, ADR-30, ADR-76).
//!
//! A numeral names a chord by its place in a key and its quality: `ii7`, `♭VII`, `V7/vi`,
//! `viiø7/V`, `subV7`. A Nashville number does the same with digits: `2m7`, `♭7`, `5⁷`. Both
//! are read and written here, through one writer, so Harmonize's [`RomanNumeral`] and a
//! progression's [`Numeral`] look alike:
//!
//! - **The place** is a [`ChordPlace`](crate::ChordPlace): a degree of the key's own scale
//!   with an optional accidental (in A minor `VI` is F and `♭VI` would be F♭, ADR-75), a
//!   secondary chord (`V7/vi`: the 5 of the major scale on the vi chord's root) or a tritone
//!   substitute (`subV7`, `subV7/ii`).
//! - **The quality** is a chord of the catalog, written as Harmonize writes it: lower case for
//!   a minor third, `°` diminished, `ø` half-diminished, `+` augmented, then the rest of the
//!   chord's symbol as a figure (`7`, `maj7`, `6`, `sus4`, `7♭9`). So `iv6` is a minor sixth
//!   chord, not an inversion; the bass is not part of a numeral.
//!
//! Quality and figure are read back through the chord catalog's symbol lookup (ADR-29), so user
//! chords have numerals too. Errors carry the position of the part that could not be read.

mod error;
mod nashville;
mod numeral;
mod quality;
mod roman;

#[cfg(test)]
mod tests;

pub use error::{NumeralError, NumeralErrorKind};
pub use nashville::NashvilleNumber;
pub use numeral::Numeral;
pub use roman::{NumeralMark, NumeralSeventh, RomanNumeral};

pub(crate) use nashville::{degree_at, root_degree};
pub(crate) use roman::numeral as stacked_numeral;

/// The bounds of `chars` without white space around it, or `None` if it is blank.
fn trimmed(chars: &[char]) -> Option<(usize, usize)> {
    let start = chars.iter().position(|c| !c.is_whitespace())?;
    let end = chars.iter().rposition(|c| !c.is_whitespace())? + 1;
    Some((start, end))
}

/// Reads each word of `text` (split at white space) with `read`, which gets the whole text and
/// the word's bounds so its errors point into the whole text.
fn parse_words<T>(
    text: &str,
    read: impl Fn(&[char], usize, usize) -> Result<T, NumeralError>,
) -> Result<Vec<T>, NumeralError> {
    let chars: Vec<char> = text.chars().collect();
    if trimmed(&chars).is_none() {
        return Err(NumeralError::new(0, NumeralErrorKind::Empty));
    }
    let mut words = Vec::new();
    let mut index = 0;
    while index < chars.len() {
        if chars[index].is_whitespace() {
            index += 1;
            continue;
        }
        let end = chars[index..]
            .iter()
            .position(|c| c.is_whitespace())
            .map_or(chars.len(), |len| index + len);
        words.push(read(&chars, index, end)?);
        index = end;
    }
    Ok(words)
}

/// The text of `chars[start..end]`.
fn text(chars: &[char], start: usize, end: usize) -> String {
    chars[start..end].iter().collect()
}

/// Whether `c` is a sharp or flat sign a degree may start with.
fn is_accidental_sign(c: char) -> bool {
    matches!(c, 'b' | '♭' | '#' | '♯' | '𝄫' | '𝄪' | 'x')
}

/// Reads the accidental signs at `chars[start..end]`: the accidental and where it ends.
fn read_accidental(
    chars: &[char],
    start: usize,
    end: usize,
) -> Result<(crate::notes::Accidental, usize), NumeralError> {
    let len = chars[start..end]
        .iter()
        .take_while(|&&c| is_accidental_sign(c))
        .count();
    let signs = text(chars, start, start + len);
    match crate::notes::split_accidental(&signs) {
        Some((accidental, "")) => Ok((accidental, start + len)),
        _ => Err(NumeralError::new(
            start,
            NumeralErrorKind::Accidental(signs.clone()),
        )),
    }
}
