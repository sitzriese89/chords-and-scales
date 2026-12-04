use super::quality::Quality;
use super::roman::{NUMERALS, push_numeral, push_quality};
use super::{NumeralError, NumeralErrorKind, NumeralMark, parse_words, read_accidental, text};
use crate::chords::{Chord, ChordCatalog};
use crate::notes::{Accidental, ChordPlace, Degree, Glyphs, Mode};

/// A Roman numeral: a chord by its place in a key and its catalog chord.
///
/// Written as Harmonize writes numerals (ADR-30, ADR-76): `I`, `ii7`, `vii°`, `♭VII`, `♯iv°`,
/// `iv6`, `IVmaj7`, `Vsus4`, `V7/vi`, `viiø7/V`, `subV7`, `subV7/ii`. The number counts the
/// key's own degrees, so in a minor key `III` is the relative major and `♭VI` would lower the
/// minor key's 6th (ADR-75).
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Numeral {
    pub place: ChordPlace,
    /// The id of the catalog chord (built-in or the user's).
    pub chord_id: String,
}

impl Numeral {
    /// Reads a numeral: optional sharps or flats (`b`, `#`, `♭`, `♯`), `I` … `VII` (upper case
    /// for a major or no third, lower case for a minor one), an optional mark (`°` or `o`,
    /// `ø`, `+`) and a figure (`7`, `maj7`, `6`, `sus4`, `7b9`, `6/9`); then optionally `/` and
    /// the numeral it resolves to (`V7/vi`, `vii°7/V`, `V/bVI`; either case). `subV` starts a
    /// tritone substitute (`subV7`, `subV7/ii`). The quality is looked up in `catalog` as
    /// chord symbols are (ADR-29). Surrounding white space is ignored.
    pub fn parse(text: &str, catalog: &ChordCatalog) -> Result<Self, NumeralError> {
        let chars: Vec<char> = text.chars().collect();
        let (start, end) =
            super::trimmed(&chars).ok_or_else(|| NumeralError::new(0, NumeralErrorKind::Empty))?;
        parse_numeral(&chars, start, end, catalog)
    }

    /// Reads numerals separated by white space: `I vi ii7 V7`. Errors point into the whole
    /// text.
    pub fn parse_line(text: &str, catalog: &ChordCatalog) -> Result<Vec<Self>, NumeralError> {
        parse_words(text, |chars, start, end| {
            parse_numeral(chars, start, end, catalog)
        })
    }

    /// The catalog chord, if `catalog` has it.
    pub fn chord<'a>(&self, catalog: &'a ChordCatalog) -> Option<&'a Chord> {
        catalog.get(&self.chord_id)
    }

    /// The numeral as text, or `None` if `catalog` has no chord `chord_id`. A secondary
    /// chord's target is written in the case of its triad in `mode` (`V/vi` in major, `V/VI`
    /// in minor); a raised or lowered target in upper case if lowered, lower case if raised.
    pub fn format(&self, mode: Mode, catalog: &ChordCatalog, glyphs: Glyphs) -> Option<String> {
        let quality = Quality::of_chord(self.chord(catalog)?, catalog);
        let mut text = String::new();
        let target = match self.place {
            ChordPlace::Degree(degree) => {
                push_degree(&mut text, degree, quality.lowercase, glyphs);
                None
            }
            ChordPlace::Secondary { degree, target } => {
                push_degree(&mut text, degree, quality.lowercase, glyphs);
                Some(target)
            }
            ChordPlace::TritoneSubstitute { target } => {
                text.push_str("sub");
                push_numeral(&mut text, Accidental::Natural, 5, quality.lowercase, glyphs);
                (target != Degree::TONIC).then_some(target)
            }
        };
        push_quality(&mut text, quality.mark, &quality.figure, glyphs);
        if let Some(target) = target {
            text.push('/');
            push_degree(&mut text, target, triad_is_minor(target, mode), glyphs);
        }
        Some(text)
    }
}

fn push_degree(text: &mut String, degree: Degree, lowercase: bool, glyphs: Glyphs) {
    push_numeral(
        text,
        degree.accidental(),
        degree.number(),
        lowercase,
        glyphs,
    );
}

/// Whether the triad on `degree` of `mode` has a minor third: the mode's own triad on a natural
/// degree; a lowered degree counts as major (`♭VI`), a raised one as minor (`♯iv`).
fn triad_is_minor(degree: Degree, mode: Mode) -> bool {
    match degree.accidental().semitones() {
        0 => {
            let semitones = mode.semitones();
            let index = usize::from(degree.number()) - 1;
            (semitones[(index + 2) % 7] + 12 - semitones[index]) % 12 == 3
        }
        alteration => alteration > 0,
    }
}

/// Reads the numeral in `chars[start..end]` (trimmed, not empty).
fn parse_numeral(
    chars: &[char],
    start: usize,
    end: usize,
    catalog: &ChordCatalog,
) -> Result<Numeral, NumeralError> {
    // A slash followed by a numeral starts the target; any other slash is part of the figure
    // (`6/9`).
    let target_start = chars[start..end]
        .iter()
        .rposition(|&c| c == '/')
        .map(|slash| start + slash + 1)
        .filter(|&after| starts_like_numeral(&chars[after..end]));
    let main_end = target_start.map_or(end, |after| after - 1);

    let tritone = chars[start..main_end].starts_with(&['s', 'u', 'b']);
    let (accidental, at) = if tritone {
        (Accidental::Natural, start + 3)
    } else {
        read_accidental(chars, start, main_end)?
    };
    let (number, lowercase, at) = read_roman(chars, at, main_end)?;
    if tritone && number != 5 {
        return Err(NumeralError::new(
            start + 3,
            NumeralErrorKind::Numeral(text(chars, start + 3, main_end)),
        ));
    }
    let quality_start = at;
    let (mark, at) = match chars.get(at).and_then(|&c| NumeralMark::from_char(c)) {
        Some(mark) if at < main_end => (Some(mark), at + 1),
        _ => (None, at),
    };
    let quality = Quality {
        lowercase,
        mark,
        figure: text(chars, at, main_end),
    };
    let chord = quality.resolve(catalog).ok_or_else(|| {
        NumeralError::new(
            quality_start,
            NumeralErrorKind::Chord(text(chars, quality_start, main_end)),
        )
    })?;

    let target = target_start
        .map(|after| {
            let target_error =
                || NumeralError::new(after, NumeralErrorKind::Target(text(chars, after, end)));
            let (accidental, at) =
                read_accidental(chars, after, end).map_err(|_| target_error())?;
            let (number, _, at) = read_roman(chars, at, end).map_err(|_| target_error())?;
            if at != end {
                return Err(target_error());
            }
            Ok(Degree::new(number, accidental).expect("I … VII"))
        })
        .transpose()?;
    let degree = Degree::new(number, accidental).expect("I … VII");
    let place = match (tritone, target) {
        (true, target) => ChordPlace::TritoneSubstitute {
            target: target.unwrap_or(Degree::TONIC),
        },
        (false, Some(target)) => ChordPlace::Secondary { degree, target },
        (false, None) => ChordPlace::Degree(degree),
    };
    Ok(Numeral {
        place,
        chord_id: chord.id().to_owned(),
    })
}

/// Whether `chars` start with a numeral, after any sharps or flats.
fn starts_like_numeral(chars: &[char]) -> bool {
    chars
        .iter()
        .find(|&&c| !super::is_accidental_sign(c))
        .is_some_and(|&c| is_roman(c))
}

fn is_roman(c: char) -> bool {
    matches!(c, 'I' | 'V' | 'i' | 'v')
}

/// Reads `I` … `VII` in one case at `chars[start..end]`: the number, whether it is lower case,
/// and where it ends.
fn read_roman(chars: &[char], start: usize, end: usize) -> Result<(u8, bool, usize), NumeralError> {
    let len = chars[start..end]
        .iter()
        .take_while(|&&c| is_roman(c))
        .count();
    let letters = text(chars, start, start + len);
    if len == 0 {
        return Err(NumeralError::new(
            start,
            NumeralErrorKind::Numeral(text(chars, start, end)),
        ));
    }
    let lowercase = letters.chars().all(|c| c.is_ascii_lowercase());
    if !lowercase && !letters.chars().all(|c| c.is_ascii_uppercase()) {
        return Err(NumeralError::new(
            start,
            NumeralErrorKind::MixedCase(letters),
        ));
    }
    let upper = letters.to_ascii_uppercase();
    let number = NUMERALS
        .iter()
        .position(|&numeral| numeral == upper)
        .ok_or_else(|| NumeralError::new(start, NumeralErrorKind::Numeral(letters.clone())))?;
    Ok((number as u8 + 1, lowercase, start + len))
}
