//! Which finger plays each note of a voicing (SPEC §5.6, ADR-69).
//!
//! One rule, not a table of shapes. Fingers are [`OPEN`] for an open string (the capo fret,
//! with a capo) and 1 (index) to 4 (little finger) otherwise:
//!
//! - **A barre is finger 1** on every note it plays. Without one, no finger plays two notes.
//! - **The fretted notes are taken in hand order:** by fret, low to high, and on one fret from
//!   the lowest string to the highest. Fingers rise strictly in that order (above the barre's
//!   1), so they never go down as frets go up.
//! - **The hand lies at the lowest fretted fret,** one finger per fret: a note gets the finger
//!   of its fret (1 on the lowest fret, 2 on the next, …) unless the notes before it in hand
//!   order have taken that finger, then the next one up. Fingers past 4 are taken back from the
//!   top, so the highest note gets at most 4 and each note one less than the note after it: a
//!   fret past the fourth is a stretch, as in ADR-62.
//! - **The hand reaches [`REACH`] frets.** A shape whose fretted notes span more has no finger on
//!   any of them: which notes belong together is the player's choice, and nothing is guessed.
//!
//! This gives the common open shapes as players finger them: C `x32010` 3-2-1, G `320003`
//! 2-1-3, D `xx0232` 1-3-2, Am `x02210` 2-3-1, E `022100` 2-3-1, A `x02220` 1-2-3, and the barre
//! shapes F `133211` 1-3-4-2-1-1 and Bm `x24432` 1-3-4-2-1.

use super::Barre;
use crate::position_fingers::{OPEN, REACH};

/// The finger of each string of a shape, lowest string first like `frets` (`None` in `frets`
/// is a muted string, and has no finger), with a capo on `capo` (0 for none) and the shape's
/// `barre`, as the generator found it. `None` for a fretted note means no sensible finger; it
/// is then `None` on every fretted note.
pub fn fingers(frets: &[Option<u8>], capo: u8, barre: Option<&Barre>) -> Vec<Option<u8>> {
    let mut fingers: Vec<Option<u8>> = frets
        .iter()
        .map(|fret| fret.filter(|&fret| fret == capo).map(|_| OPEN))
        .collect();
    // (fret, index) of every fretted note, in hand order.
    let mut fretted: Vec<(u8, usize)> = frets
        .iter()
        .enumerate()
        .filter_map(|(index, fret)| fret.filter(|&fret| fret > capo).map(|fret| (fret, index)))
        .collect();
    fretted.sort_unstable();
    let (Some(&(low, _)), Some(&(high, _))) = (fretted.first(), fretted.last()) else {
        return fingers;
    };
    if high - low >= REACH {
        return fingers;
    }
    let count = frets.len();
    let under = |fret: u8, index: usize| {
        barre.is_some_and(|barre| {
            let string = count - index;
            fret == barre.fret
                && (usize::from(barre.highest_string)..=usize::from(barre.lowest_string))
                    .contains(&string)
        })
    };
    let (barred, rest): (Vec<_>, Vec<_>) = fretted
        .into_iter()
        .partition(|&(fret, index)| under(fret, index));
    let base = u8::from(!barred.is_empty());
    let mut chosen = Vec::with_capacity(rest.len());
    let mut previous = base;
    for &(fret, _) in &rest {
        let finger = (previous + 1).max(1 + fret - low);
        chosen.push(finger);
        previous = finger;
    }
    // One past the little finger.
    let mut next: u8 = 5;
    for finger in chosen.iter_mut().rev() {
        *finger = (*finger).min(next.saturating_sub(1));
        next = *finger;
    }
    if chosen.first().is_some_and(|&first| first <= base) {
        return fingers;
    }
    for &(_, index) in &barred {
        fingers[index] = Some(1);
    }
    for (&(_, index), finger) in rest.iter().zip(chosen) {
        fingers[index] = Some(finger);
    }
    fingers
}
