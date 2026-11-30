//! Which finger plays each note of a scale position (SPEC §5.2, ADR-62).
//!
//! One function per position system of [`scale_positions`](crate::scale_positions). They only
//! say how a position is fingered: which notes it has is decided there. Fingers are
//! [`OPEN`] for an open string (the capo fret, with a capo) and 1 (index) to 4 (little finger)
//! otherwise; a note with no sensible finger has `None`.
//!
//! The hand is one size everywhere on the neck: it reaches [`REACH`] frets, one finger per
//! fret and one stretch. No string gets a finger twice on different frets, and fingers rise
//! with the frets.

use crate::fretboard::Position;

/// The "finger" of an open string.
pub const OPEN: u8 = 0;

/// Frets the hand reaches from the first finger to the fourth: one more than it has fingers.
pub const REACH: u8 = 5;

/// Where a note is played, in the fretboard's coordinates (ADR-18: string 1 = highest,
/// absolute frets). All that fingers depend on.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FretCell {
    pub string: u8,
    pub fret: u8,
}

impl From<&Position> for FretCell {
    fn from(position: &Position) -> Self {
        Self {
            string: position.string,
            fret: position.fret,
        }
    }
}

/// The finger of each note of the fret window that starts on fret `start`
/// ([`fret_window`](crate::fret_window)), with a capo on `capo` (0 for none). The result is
/// parallel to `cells`.
///
/// The hand lies at the window's first frettable fret (above the capo) and stays there:
///
/// - **One finger per fret** on its first four frets: 1, 2, 3, 4. This is the whole rule for a
///   window that has no more than four frettable frets.
/// - **The fifth fret** is played with finger 4. A string that has it but not the first fret is
///   played one fret further up: 1 to 4 on the second to the fifth fret. A string that has both
///   is a stretch from finger 1 to finger 4; the notes between take the fingers between, and a
///   single one is placed by its distances as in [`three_nps_fingers`]. A string with a note on
///   all five frets has more notes than the hand has fingers: one finger per fret, and none on
///   the fifth.
/// - **Frets beyond the fifth** can't be reached without moving the hand: no finger.
pub fn window_fingers(cells: &[FretCell], capo: u8, start: u8) -> Vec<Option<u8>> {
    let first = start.max(capo.saturating_add(1));
    by_string(cells, capo, |_, fretted, fret| {
        let offset = |fret: u8| fret.checked_sub(first).filter(|&offset| offset < REACH);
        let reached: Vec<u8> = fretted.iter().copied().filter_map(offset).collect();
        let here = offset(fret)?;
        let has = |offset| reached.contains(&offset);
        match (has(0), has(REACH - 1)) {
            (_, false) => Some(here + 1),
            (false, true) => Some(here),
            (true, true) => match reached[..] {
                [_, _] => Some(if here == 0 { 1 } else { 4 }),
                [low, middle, high] => Some(triple([low, middle, high], here)),
                [_, _, _, _] => (1u8..)
                    .zip(&reached)
                    .find_map(|(finger, &offset)| (offset == here).then_some(finger)),
                _ => (here < REACH - 1).then_some(here + 1),
            },
        }
    })
}

/// The finger of each note of a 3-notes-per-string pattern
/// ([`three_notes_per_string`](crate::three_notes_per_string)), with a capo on `capo` (0 for
/// none). The result is parallel to `cells`.
///
/// Every string is decided on its own, from its frets:
///
/// - **Three fretted notes** within [`REACH`] frets: three adjacent frets are one finger per
///   fret, 1-2-3. Otherwise 1 on the first, 4 on the last, and in the middle 2, or 3 if it is
///   nearer to the last (semitone–tone 1-2-4, tone–semitone 1-3-4, tone–tone 1-2-4).
/// - **An open string and two fretted notes**: one finger per fret from the nut (or capo) if
///   both lie on its first four frets (0-2-3, 0-2-4). Further up, if they are within [`REACH`]
///   frets, 1 on the lower and the other by its distance, one finger per fret, at most 4.
/// - **Fretted notes further apart** than that (most strings of a pentatonic pattern) can't be
///   played without moving the hand, and where it moves is the player's choice: none of the
///   string's fretted notes has a finger.
pub fn three_nps_fingers(cells: &[FretCell], capo: u8) -> Vec<Option<u8>> {
    by_string(cells, capo, |open, fretted, fret| {
        let (&low, &high) = (fretted.first()?, fretted.last()?);
        if high - low >= REACH {
            return None;
        }
        match (open, fretted) {
            (false, &[low, middle, high]) => Some(triple([low, middle, high], fret)),
            (true, &[_, high]) if high - capo <= 4 => Some(fret - capo),
            (true, &[low, _]) => Some((1 + fret - low).min(4)),
            _ => None,
        }
    })
}

/// The finger for `fret`, one of three on a string within [`REACH`] frets: 1-2-3 on adjacent
/// frets, otherwise 1 on the lowest, 4 on the highest, and between them 2, or 3 if it is nearer
/// to the highest.
fn triple([low, middle, high]: [u8; 3], fret: u8) -> u8 {
    if high - low == 2 {
        1 + fret - low
    } else if fret == low {
        1
    } else if fret == high {
        4
    } else if middle - low <= high - middle {
        2
    } else {
        3
    }
}

/// Runs a rule over every cell. Open strings (the capo fret) are [`OPEN`] and frets below the
/// capo, which don't exist, have no finger; for the others `finger` gets whether the string is
/// also played open, the string's fretted frets (ascending, distinct) and the cell's fret.
fn by_string(
    cells: &[FretCell],
    capo: u8,
    finger: impl Fn(bool, &[u8], u8) -> Option<u8>,
) -> Vec<Option<u8>> {
    cells
        .iter()
        .map(|cell| {
            if cell.fret <= capo {
                return (cell.fret == capo).then_some(OPEN);
            }
            let on_string = || cells.iter().filter(|c| c.string == cell.string);
            let open = on_string().any(|c| c.fret == capo);
            let mut fretted: Vec<u8> = on_string()
                .map(|c| c.fret)
                .filter(|&fret| fret > capo)
                .collect();
            fretted.sort_unstable();
            fretted.dedup();
            finger(open, &fretted, cell.fret)
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        PitchClass, ScaleCatalog, Tuning, TuningCatalog, fret_window, three_notes_per_string,
    };

    fn pc(name: &str) -> PitchClass {
        name.parse::<crate::NoteName>().unwrap().pitch_class()
    }

    fn scale(id: &str, root: &str) -> Vec<PitchClass> {
        ScaleCatalog::builtin()
            .get(id)
            .unwrap()
            .pitch_classes(pc(root))
    }

    fn standard() -> Tuning {
        TuningCatalog::builtin()
            .get("guitar-6-standard")
            .unwrap()
            .clone()
    }

    fn cells(frets: &[u8]) -> Vec<FretCell> {
        frets
            .iter()
            .map(|&fret| FretCell { string: 6, fret })
            .collect()
    }

    /// Fingers as written: `1-2-4`, `x` for none.
    fn text(fingers: &[Option<u8>]) -> String {
        fingers
            .iter()
            .map(|f| f.map_or("x".to_owned(), |f| f.to_string()))
            .collect::<Vec<_>>()
            .join("-")
    }

    fn nps(frets: &[u8], capo: u8) -> String {
        text(&three_nps_fingers(&cells(frets), capo))
    }

    fn window(frets: &[u8], capo: u8, start: u8) -> String {
        text(&window_fingers(&cells(frets), capo, start))
    }

    /// A whole position's fingers, one text per string, lowest string first.
    fn per_string(cells: &[FretCell], fingers: &[Option<u8>]) -> Vec<String> {
        let mut result = Vec::new();
        let mut at = 0;
        for chunk in cells.chunk_by(|a, b| a.string == b.string) {
            result.push(text(&fingers[at..at + chunk.len()]));
            at += chunk.len();
        }
        result
    }

    fn pattern(id: &str, root: &str, capo: u8, degree: usize) -> Vec<String> {
        let patterns =
            three_notes_per_string(&standard(), 24, capo, &scale(id, root), pc(root)).unwrap();
        let cells: Vec<FretCell> = patterns
            .iter()
            .find(|p| p.degree == degree)
            .unwrap()
            .positions
            .iter()
            .map(FretCell::from)
            .collect();
        per_string(&cells, &three_nps_fingers(&cells, capo))
    }

    fn major_window(capo: u8, start: u8, span: u8) -> Vec<String> {
        let g_major = scale("major", "G");
        let positions = fret_window(&standard(), 24, capo, &g_major, pc("G"), start, span).unwrap();
        let cells: Vec<FretCell> = positions.iter().map(FretCell::from).collect();
        per_string(&cells, &window_fingers(&cells, capo, start))
    }

    #[test]
    fn three_nps_steps() {
        assert_eq!(nps(&[5, 6, 8], 0), "1-2-4"); // semitone–tone
        assert_eq!(nps(&[5, 7, 8], 0), "1-3-4"); // tone–semitone
        assert_eq!(nps(&[5, 7, 9], 0), "1-2-4"); // tone–tone
        assert_eq!(nps(&[5, 6, 7], 0), "1-2-3"); // semitones
        assert_eq!(nps(&[5, 6, 9], 0), "1-2-4"); // harmonic minor's gap above …
        assert_eq!(nps(&[5, 8, 9], 0), "1-3-4"); // … and below
        assert_eq!(nps(&[1, 3, 5], 0), "1-2-4"); // the same at the nut
        assert_eq!(nps(&[20, 22, 24], 0), "1-2-4");
    }

    #[test]
    fn three_nps_past_the_reach_has_no_fingers() {
        assert_eq!(nps(&[5, 8, 10], 0), "x-x-x");
        assert_eq!(nps(&[5, 7, 10], 0), "x-x-x");
        assert_eq!(nps(&[0, 12, 24], 0), "0-x-x");
        assert_eq!(nps(&[0, 4, 9], 0), "0-x-x");
        assert_eq!(nps(&[1, 12, 24], 0), "x-x-x");
    }

    #[test]
    fn three_nps_with_an_open_string() {
        // On the first four frets: one finger per fret from the nut.
        assert_eq!(nps(&[0, 1, 3], 0), "0-1-3");
        assert_eq!(nps(&[0, 2, 3], 0), "0-2-3");
        assert_eq!(nps(&[0, 2, 4], 0), "0-2-4");
        assert_eq!(nps(&[0, 1, 4], 0), "0-1-4");
        // Further up: from the first finger.
        assert_eq!(nps(&[0, 3, 5], 0), "0-1-3");
        assert_eq!(nps(&[0, 2, 5], 0), "0-1-4");
        assert_eq!(nps(&[0, 1, 5], 0), "0-1-4");
        assert_eq!(nps(&[0, 7, 8], 0), "0-1-2");
        // One fret more is too far.
        assert_eq!(nps(&[0, 1, 6], 0), "0-x-x");
    }

    #[test]
    fn three_nps_with_a_capo() {
        // The capo is the nut, and frets below it don't exist.
        assert_eq!(nps(&[3, 5, 6], 3), "0-2-3");
        assert_eq!(nps(&[3, 5, 6], 2), "1-3-4");
        assert_eq!(nps(&[0, 5, 6, 8], 2), "x-1-2-4");
        // From the capo: 2-3-5, 2-3-5, 2-4-5, 2-4-5, 3-5-7, 3-5-7.
        assert_eq!(
            pattern("major", "G", 2, 6),
            ["0-1-3", "0-1-3", "0-2-3", "0-2-3", "1-2-4", "1-2-4"]
        );
    }

    #[test]
    fn g_major_patterns() {
        // 3-5-7, 3-5-7, 4-5-7, 4-5-7, 5-7-8, 5-7-8.
        assert_eq!(
            pattern("major", "G", 0, 0),
            ["1-2-4", "1-2-4", "1-2-4", "1-2-4", "1-3-4", "1-3-4"]
        );
        // The open one: 0-2-3, 0-2-3, 0-2-4, 0-2-4, 1-3-5, 2-3-5.
        assert_eq!(
            pattern("major", "G", 0, 5),
            ["0-2-3", "0-2-3", "0-2-4", "0-2-4", "1-2-4", "1-2-4"]
        );
    }

    #[test]
    fn three_adjacent_frets_are_one_finger_per_fret() {
        // The strings of A blues that hold the blue note between its neighbours (D Eb E).
        let blues = three_notes_per_string(&standard(), 24, 0, &scale("blues", "A"), pc("A"));
        let adjacent: Vec<Vec<FretCell>> = blues
            .unwrap()
            .iter()
            .flat_map(|p| p.positions.chunks(3))
            .filter(|c| c[0].fret > 0 && c[2].fret - c[0].fret == 2)
            .map(|c| c.iter().map(FretCell::from).collect())
            .collect();
        assert!(!adjacent.is_empty());
        for cells in adjacent {
            assert_eq!(text(&three_nps_fingers(&cells, 0)), "1-2-3");
        }
        assert_eq!(nps(&[1, 2, 3], 0), "1-2-3");
        assert_eq!(nps(&[5, 6, 7], 4), "1-2-3");
    }

    #[test]
    fn pentatonic_pattern_only_fingers_what_one_hand_reaches() {
        // 5-8-10, 7-10-12, 10-12-14, 12-14-17, 15-17-20, 17-20-22.
        assert_eq!(
            pattern("minor-pentatonic", "A", 0, 0),
            ["x-x-x", "x-x-x", "1-2-4", "x-x-x", "x-x-x", "x-x-x"]
        );
    }

    #[test]
    fn four_fret_windows_have_one_finger_per_fret() {
        assert_eq!(window(&[5, 6, 7, 8], 0, 5), "1-2-3-4");
        assert_eq!(window(&[7], 0, 5), "3");
        // Counted from the window, not from the string's first note.
        assert_eq!(window(&[6, 8], 0, 5), "2-4");
        // 2-3-5, 2-3-5, 2-4-5, 2-4-5, 3-5, 2-3-5.
        assert_eq!(
            major_window(0, 2, 4),
            ["1-2-4", "1-2-4", "1-3-4", "1-3-4", "2-4", "1-2-4"]
        );
    }

    #[test]
    fn windows_at_the_nut_and_the_capo() {
        // Fret 0 is open and takes no finger: frets 1 to 4 are one finger per fret.
        assert_eq!(
            major_window(0, 0, 5),
            ["0-2-3", "0-2-3", "0-2-4", "0-2-4", "0-1-3", "0-2-3"]
        );
        // The same with a capo, also when the window starts below it.
        assert_eq!(window(&[2, 3, 4, 5, 6], 2, 2), "0-1-2-3-4");
        assert_eq!(window(&[2, 3, 4, 5, 6], 2, 0), "0-1-2-3-4");
        // Above the capo, the capo fret is out of the window and the hand lies at its start.
        assert_eq!(window(&[4, 6, 7], 2, 4), "1-3-4");
        assert_eq!(window(&[1, 4], 2, 0), "x-2");
    }

    #[test]
    fn five_fret_windows_stretch_once() {
        // Without the window's first fret, the hand plays the upper four.
        assert_eq!(window(&[6, 8, 9], 0, 5), "1-3-4");
        assert_eq!(window(&[9], 0, 5), "4");
        // Without its last fret, the lower four.
        assert_eq!(window(&[5, 7, 8], 0, 5), "1-3-4");
        assert_eq!(window(&[6, 7, 8], 0, 5), "2-3-4");
        // With both, 1 and 4 stretch.
        assert_eq!(window(&[5, 9], 0, 5), "1-4");
        assert_eq!(window(&[5, 6, 9], 0, 5), "1-2-4");
        assert_eq!(window(&[5, 7, 9], 0, 5), "1-2-4");
        assert_eq!(window(&[5, 8, 9], 0, 5), "1-3-4");
        assert_eq!(window(&[5, 6, 8, 9], 0, 5), "1-2-3-4");
        // Five notes, four fingers.
        assert_eq!(window(&[5, 6, 7, 8, 9], 0, 5), "1-2-3-4-x");
        // G major in frets 3 to 7: 3-5-7, 3-5-7, 4-5-7, 4-5-7, 3-5-7, 3-5-7.
        assert_eq!(
            major_window(0, 3, 5),
            ["1-2-4", "1-2-4", "1-2-4", "1-2-4", "1-2-4", "1-2-4"]
        );
    }

    #[test]
    fn wide_windows_finger_only_the_hand_at_their_start() {
        assert_eq!(window(&[5, 7, 8, 10, 12], 0, 5), "1-3-4-x-x");
        assert_eq!(window(&[5, 7, 9, 10], 0, 5), "1-2-4-x");
        assert_eq!(window(&[11, 12], 0, 5), "x-x");
        // From the nut, the hand covers frets 1 to 5.
        assert_eq!(window(&[0, 2, 3, 5, 7], 0, 0), "0-1-2-4-x");
        assert_eq!(window(&[0, 1, 3, 5, 6], 0, 0), "0-1-2-4-x");
    }

    #[test]
    fn no_cells_no_fingers() {
        assert_eq!(window_fingers(&[], 0, 5), []);
        assert_eq!(three_nps_fingers(&[], 0), []);
        // Nothing overflows at the ends of the number range.
        assert_eq!(window(&[255], 255, 255), "0");
        assert_eq!(window(&[255], 254, 255), "1");
    }
}
