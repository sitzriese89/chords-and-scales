use std::time::{Duration, Instant};

use proptest::prelude::*;

use super::*;
use crate::notes::{Key, NoteName};
use crate::progressions::{ChordRoot, parse_shape};
use crate::tuning::TuningCatalog;
use crate::voicings::DEFAULT_MAX_SPAN;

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

fn locked(mut chord: ProgressionChord, shape: &str) -> ProgressionChord {
    chord.shape = Some(parse_shape(shape).unwrap());
    chord
}

fn progression(key: &str, chords: Vec<ProgressionChord>) -> Progression {
    Progression {
        chords,
        ..Progression::new("test", "Test", key.parse::<Key>().unwrap())
    }
}

/// I–vi–ii–V in C major.
fn turnaround() -> Progression {
    progression(
        "C major",
        vec![
            chord("1", "maj7"),
            chord("6", "min7"),
            chord("2", "min7"),
            chord("5", "dom7"),
        ],
    )
}

fn mode(mode: VoiceLeadingMode) -> VoiceLeadingOptions {
    VoiceLeadingOptions {
        mode,
        ..VoiceLeadingOptions::default()
    }
}

fn lead(progression: &Progression, tuning: &Tuning, options: &VoiceLeadingOptions) -> VoiceLeading {
    voice_lead(progression, catalog(), tuning, 22, 0, options).unwrap()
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

fn shapes(led: &VoiceLeading) -> Vec<String> {
    led.chords
        .iter()
        .map(|chord| chord.voicing.as_ref().map_or("-".to_owned(), written))
        .collect()
}

/// The cost of a choice of candidates, summed as the module docs say: an independent statement
/// of the cost, for checking the search against brute force.
fn cost_of(layers: &[Layer], picks: &[usize], extra: impl Fn(&Voicing) -> i32, capo: u8) -> i32 {
    let mut cost = 0;
    for (index, (layer, &pick)) in layers.iter().zip(picks).enumerate() {
        let candidate = &layer.candidates[pick];
        if !layer.locked {
            cost += candidate.own + extra(&candidate.voicing);
        }
        if index > 0 {
            let before = &layers[index - 1].candidates[picks[index - 1]].voicing;
            cost += change_cost(before, &candidate.voicing, capo);
        }
    }
    cost
}

fn layers_of(progression: &Progression, tuning: &Tuning, limit: usize) -> Vec<Layer> {
    let neck = Neck {
        tuning,
        frets: 22,
        capo: 0,
    };
    let constraints = VoicingOptions {
        limit,
        ..VoicingOptions::default()
    };
    candidates(progression, catalog(), &neck, &constraints)
}

// ---------------------------------------------------------------------------------------------
// The cost

#[test]
fn a_held_note_costs_less_than_a_moved_one() {
    let shape = |text: &str, chord_id: &str, root: &str| {
        let root = root.parse::<NoteName>().unwrap().pitch_class();
        let chord = catalog().get(chord_id).unwrap();
        shape_voicing(&guitar(), 22, 0, chord, root, &parse_shape(text).unwrap()).unwrap()
    };
    let c = shape("x,3,2,0,1,0", "major", "C");
    let am = shape("x,0,2,2,1,0", "minor", "A");
    let f_barre = shape("1,3,3,2,1,1", "major", "F");
    // C to Am: A string 3 → 0, G string 0 → 2; D, B and high E held; no strings change and
    // the hand stays on fret 1.
    assert_eq!(
        change_cost(&c, &am, 0),
        MOVE_WEIGHT * (3 + 2) - HELD_WEIGHT * 3
    );
    assert!(change_cost(&c, &am, 0) < change_cost(&c, &f_barre, 0));
    let step = transition(&c, &am, change_cost(&c, &am, 0));
    // C E G and A C E share C and E.
    assert_eq!(
        step.kept,
        vec![PitchClass::new(0).unwrap(), PitchClass::new(4).unwrap()]
    );
    assert_eq!(step.held, vec![4, 2, 1]);
    assert_eq!(step.frets_moved, 5);
    // The same shape twice holds everything and moves nothing.
    assert_eq!(change_cost(&c, &c, 0), -HELD_WEIGHT * 5);
}

#[test]
fn smoothest_beats_each_chords_best_shape_on_the_changes() {
    let progression = turnaround();
    let smooth = lead(&progression, &guitar(), &mode(VoiceLeadingMode::Smoothest));
    let chosen = lead(&progression, &guitar(), &mode(VoiceLeadingMode::AsChosen));
    assert!(
        smooth.cost <= chosen.cost,
        "{} > {}",
        smooth.cost,
        chosen.cost
    );
    let moved = |led: &VoiceLeading| -> u32 {
        led.chords
            .iter()
            .filter_map(|chord| chord.from_previous.as_ref())
            .map(|step| step.frets_moved)
            .sum()
    };
    assert!(moved(&smooth) <= moved(&chosen));
    // As chosen takes each chord's best-ranked shape.
    for (led, progression_chord) in chosen.chords.iter().zip(&progression.chords) {
        let root = root_pitch_class(progression_chord, &progression);
        let chord = catalog().get(&progression_chord.chord_id).unwrap();
        let best = voicings(&guitar(), 22, 0, chord, root, &VoicingOptions::default()).unwrap();
        assert_eq!(led.voicing.as_ref(), best.first());
        assert!(!led.locked);
    }
    assert_eq!(smooth.chords[0].from_previous, None);
    assert!(smooth.chords[1..].iter().all(|c| c.from_previous.is_some()));
}

#[test]
fn the_reported_cost_adds_up() {
    let progression = turnaround();
    for m in [
        VoiceLeadingMode::Smoothest,
        VoiceLeadingMode::OpenShapes,
        VoiceLeadingMode::AsChosen,
    ] {
        let led = lead(&progression, &guitar(), &mode(m));
        let changes: i32 = led
            .chords
            .iter()
            .filter_map(|chord| chord.from_previous.as_ref())
            .map(|step| step.cost)
            .sum();
        let layers = layers_of(&progression, &guitar(), 50);
        let picks: Vec<usize> = led
            .chords
            .iter()
            .zip(&layers)
            .map(|(chord, layer)| {
                let voicing = chord.voicing.as_ref().unwrap();
                layer
                    .candidates
                    .iter()
                    .position(|c| &c.voicing == voicing)
                    .unwrap()
            })
            .collect();
        let extra = |voicing: &Voicing| match m {
            VoiceLeadingMode::OpenShapes => open_cost(voicing, 0),
            _ => 0,
        };
        assert_eq!(led.cost, cost_of(&layers, &picks, extra, 0), "{m:?}");
        let own: i32 = picks
            .iter()
            .zip(&layers)
            .map(|(&pick, layer)| {
                layer.candidates[pick].own + extra(&layer.candidates[pick].voicing)
            })
            .sum();
        assert_eq!(led.cost, own + changes, "{m:?}");
    }
}

// ---------------------------------------------------------------------------------------------
// The search

/// Every choice of candidates, for small layers.
fn brute_force(layers: &[Layer], extra: impl Fn(&Voicing) -> i32 + Copy) -> i32 {
    let sizes: Vec<usize> = layers.iter().map(|l| l.candidates.len()).collect();
    let mut picks = vec![0; layers.len()];
    let mut best = i32::MAX;
    loop {
        best = best.min(cost_of(layers, &picks, extra, 0));
        let mut i = 0;
        loop {
            if i == picks.len() {
                return best;
            }
            picks[i] += 1;
            if picks[i] < sizes[i] {
                break;
            }
            picks[i] = 0;
            i += 1;
        }
    }
}

#[test]
fn the_search_finds_the_cheapest_choice() {
    let progression = progression(
        "G major",
        vec![
            chord("1", "major"),
            chord("5", "major"),
            chord("6", "minor"),
            chord("4", "major"),
            chord("1", "major"),
        ],
    );
    let layers = layers_of(&progression, &guitar(), 6);
    assert!(layers.iter().all(|l| l.candidates.len() == 6));
    let changes: Vec<Changes> = layers
        .windows(2)
        .map(|pair| Changes::between(&pair[0], &pair[1], 0))
        .collect();
    for extra in [
        (|_: &Voicing| 0) as fn(&Voicing) -> i32,
        |v: &Voicing| open_cost(v, 0),
        |v: &Voicing| window_cost(v, 0, 7),
    ] {
        let (cost, picks) = best_path(&layers, &changes, extra);
        let picks: Vec<usize> = picks.into_iter().map(Option::unwrap).collect();
        assert_eq!(cost, cost_of(&layers, &picks, extra, 0));
        assert_eq!(cost, brute_force(&layers, extra));
    }
}

#[test]
fn a_lock_pulls_the_chords_before_it() {
    // Greedy from the first chord would take open shapes; a high lock on the last chord makes
    // the whole path cheaper up the neck.
    let free = progression(
        "C major",
        vec![
            chord("1", "major"),
            chord("4", "major"),
            chord("5", "major"),
        ],
    );
    let smooth = lead(&free, &guitar(), &mode(VoiceLeadingMode::Smoothest));
    let mut pinned = free.clone();
    pinned.chords[2] = locked(chord("5", "major"), "x,10,12,12,12,10");
    let pulled = lead(&pinned, &guitar(), &mode(VoiceLeadingMode::Smoothest));
    assert_eq!(shapes(&pulled)[2], "x(10)(12)(12)(12)(10)");
    assert!(pulled.chords[2].locked);
    let height = |led: &VoiceLeading, i: usize| led.chords[i].voicing.as_ref().unwrap().lowest_fret;
    assert!(
        height(&pulled, 1) > height(&smooth, 1),
        "{:?} vs {:?}",
        shapes(&pulled),
        shapes(&smooth)
    );
}

#[test]
fn a_lock_that_is_not_a_voicing_of_its_chord_is_not_kept() {
    let mut progression = turnaround();
    // A C major shape on an A minor 7 chord, and a shape for five strings.
    progression.chords[1] = locked(chord("6", "min7"), "x,3,2,0,1,0");
    progression.chords[2] = locked(chord("2", "min7"), "x,5,7,5,6");
    let led = lead(&progression, &guitar(), &mode(VoiceLeadingMode::AsChosen));
    assert!(!led.chords[1].locked);
    assert!(!led.chords[2].locked);
    assert!(led.chords.iter().all(|c| c.voicing.is_some()));
}

#[test]
fn a_chord_with_no_shape_splits_the_search() {
    let mut progression = turnaround();
    progression.chords[2].chord_id = "no-such-chord".to_owned();
    let led = lead(&progression, &guitar(), &mode(VoiceLeadingMode::Smoothest));
    assert!(led.chords[2].voicing.is_none());
    assert!(led.chords[2].from_previous.is_none());
    assert!(led.chords[3].from_previous.is_none());
    assert!(led.chords[1].from_previous.is_some());
    assert!(led.chords[3].voicing.is_some());
    // Each part is as good as on its own.
    let first = progression.chords[..2].to_vec();
    let alone = lead(
        &Progression {
            chords: first,
            ..progression.clone()
        },
        &guitar(),
        &mode(VoiceLeadingMode::Smoothest),
    );
    assert_eq!(shapes(&alone), shapes(&led)[..2]);
}

#[test]
fn an_empty_progression_has_no_shapes() {
    let empty = progression("C major", Vec::new());
    let led = lead(&empty, &guitar(), &VoiceLeadingOptions::default());
    assert!(led.chords.is_empty());
    assert_eq!(led.cost, 0);
}

#[test]
fn bad_necks_and_windows_are_errors() {
    let options = VoiceLeadingOptions::default();
    let p = turnaround();
    assert!(matches!(
        voice_lead(&p, catalog(), &guitar(), 5, 0, &options),
        Err(VoiceLeadingError::Voicing(_))
    ));
    let wide = VoiceLeadingOptions {
        constraints: VoicingOptions {
            max_span: 9,
            ..VoicingOptions::default()
        },
        ..options
    };
    assert!(matches!(
        voice_lead(&p, catalog(), &guitar(), 22, 0, &wide),
        Err(VoiceLeadingError::Voicing(VoicingError::Span(9)))
    ));
    for start in [0, 3, 23] {
        let window = VoiceLeadingOptions {
            mode: VoiceLeadingMode::StayInPosition,
            window: Some(start),
            ..options
        };
        let result = voice_lead(&p, catalog(), &guitar(), 22, 3, &window);
        assert_eq!(result, Err(VoiceLeadingError::Window(start)));
    }
    // Other modes ignore the window.
    let ignored = VoiceLeadingOptions {
        window: Some(0),
        ..options
    };
    assert!(voice_lead(&p, catalog(), &guitar(), 22, 0, &ignored).is_ok());
}

// ---------------------------------------------------------------------------------------------
// The modes

#[test]
fn stay_in_position_keeps_every_shape_in_one_window() {
    let progression = turnaround();
    let led = lead(
        &progression,
        &guitar(),
        &mode(VoiceLeadingMode::StayInPosition),
    );
    let start = led.window.expect("a window");
    let end = start + POSITION_FRETS - 1;
    for chord in &led.chords {
        let voicing = chord.voicing.as_ref().unwrap();
        for note in voicing.notes().filter(|note| note.fret > 0) {
            assert!((start..=end).contains(&note.fret), "{:?}", shapes(&led));
        }
    }
    // A window the user picks.
    let at_seven = VoiceLeadingOptions {
        window: Some(7),
        ..mode(VoiceLeadingMode::StayInPosition)
    };
    let led = lead(&progression, &guitar(), &at_seven);
    assert_eq!(led.window, Some(7));
    for chord in &led.chords {
        let voicing = chord.voicing.as_ref().unwrap();
        assert!(
            voicing
                .notes()
                .all(|note| note.fret == 0 || (7..=11).contains(&note.fret))
        );
    }
    // The other modes have no window.
    assert_eq!(
        lead(&progression, &guitar(), &mode(VoiceLeadingMode::Smoothest)).window,
        None
    );
}

#[test]
fn open_shapes_prefer_open_strings() {
    let progression = progression(
        "G major",
        vec![
            chord("1", "major"),
            chord("5", "major"),
            chord("6", "minor"),
            chord("4", "major"),
        ],
    );
    let open = lead(&progression, &guitar(), &mode(VoiceLeadingMode::OpenShapes));
    assert_eq!(shapes(&open), ["320033", "xx0232", "022000", "x32010"]);
    let count = |led: &VoiceLeading| -> usize {
        led.chords
            .iter()
            .map(|c| {
                c.voicing
                    .as_ref()
                    .unwrap()
                    .notes()
                    .filter(|n| n.fret == 0)
                    .count()
            })
            .sum()
    };
    let smooth = lead(&progression, &guitar(), &mode(VoiceLeadingMode::Smoothest));
    assert!(count(&open) >= count(&smooth));
}

#[test]
fn open_strings_with_a_capo_are_the_capo_fret() {
    let progression = progression("A major", vec![chord("1", "major"), chord("4", "major")]);
    let led = voice_lead(
        &progression,
        catalog(),
        &guitar(),
        22,
        2,
        &mode(VoiceLeadingMode::OpenShapes),
    )
    .unwrap();
    // G and C shapes behind a capo on 2 sound A and D (the C shape with the 5th on top).
    assert_eq!(shapes(&led), ["542225", "x54235"]);
    for chord in &led.chords {
        let voicing = chord.voicing.as_ref().unwrap();
        assert!(voicing.notes().all(|note| note.fret >= 2));
        assert!(voicing.notes().any(|note| note.fret == 2));
    }
}

// ---------------------------------------------------------------------------------------------
// Properties

fn all_modes() -> impl Strategy<Value = VoiceLeadingMode> {
    proptest::sample::select(vec![
        VoiceLeadingMode::Smoothest,
        VoiceLeadingMode::StayInPosition,
        VoiceLeadingMode::OpenShapes,
        VoiceLeadingMode::AsChosen,
    ])
}

fn any_chord() -> impl Strategy<Value = ProgressionChord> {
    (
        proptest::sample::select(vec!["1", "2", "3", "4", "5", "6", "7", "b7", "5/2", "sub"]),
        proptest::sample::select(vec![
            "major", "minor", "dom7", "min7", "maj7", "sus4", "dim",
        ]),
    )
        .prop_map(|(root, id)| chord(root, id))
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(24))]

    /// On every built-in tuning (4 to 9 strings) every chord gets a shape within the
    /// constraints, a locked shape is always the one kept, and the changes are measured.
    #[test]
    fn every_tuning_voices_every_chord_and_keeps_locks(
        tuning_index in 0..TuningCatalog::builtin().tunings().len(),
        chords in proptest::collection::vec(any_chord(), 1..8),
        lock in proptest::option::of((0..8usize, 0..5usize)),
        m in all_modes(),
    ) {
        let tuning = TuningCatalog::builtin().tunings()[tuning_index].clone();
        let mut progression = progression("D major", chords);
        // Lock one chord to one of its own generated shapes.
        let mut locked_at = None;
        if let Some((at, rank)) = lock {
            let at = at % progression.chords.len();
            let layers = layers_of(&progression, &tuning, 5);
            if let Some(candidate) = layers[at].candidates.get(rank) {
                progression.chords[at].shape = Some(candidate.voicing.frets());
                locked_at = Some((at, candidate.voicing.frets()));
            }
        }
        let led = lead(&progression, &tuning, &mode(m));
        prop_assert_eq!(led.chords.len(), progression.chords.len());
        for (index, chord) in led.chords.iter().enumerate() {
            let voicing = chord.voicing.as_ref();
            prop_assert!(voicing.is_some(), "{} chord {index}", tuning.id());
            let voicing = voicing.unwrap();
            prop_assert_eq!(voicing.strings.len(), tuning.string_count());
            prop_assert!(voicing.span <= DEFAULT_MAX_SPAN);
            prop_assert_eq!(chord.from_previous.is_some(), index > 0);
        }
        if let Some((at, frets)) = locked_at {
            prop_assert!(led.chords[at].locked);
            prop_assert_eq!(led.chords[at].voicing.as_ref().unwrap().frets(), frets);
        }
    }
}

// ---------------------------------------------------------------------------------------------
// Speed

/// 16 bars of two chords each (32 chords, 14 of them different) in every mode on 4, 6 and 9
/// strings. The target is under 50 ms in WASM (a release build, ADR-71), which the app's
/// `voice-leading.test.ts` checks; a release test build here takes under 20 ms on 9 strings.
/// Unoptimised test builds are 15 to 20 times slower and get a budget of 1 s: the test still
/// catches a search that grows out of hand.
#[test]
fn sixteen_bars_are_fast() {
    let budget = if cfg!(debug_assertions) {
        Duration::from_millis(1000)
    } else {
        Duration::from_millis(50)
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
    let mut slowest = (Duration::ZERO, String::new());
    for id in ["guitar-6-standard", "guitar-9-standard", "bass-4-standard"] {
        let tuning = tuning(id);
        for m in [
            VoiceLeadingMode::Smoothest,
            VoiceLeadingMode::StayInPosition,
            VoiceLeadingMode::OpenShapes,
            VoiceLeadingMode::AsChosen,
        ] {
            let start = Instant::now();
            let led = voice_lead(&long, catalog(), &tuning, 24, 0, &mode(m)).unwrap();
            let took = start.elapsed();
            assert_eq!(led.chords.len(), 32);
            assert!(took < budget, "{id} {m:?} took {took:?}");
            slowest = slowest.max((took, format!("{id} {m:?}")));
        }
    }
    eprintln!("slowest: {} in {:?}", slowest.1, slowest.0);
}
