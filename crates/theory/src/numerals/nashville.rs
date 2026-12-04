use super::quality::Quality;
use super::roman::push_quality;
use super::{NumeralError, NumeralErrorKind, NumeralMark, parse_words, read_accidental, text};
use crate::chords::{Chord, ChordCatalog};
use crate::notes::{Accidental, ChordPlace, Degree, Glyphs, Mode};

/// Semitones of the major-scale degrees 1 … 7, for secondary chords.
const MAJOR: [u8; 7] = [0, 2, 4, 5, 7, 9, 11];

/// A Nashville number: a chord by the degree of its root in the key, its catalog chord and an
/// optional bass degree.
///
/// Written `1`, `6m`, `2m7`, `5⁷`, `♭7`, `4maj7`, `5sus4`, `1/3` (ADR-76): the degree with its
/// accidental, `m` for a minor chord (none with `°` or `ø`, which say it), the mark and the
/// figure as numerals write them, its leading digits raised (`5⁷`, `5⁷sus4`), and `/` and
/// the bass's degree. Degrees count the key's own scale, as numerals do. There are no secondary
/// chords: `V7/vi` in C major is `3⁷`.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct NashvilleNumber {
    pub degree: Degree,
    /// The id of the catalog chord (built-in or the user's).
    pub chord_id: String,
    pub bass: Option<Degree>,
}

impl NashvilleNumber {
    /// Reads a Nashville number: optional sharps or flats, `1` … `7`, `m` or `-` for minor, an
    /// optional mark (`°` or `o`, `ø`, `+`), a figure (`7`, `⁷`, `^7`, `maj7`, `sus4`) and
    /// optionally `/` and a bass degree (`1/3`, `5/b7`). The quality is looked up in `catalog`
    /// as chord symbols are (ADR-29). Surrounding white space is ignored.
    pub fn parse(text: &str, catalog: &ChordCatalog) -> Result<Self, NumeralError> {
        let chars: Vec<char> = text.chars().collect();
        let (start, end) =
            super::trimmed(&chars).ok_or_else(|| NumeralError::new(0, NumeralErrorKind::Empty))?;
        parse_number(&chars, start, end, catalog)
    }

    /// Reads numbers separated by white space: `1 6m 2m 5⁷`. Errors point into the whole text.
    pub fn parse_line(text: &str, catalog: &ChordCatalog) -> Result<Vec<Self>, NumeralError> {
        parse_words(text, |chars, start, end| {
            parse_number(chars, start, end, catalog)
        })
    }

    /// The catalog chord, if `catalog` has it.
    pub fn chord<'a>(&self, catalog: &'a ChordCatalog) -> Option<&'a Chord> {
        catalog.get(&self.chord_id)
    }

    /// The number as text, or `None` if `catalog` has no chord `chord_id`. With
    /// [`Glyphs::Unicode`] the figure's leading digits are raised (`5⁷`, `5⁷sus4`); with ASCII
    /// they are not (`57`).
    pub fn format(&self, catalog: &ChordCatalog, glyphs: Glyphs) -> Option<String> {
        let quality = Quality::of_chord(self.chord(catalog)?, catalog);
        let mut text = self.degree.format(glyphs);
        if quality.lowercase && quality.mark.is_none() {
            text.push('m');
        }
        // In Unicode the figure's leading digits are raised, so they don't run into the degree.
        let digits = match glyphs {
            Glyphs::Unicode => quality
                .figure
                .find(|c: char| !c.is_ascii_digit())
                .unwrap_or(quality.figure.len()),
            Glyphs::Ascii => 0,
        };
        push_quality(&mut text, quality.mark, "", glyphs);
        text.extend(quality.figure[..digits].chars().map(superscript));
        push_quality(&mut text, None, &quality.figure[digits..], glyphs);
        if let Some(bass) = self.bass {
            text.push('/');
            text.push_str(&bass.format(glyphs));
        }
        Some(text)
    }
}

/// The degree of the root of the chord at `place` in a key of `mode`, counting the key's own
/// degrees: a degree as it is; a secondary chord's root by its letter from the target's (V/vi
/// in major is `3`, vii°/V is `♯4`); a tritone substitute a minor second above its target
/// (`♭2` for subV7).
pub(crate) fn root_degree(place: ChordPlace, mode: Mode) -> Degree {
    let (degree, target) = match place {
        ChordPlace::Degree(degree) => return degree,
        ChordPlace::Secondary { degree, target } => (degree, target),
        ChordPlace::TritoneSubstitute { target } => (
            Degree::new(2, Accidental::Flat).expect("2 is a degree"),
            target,
        ),
    };
    let scale = mode.semitones();
    let target_index = usize::from(target.number()) - 1;
    let index = usize::from(degree.number()) - 1;
    let semitones = i32::from(scale[target_index])
        + i32::from(target.accidental().semitones())
        + i32::from(MAJOR[index])
        + i32::from(degree.accidental().semitones());
    degree_at((target_index + index) % 7, semitones, mode)
}

/// The degree on letter `index` (0 … 6 above the tonic's) `semitones` above the tonic, in a key
/// of `mode`. Past a double sharp or flat, the nearest degree of the mode instead.
pub(crate) fn degree_at(index: usize, semitones: i32, mode: Mode) -> Degree {
    let scale = mode.semitones();
    let alteration = |index: usize| match (semitones - i32::from(scale[index])).rem_euclid(12) {
        high if high > 6 => high - 12,
        low => low,
    };
    let index = if alteration(index).abs() <= 2 {
        index
    } else {
        (0..7)
            .min_by_key(|&i| alteration(i).abs())
            .expect("seven degrees")
    };
    let accidental = i8::try_from(alteration(index))
        .ok()
        .and_then(Accidental::from_semitones)
        .expect("every pitch is within a semitone of a degree");
    Degree::new(index as u8 + 1, accidental).expect("index is 0 … 6")
}

/// The superscript form of an ASCII digit.
fn superscript(digit: char) -> char {
    match digit {
        '0' => '⁰',
        '1' => '¹',
        '2' => '²',
        '3' => '³',
        '4' => '⁴',
        '5' => '⁵',
        '6' => '⁶',
        '7' => '⁷',
        '8' => '⁸',
        '9' => '⁹',
        other => other,
    }
}

/// The ASCII digit of a superscript one.
fn unsuperscript(c: char) -> char {
    match c {
        '⁰' => '0',
        '¹' => '1',
        '²' => '2',
        '³' => '3',
        '⁴' => '4',
        '⁵' => '5',
        '⁶' => '6',
        '⁷' => '7',
        '⁸' => '8',
        '⁹' => '9',
        other => other,
    }
}

/// Reads the number in `chars[start..end]` (trimmed, not empty).
fn parse_number(
    chars: &[char],
    start: usize,
    end: usize,
    catalog: &ChordCatalog,
) -> Result<NashvilleNumber, NumeralError> {
    let (degree, at) = read_degree(chars, start, end, NumeralErrorKind::Number)?;
    // A slash followed by a degree and nothing else starts the bass; any other slash is part of
    // the figure (`6/9`).
    let bass_start = chars[at..end]
        .iter()
        .rposition(|&c| c == '/')
        .map(|slash| at + slash + 1)
        .filter(|&after| {
            read_degree(chars, after, end, NumeralErrorKind::Bass)
                .is_ok_and(|(_, after_degree)| after_degree == end)
        });
    let main_end = bass_start.map_or(end, |after| after - 1);

    let quality_start = at;
    let (lowercase, at) = match chars.get(at) {
        Some('-') if at < main_end => (true, at + 1),
        Some('m') if at < main_end && !chars[at + 1..main_end].starts_with(&['a', 'j']) => {
            (true, at + 1)
        }
        _ => (false, at),
    };
    let (mark, at) = match chars.get(at).and_then(|&c| NumeralMark::from_char(c)) {
        Some(mark) if at < main_end => (Some(mark), at + 1),
        _ => (None, at),
    };
    let figure: String = chars[at..main_end]
        .iter()
        .filter(|&&c| c != '^')
        .map(|&c| unsuperscript(c))
        .collect();
    let quality = Quality {
        lowercase,
        mark,
        figure,
    };
    let chord = quality.resolve(catalog).ok_or_else(|| {
        NumeralError::new(
            quality_start,
            NumeralErrorKind::Chord(text(chars, quality_start, main_end)),
        )
    })?;
    let bass = bass_start
        .map(|after| read_degree(chars, after, end, NumeralErrorKind::Bass).map(|(bass, _)| bass))
        .transpose()?;
    Ok(NashvilleNumber {
        degree,
        chord_id: chord.id().to_owned(),
        bass,
    })
}

/// Reads optional sharps or flats and a digit 1 … 7 at `chars[start..end]`: the degree and
/// where it ends. Errors are of `kind` with the text from `start`.
fn read_degree(
    chars: &[char],
    start: usize,
    end: usize,
    kind: fn(String) -> NumeralErrorKind,
) -> Result<(Degree, usize), NumeralError> {
    let error = || NumeralError::new(start, kind(text(chars, start, end)));
    let (accidental, at) = read_accidental(chars, start, end).map_err(|_| error())?;
    match chars.get(at) {
        Some(&digit @ '1'..='7') if at < end => {
            let number = digit as u8 - b'0';
            Ok((Degree::new(number, accidental).expect("1 … 7"), at + 1))
        }
        _ => Err(error()),
    }
}
