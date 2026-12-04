//! A chord's quality as numerals write it: case, mark and figure (ADR-30, ADR-76).

use super::NumeralMark;
use crate::chords::{Chord, ChordCatalog};
use crate::notes::Accidental;

/// How a numeral (or a Nashville number) writes a chord: lower case for a minor third, a mark
/// (`°`, `ø`, `+`), and the figure, the rest of the chord's symbol (`7`, `maj7`, `6`, `sus4`).
///
/// `ii7` is minor, no mark, figure `7`: the symbol `m7`. The figure is ASCII, as the catalog
/// stores symbols.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Quality {
    pub lowercase: bool,
    pub mark: Option<NumeralMark>,
    pub figure: String,
}

impl Quality {
    fn new(lowercase: bool, mark: Option<NumeralMark>, figure: &str) -> Self {
        Self {
            lowercase,
            mark,
            figure: figure.to_owned(),
        }
    }

    /// How `chord` is written. The case and mark come from its third and fifth, as Harmonize
    /// numbers stacked chords: a minor third is lower case; a minor third and diminished fifth
    /// is `°`, or `ø` with a minor seventh; a major third and augmented fifth is `+`. The figure
    /// is what is left of the symbol once the case and mark say the rest (`m7b5` → `ø7`,
    /// `dim7` → `°7`, `7#5` → `+7`, `mMaj7` → `maj7`). Each candidate must read back as
    /// `chord` through the catalog; a chord no rule fits (a user chord whose symbol doesn't
    /// start with `m`) is written upper case with its whole symbol.
    pub fn of_chord(chord: &Chord, catalog: &ChordCatalog) -> Self {
        let labels = chord.formula().intervals();
        let has = |degree: u8, accidental: Accidental| {
            labels
                .iter()
                .any(|label| label.degree() == degree && label.accidental() == accidental)
        };
        let minor_third = has(3, Accidental::Flat) && !has(3, Accidental::Natural);
        let major_third = has(3, Accidental::Natural);
        let perfect_fifth = has(5, Accidental::Natural);
        let flat_fifth = has(5, Accidental::Flat) && !perfect_fifth;
        let sharp_fifth = has(5, Accidental::Sharp) && !perfect_fifth;
        let symbol = chord.symbol();

        let mut candidates = Vec::new();
        if minor_third && flat_fifth {
            if has(7, Accidental::Flat)
                && let Some(figure) = symbol.strip_prefix('m').and_then(|s| remove_once(s, "b5"))
            {
                candidates.push(Self::new(true, Some(NumeralMark::HalfDiminished), &figure));
            }
            if let Some(figure) = symbol.strip_prefix("dim") {
                candidates.push(Self::new(true, Some(NumeralMark::Diminished), figure));
            }
        }
        if major_third && sharp_fifth {
            let figure = symbol
                .strip_prefix("aug")
                .map(str::to_owned)
                .or_else(|| remove_once(symbol, "#5"));
            if let Some(figure) = figure {
                candidates.push(Self::new(false, Some(NumeralMark::Augmented), &figure));
            }
        }
        if minor_third && let Some(figure) = symbol.strip_prefix('m') {
            // `mMaj7` is `imaj7`, as Harmonize writes it.
            if let Some(rest) = figure.strip_prefix("Maj") {
                candidates.push(Self::new(true, None, &format!("maj{rest}")));
            }
            candidates.push(Self::new(true, None, figure));
        }
        let whole = Self::new(false, None, symbol);
        candidates
            .into_iter()
            .find(|quality| quality.resolve(catalog).map(Chord::id) == Some(chord.id()))
            .unwrap_or(whole)
    }

    /// The chord this quality names: its symbol put back together (`ø7` → `m7b5`, `+7` →
    /// `7#5`, `°7` → `dim7`, lower case → `m` + figure) and looked up as the symbol parser looks
    /// up suffixes, so aliases and the parser's fallbacks count. A `ø` alone is `ø7`.
    pub fn resolve<'a>(&self, catalog: &'a ChordCatalog) -> Option<&'a Chord> {
        let figure = self.figure.as_str();
        let suffixes: Vec<String> = match self.mark {
            Some(NumeralMark::Diminished) => vec![format!("dim{figure}"), format!("°{figure}")],
            Some(NumeralMark::HalfDiminished) if figure.is_empty() => {
                vec!["m7b5".to_owned(), "ø".to_owned()]
            }
            Some(NumeralMark::HalfDiminished) => {
                vec![format!("m{figure}b5"), format!("ø{figure}")]
            }
            Some(NumeralMark::Augmented) if figure.is_empty() => vec!["aug".to_owned()],
            Some(NumeralMark::Augmented) => vec![
                format!("{figure}#5"),
                format!("aug{figure}"),
                format!("+{figure}"),
            ],
            None if self.lowercase => vec![format!("m{figure}")],
            None => vec![figure.to_owned()],
        };
        suffixes
            .iter()
            .find_map(|suffix| catalog.find_suffix(suffix))
    }
}

/// `text` with the first `part` taken out, or `None` if it has none.
fn remove_once(text: &str, part: &str) -> Option<String> {
    let at = text.find(part)?;
    Some(format!("{}{}", &text[..at], &text[at + part.len()..]))
}
