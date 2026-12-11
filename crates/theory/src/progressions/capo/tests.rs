use std::time::{Duration, Instant};

use proptest::prelude::*;

use super::*;
use crate::notes::Key;
use crate::progressions::{ChordRoot, ProgressionChord, parse_shape};
use crate::tuning::TuningCatalog;

fn catalog() -> &'static ChordCatalog {
    ChordCatalog::builtin()
}

fn tuning(id: &str) -> Tuning {
    TuningCatalog::builtin().get(id).unwrap().clone()
}

fn guitar() -> Tuning {
    tuning("guitar-6-standard")
}

fn chord(root: &str, chord_id: &str) -> ProgressionChord {
    ProgressionChord::new(root.parse::<ChordRoot>().unwrap(), chord_id, 4)
}

fn progression(key: &str, chords: Vec<ProgressionChord>) -> Progression {
    Progression {
        chords,
        ..Progression::new("test", "Test", key.parse::<Key>().unwrap())
    }
}

/// I–V–vi–IV in `key`.
fn pop(key: &str) -> Progression {
    progression(
        key,
        vec![
            chord("1", "major"),
            chord("5", "major"),
            chord("6", "minor"),
            chord("4", "major"),
        ],
    )
}

fn options(progression: &Progression, tuning: &Tuning) -> Vec<CapoOption> {
    capo_options(
        progression,
        catalog(),
        tuning,
        22,
        &VoicingOptions::default(),
    )
    .unwrap()
}

fn capos(options: &[CapoOption]) -> Vec<u8> {
    options.iter().map(|option| option.capo).collect()
}

fn at(options: &[CapoOption], capo: u8) -> &CapoOption {
    options.iter().find(|option| option.capo == capo).unwrap()
}

/// The shapes' names joined: `G–D–Em–C`.
fn names(option: &CapoOption) -> String {
    option
        .shape_symbols(catalog(), Accidentals::Sharps, SymbolStyle::Standard)
        .into_iter()
        .map(|name| name.unwrap_or_else(|| "?".to_owned()))
        .collect::<Vec<_>>()
        .join("–")
}

/// A shape as written: `x32010`, frets above 9 in parentheses.
fn written(voicing: &Voicing) -> String {
    voicing
        .frets()
        .iter()
        .map(|fret| match fret {
            None => "x".to_owned(),
            Some(fret) if *fret < 10 => fret.to_string(),
            Some(fret) => format!("({fret})"),
        })
        .collect()
}

fn shapes(option: &CapoOption) -> Vec<String> {
    option
        .leading
        .chords
        .iter()
        .map(|chord| chord.voicing.as_ref().map_or("-".to_owned(), written))
        .collect()
}

#[test]
fn open_shapes_in_g_need_no_capo() {
    let ranked = options(&pop("G major"), &guitar());
    assert_eq!(ranked.len(), usize::from(MAX_CAPO) + 1);
    let best = &ranked[0];
    assert_eq!(best.capo, 0);
    assert_eq!(names(best), "G–D–Em–C");
    assert_eq!(shapes(best), ["320033", "xx0232", "022000", "x32010"]);
    assert_eq!(best.shape_key(), "G major".parse::<Key>().unwrap());
    assert_eq!(best.barres, 0);
    assert_eq!(best.missing, 0);
}

#[test]
fn e_flat_takes_a_capo_for_open_shapes() {
    let ranked = options(&pop("Eb major"), &guitar());
    let best = &ranked[0];
    assert!([1, 3].contains(&best.capo), "capo {}", best.capo);
    assert_eq!(names(at(&ranked, 3)), "C–G–Am–F");
    assert_eq!(names(at(&ranked, 1)), "D–A–Bm–G");
    assert_eq!(
        at(&ranked, 3).shape_key(),
        "C major".parse::<Key>().unwrap()
    );
    // Without a capo the shapes are barres and stretches.
    let none = at(&ranked, 0);
    assert_eq!(names(none), "E♭–B♭–Cm–A♭");
    assert!(none.cost > best.cost);
    assert!(none.open_strings < best.open_strings);
}

#[test]
fn the_shapes_are_named_as_played() {
    // I–vi–IV–V in B♭: G–Em–C–D shapes behind a capo on 3.
    let progression_in_b_flat = progression(
        "Bb major",
        vec![
            chord("1", "major"),
            chord("6", "minor"),
            chord("4", "major"),
            chord("5", "major"),
        ],
    );
    let ranked = options(&progression_in_b_flat, &guitar());
    assert_eq!(ranked[0].capo, 3);
    assert_eq!(names(&ranked[0]), "G–Em–C–D");
    // A note root and a slash bass move too, spelled in the shapes' key.
    let mut slash = chord("Eb", "major");
    slash.bass = Some("G".parse().unwrap());
    let with_slash = progression("Bb major", vec![chord("1", "major"), slash]);
    let ranked = options(&with_slash, &guitar());
    assert_eq!(names(at(&ranked, 3)), "G–C/E");
    assert_eq!(names(at(&ranked, 1)), "A–D/F♯");
    assert_eq!(names(at(&ranked, 0)), "B♭–E♭/G");
}

#[test]
fn the_same_shapes_cost_the_same_at_every_capo() {
    // A♭ with a capo on 1 is played with G's shapes: the same cost but the capo's weight.
    let g = options(&pop("G major"), &guitar());
    let a_flat = options(&pop("Ab major"), &guitar());
    let (open, capo1) = (at(&g, 0), at(&a_flat, 1));
    assert_eq!(names(capo1), "G–D–Em–C");
    assert_eq!(shapes(capo1), ["431144", "xx1343", "133111", "x43121"]);
    assert_eq!(capo1.cost - open.cost, CAPO_WEIGHT);
    assert_eq!(capo1.open_strings, open.open_strings);
    // A♭'s own shapes are barres. Each is its chord's best, so the voice-leading cost alone
    // would not count that; the ranking does.
    let own = at(&a_flat, 0);
    assert!(own.barres >= 2);
    assert!(own.cost > capo1.cost);
}

#[test]
fn locked_shapes_are_not_used() {
    let mut locked = pop("G major");
    locked.chords[0].shape = Some(parse_shape("3,5,5,4,3,3").unwrap());
    let ranked = options(&locked, &guitar());
    assert!(ranked.iter().all(|option| !option.leading.chords[0].locked));
    let plain = options(&pop("G major"), &guitar());
    for (a, b) in ranked.iter().zip(&plain) {
        assert_eq!((a.capo, a.cost, &a.leading), (b.capo, b.cost, &b.leading));
    }
}

#[test]
fn the_start_fret_is_not_used() {
    let high = VoicingOptions {
        start_fret: 9,
        ..VoicingOptions::default()
    };
    let ranked = capo_options(&pop("G major"), catalog(), &guitar(), 22, &high).unwrap();
    assert_eq!(ranked, options(&pop("G major"), &guitar()));
}

#[test]
fn a_chord_with_no_shape_is_missing_at_every_capo() {
    let mut odd = pop("G major");
    odd.chords[1].chord_id = "no-such-chord".to_owned();
    for option in &options(&odd, &guitar()) {
        assert_eq!(option.missing, 1);
        assert!(option.leading.chords[1].voicing.is_none());
        let symbols = option.shape_symbols(catalog(), Accidentals::Flats, SymbolStyle::Standard);
        assert_eq!(symbols[1], None);
    }
}

#[test]
fn fewer_missing_chords_rank_first() {
    // The best capo for G, if one of its chords had no shape, ranks below every other.
    let mut ranked = options(&pop("G major"), &guitar());
    assert_eq!(ranked[0].capo, 0);
    ranked[0].missing = 1;
    rank(&mut ranked);
    assert_eq!(ranked[7].capo, 0);
    assert!(
        ranked[..7]
            .windows(2)
            .all(|pair| pair[0].cost <= pair[1].cost)
    );
}

#[test]
fn bad_necks_are_errors() {
    let progression = pop("G major");
    let short = capo_options(
        &progression,
        catalog(),
        &guitar(),
        8,
        &VoicingOptions::default(),
    );
    assert!(short.is_err());
    let wide = VoicingOptions {
        max_span: 9,
        ..VoicingOptions::default()
    };
    assert!(capo_options(&progression, catalog(), &guitar(), 22, &wide).is_err());
}

#[test]
fn an_empty_progression_ranks_by_capo() {
    let empty = progression("C major", Vec::new());
    let ranked = options(&empty, &guitar());
    assert_eq!(capos(&ranked), [0, 1, 2, 3, 4, 5, 6, 7]);
    assert!(ranked.iter().all(|option| option.leading.chords.is_empty()));
}

// ---------------------------------------------------------------------------------------------
// Properties

fn any_chord() -> impl Strategy<Value = ProgressionChord> {
    (
        proptest::sample::select(vec!["1", "2", "3", "4", "5", "6", "b7", "5/2", "sub", "Eb"]),
        proptest::sample::select(vec![
            "major", "minor", "dom7", "min7", "maj7", "sus4", "dim",
        ]),
    )
        .prop_map(|(root, id)| chord(root, id))
}

fn any_key() -> impl Strategy<Value = Key> {
    proptest::sample::select(vec![
        "C major", "G major", "Eb major", "F# major", "Db major", "A minor", "C# minor",
        "Bb minor", "D Dorian",
    ])
    .prop_map(|key| key.parse::<Key>().unwrap())
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(24))]

    /// On every built-in tuning (4 to 9 strings) every capo from 0 to 7 is ranked once, in
    /// order; every shape sounds its chord from the capo up, and the shapes are named a capo's
    /// semitones below the chords, in a key that many semitones below.
    #[test]
    fn every_capo_plays_the_progressions_chords(
        tuning_index in 0..TuningCatalog::builtin().tunings().len(),
        key in any_key(),
        chords in proptest::collection::vec(any_chord(), 1..6),
    ) {
        let tuning = TuningCatalog::builtin().tunings()[tuning_index].clone();
        let progression = Progression {
            chords,
            ..Progression::new("test", "Test", key)
        };
        let ranked = options(&progression, &tuning);
        let mut seen = capos(&ranked);
        seen.sort_unstable();
        prop_assert_eq!(seen, (0..=MAX_CAPO).collect::<Vec<_>>());
        for pair in ranked.windows(2) {
            prop_assert!(
                (pair[0].missing, pair[0].cost, pair[0].capo)
                    < (pair[1].missing, pair[1].cost, pair[1].capo)
            );
        }
        for option in &ranked {
            let capo = option.capo;
            let down = -i32::from(capo);
            prop_assert_eq!(
                option.shape_key().tonic().pitch_class(),
                key.tonic().pitch_class().transpose(down)
            );
            prop_assert_eq!(option.shape_key().mode(), key.mode());
            prop_assert_eq!(option.leading.chords.len(), progression.chords.len());
            for (index, (chord, voiced)) in
                progression.chords.iter().zip(&option.leading.chords).enumerate()
            {
                let root = chord.root_name(key, Accidentals::Sharps).name.pitch_class();
                let shape = &option.shapes.chords[index];
                prop_assert_eq!(
                    shape.root_name(option.shape_key(), Accidentals::Sharps).name.pitch_class(),
                    root.transpose(down)
                );
                prop_assert_eq!(&shape.chord_id, &chord.chord_id);
                let voicing = voiced.voicing.as_ref();
                prop_assert!(voicing.is_some(), "{} capo {capo} chord {index}", tuning.id());
                let tones = catalog().get(&chord.chord_id).unwrap().pitch_classes(root);
                for note in voicing.unwrap().notes() {
                    prop_assert!(note.fret >= capo);
                    prop_assert!(tones.contains(&note.note.pitch_class()));
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Speed

/// 16 bars of two chords each (32 chords, 14 of them different) at all eight capos on 4, 6 and
/// 9 strings: eight Open shapes searches. The target is under 200 ms in WASM, which the app's
/// `capo.test.ts` checks; unoptimised test builds get 4 s.
#[test]
fn sixteen_bars_at_every_capo_are_fast() {
    let budget = if cfg!(debug_assertions) {
        Duration::from_millis(4000)
    } else {
        Duration::from_millis(200)
    };
    let roots = [
        "1", "6", "2", "5", "3", "6", "2", "5", "4", "b7", "1", "5/2", "2", "sub",
    ];
    let ids = [
        "maj7", "min7", "min7", "dom7", "min7", "dom7", "min9", "dom9",
    ];
    let chords = (0..32)
        .map(|i| {
            let mut c = chord(roots[i % roots.len()], ids[i % ids.len()]);
            c.beats = 2;
            c
        })
        .collect();
    let long = progression("Bb major", chords);
    assert_eq!(long.bar_count(), 16);
    for id in ["guitar-6-standard", "guitar-9-standard", "bass-4-standard"] {
        let tuning = tuning(id);
        let start = Instant::now();
        let ranked =
            capo_options(&long, catalog(), &tuning, 24, &VoicingOptions::default()).unwrap();
        let took = start.elapsed();
        assert_eq!(ranked.len(), 8);
        eprintln!("{id}: {took:?}");
        assert!(took < budget, "{id} took {took:?}");
    }
}
