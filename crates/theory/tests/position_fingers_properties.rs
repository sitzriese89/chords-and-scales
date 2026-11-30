//! Property tests for the fingers of scale positions.

use proptest::prelude::*;
use theory::position_fingers::{OPEN, REACH};
use theory::scale_positions::NOTES_PER_STRING;
use theory::{
    FretCell, InstrumentKind, Note, PitchClass, ScaleCatalog, Tuning, fret_window,
    three_notes_per_string, three_nps_fingers, window_fingers,
};

fn pitch_class() -> impl Strategy<Value = PitchClass> {
    (0u8..12).prop_map(|value| PitchClass::new(value).unwrap())
}

/// 4 to 9 strings rising by 0 to 7 semitones.
fn tuning() -> impl Strategy<Value = Tuning> {
    (
        23u8..=40,
        prop::collection::vec(0u8..=7, Tuning::MIN_STRINGS - 1..Tuning::MAX_STRINGS),
    )
        .prop_map(|(low, steps)| {
            let mut midi = vec![low];
            for step in steps {
                midi.push((midi.last().unwrap() + step).min(Tuning::HIGHEST_NOTE));
            }
            let notes = midi
                .into_iter()
                .map(|m| Note::from_midi(m).unwrap())
                .collect();
            Tuning::new("any", "Any", InstrumentKind::Guitar, notes).unwrap()
        })
}

/// A random set of pitch classes, or a catalog scale on a random root.
fn scale() -> impl Strategy<Value = Vec<PitchClass>> {
    let count = ScaleCatalog::builtin().scales().len();
    prop_oneof![
        prop::collection::vec(pitch_class(), 0..=12),
        Just((0..12).map(|v| PitchClass::new(v).unwrap()).collect()),
        (0..count, pitch_class())
            .prop_map(|(index, root)| ScaleCatalog::builtin().scales()[index].pitch_classes(root)),
    ]
}

/// A fret count and a capo below it.
fn neck() -> impl Strategy<Value = (u8, u8)> {
    (12u8..=27).prop_flat_map(|frets| (Just(frets), 0..frets))
}

/// What holds for every position: open strings are 0, other fingers 1 to 4, rising with the
/// frets of a string and never used twice on it, all within the hand's reach.
fn check(cells: &[FretCell], fingers: &[Option<u8>], capo: u8) -> Result<(), TestCaseError> {
    prop_assert_eq!(cells.len(), fingers.len());
    for (cell, finger) in cells.iter().zip(fingers) {
        if cell.fret == capo {
            prop_assert_eq!(*finger, Some(OPEN));
        } else if let Some(finger) = finger {
            prop_assert!((1..=4).contains(finger), "finger {finger}");
        }
    }
    let pairs: Vec<_> = cells.iter().zip(fingers).collect();
    for string in pairs.chunk_by(|a, b| a.0.string == b.0.string) {
        let given: Vec<(u8, u8)> = string
            .iter()
            .filter_map(|(cell, finger)| finger.map(|f| (cell.fret, f)))
            .collect();
        for pair in given.windows(2) {
            prop_assert!(pair[0].0 < pair[1].0);
            prop_assert!(pair[0].1 < pair[1].1, "(fret, finger) {given:?}");
        }
        let fretted: Vec<u8> = given.iter().map(|g| g.0).filter(|&f| f > capo).collect();
        if let (Some(low), Some(high)) = (fretted.first(), fretted.last()) {
            prop_assert!(high - low < REACH, "(fret, finger) {given:?}");
        }
    }
    Ok(())
}

proptest! {
    #[test]
    fn window_fingers_are_playable(
        tuning in tuning(),
        (frets, capo) in neck(),
        set in scale(),
        root in pitch_class(),
        start in 0u8..=27,
        span in 0u8..=12,
    ) {
        let window = fret_window(&tuning, frets, capo, &set, root, start, span).unwrap();
        let cells: Vec<FretCell> = window.iter().map(FretCell::from).collect();
        let fingers = window_fingers(&cells, capo, start);
        check(&cells, &fingers, capo)?;
        // Exactly the first five frettable frets are reached, one finger per fret if the window
        // has no more than four; a string with all five leaves the last one out.
        let first = start.max(capo + 1);
        let last = (start + span).saturating_sub(1).min(frets);
        for (cell, finger) in cells.iter().zip(&fingers) {
            if cell.fret == capo {
                continue;
            }
            let offset = cell.fret - first;
            if last < first + 4 {
                prop_assert_eq!(*finger, Some(offset + 1));
            }
            let all_five = (first..first + REACH)
                .all(|fret| cells.contains(&FretCell { fret, ..*cell }));
            let reached = offset < REACH - u8::from(all_five);
            prop_assert_eq!(finger.is_some(), reached, "{:?}: {:?}", cell, finger);
        }
    }

    #[test]
    fn three_nps_fingers_are_playable(
        tuning in tuning(),
        (frets, capo) in neck(),
        set in scale(),
        root in pitch_class(),
    ) {
        for pattern in three_notes_per_string(&tuning, frets, capo, &set, root).unwrap() {
            let cells: Vec<FretCell> = pattern.positions.iter().map(FretCell::from).collect();
            let fingers = three_nps_fingers(&cells, capo);
            check(&cells, &fingers, capo)?;
            // A string's fretted notes all have a finger or none does.
            for (cells, fingers) in cells
                .chunks(NOTES_PER_STRING)
                .zip(fingers.chunks(NOTES_PER_STRING))
            {
                let fretted: Vec<u8> =
                    cells.iter().map(|c| c.fret).filter(|&f| f > capo).collect();
                let reached = fretted[fretted.len() - 1] - fretted[0] < REACH;
                for (cell, finger) in cells.iter().zip(fingers) {
                    prop_assert_eq!(finger.is_some(), reached || cell.fret == capo);
                }
                if fretted.len() == NOTES_PER_STRING && reached {
                    // Adjacent frets are one finger per fret.
                    let last = if fretted[2] - fretted[0] == 2 { 3 } else { 4 };
                    prop_assert_eq!((fingers[0], fingers[2]), (Some(1), Some(last)));
                }
            }
        }
    }

    #[test]
    fn a_capo_moves_the_nut(
        frets in prop::collection::btree_set(0u8..=12, 1..6),
        shift in 0u8..=12,
        start in 0u8..=12,
    ) {
        // The same shape above a capo is fingered as it is above the nut.
        let at = |by: u8| -> Vec<FretCell> {
            frets.iter().map(|fret| FretCell { string: 1, fret: fret + by }).collect()
        };
        prop_assert_eq!(three_nps_fingers(&at(0), 0), three_nps_fingers(&at(shift), shift));
        prop_assert_eq!(
            window_fingers(&at(0), 0, start),
            window_fingers(&at(shift), shift, start + shift)
        );
    }
}
