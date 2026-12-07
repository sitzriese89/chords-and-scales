use proptest::prelude::*;

use super::*;
use crate::chords::{ChordCatalog, ChordSymbol};
use crate::notes::{Glyphs, NoteName};
use crate::numerals::Numeral;
use crate::progressions::{ChordRoot, ProgressionChord, TimeSignature};

fn catalog() -> &'static ChordCatalog {
    ChordCatalog::builtin()
}

fn key(text: &str) -> Key {
    text.parse().unwrap()
}

fn degree(text: &str) -> Degree {
    text.parse().unwrap()
}

/// A chord from `root chord_id` or `root chord_id/bass` (`5/2 dom7`, `Ab major`, `1 major/3`),
/// four beats long.
fn chord(text: &str) -> ProgressionChord {
    let (root, rest) = text.split_once(' ').unwrap();
    let (id, bass) = match rest.split_once('/') {
        Some((id, bass)) => (id, Some(bass.parse().unwrap())),
        None => (rest, None),
    };
    let mut chord = ProgressionChord::new(
        root.parse::<ChordRoot>()
            .unwrap_or_else(|e| panic!("{root}: {e}")),
        id,
        4,
    );
    chord.bass = bass;
    chord
}

fn progression(key_text: &str, chords: &[&str]) -> Progression {
    Progression {
        chords: chords.iter().map(|text| chord(text)).collect(),
        ..Progression::new("test", "Test", key(key_text))
    }
}

/// Each chord's function letter (`-` for none) and analysed numeral, `T:I`.
fn summary(progression: &Progression) -> Vec<String> {
    analyze(progression, catalog())
        .chords
        .iter()
        .zip(&progression.chords)
        .map(|(analysis, chord)| {
            let numeral = Numeral {
                place: analysis.place,
                chord_id: chord.chord_id.clone(),
            }
            .format(progression.key.mode(), catalog(), Glyphs::Ascii)
            .unwrap();
            let letter = analysis.function.map_or('-', HarmonicFunction::letter);
            format!("{letter}:{numeral}")
        })
        .collect()
}

fn outside(progression: &Progression) -> Vec<Option<Outside>> {
    analyze(progression, catalog())
        .chords
        .iter()
        .map(|analysis| analysis.outside)
        .collect()
}

/// The patterns as `kind first-last@bars target`.
fn patterns(progression: &Progression) -> Vec<String> {
    analyze(progression, catalog())
        .patterns
        .iter()
        .map(|pattern| {
            format!(
                "{} {}-{}@{}-{} {}",
                pattern.kind.id(),
                pattern.chords.start(),
                pattern.chords.end(),
                pattern.bars.start(),
                pattern.bars.end(),
                pattern.target
            )
        })
        .collect()
}

#[test]
fn function_follows_the_documented_degree_rules() {
    let cases = [
        ("1", HarmonicFunction::Tonic),
        ("2", HarmonicFunction::Subdominant),
        ("3", HarmonicFunction::Tonic),
        ("4", HarmonicFunction::Subdominant),
        ("5", HarmonicFunction::Dominant),
        ("6", HarmonicFunction::Tonic),
        ("7", HarmonicFunction::Dominant),
        ("b2", HarmonicFunction::Subdominant),
        ("b3", HarmonicFunction::Tonic),
        ("b6", HarmonicFunction::Subdominant),
        ("b7", HarmonicFunction::Subdominant),
        ("#7", HarmonicFunction::Dominant),
        ("#4", HarmonicFunction::Subdominant),
    ];
    for (text, function) in cases {
        assert_eq!(
            HarmonicFunction::of_degree(degree(text)),
            function,
            "{text}"
        );
    }
}

#[test]
fn diatonic_chords_take_their_degree_function() {
    let p = progression(
        "C major",
        &[
            "1 maj7", "2 min7", "3 min7", "4 maj7", "5 dom7", "6 min7", "7 min7b5",
        ],
    );
    assert_eq!(
        summary(&p),
        [
            "T:Imaj7", "S:ii7", "T:iii7", "S:IVmaj7", "D:V7", "T:vi7", "D:viiø7"
        ]
    );
    assert_eq!(outside(&p), vec![None; 7]);
}

#[test]
fn chords_typed_as_notes_are_placed_and_analysed_by_sound() {
    // C Am F G in C major: note roots, placed by letter.
    let p = progression("C major", &["C major", "A minor", "F major", "G major"]);
    assert_eq!(summary(&p), ["T:I", "T:vi", "S:IV", "D:V"]);
}

#[test]
fn secondary_dominants_are_placed_on_their_target() {
    // D7 → G7 → C: II7 is V7/V. E7 → Am: V7/vi. Written as places or notes alike.
    let p = progression(
        "C major",
        &[
            "1 major", "D dom7", "5 dom7", "1 major", "E dom7", "6 minor",
        ],
    );
    assert_eq!(
        summary(&p),
        ["T:I", "D:V7/V", "D:V7", "T:I", "D:V7/vi", "T:vi"]
    );
    assert_eq!(
        outside(&p),
        [
            None,
            Some(Outside::Secondary),
            None,
            None,
            Some(Outside::Secondary),
            None
        ]
    );
    let analysis = analyze(&p, catalog());
    assert_eq!(analysis.chords[1].target(), Some(degree("5")));
    assert!(analysis.chords[1].is_secondary_dominant());
    assert!(!analysis.chords[2].is_secondary_dominant());
}

#[test]
fn a_secondary_place_keeps_its_place_and_function_even_when_diatonic() {
    // V/IV as a triad is C major, all in C; it is still the dominant of IV. ii/V is
    // subdominant (of V).
    let p = progression("C major", &["5/4 major", "4 major", "2/5 min7", "5/5 dom7"]);
    assert_eq!(summary(&p), ["D:V/IV", "S:IV", "S:ii7/V", "D:V7/V"]);
    assert_eq!(outside(&p), [None, None, None, Some(Outside::Secondary)]);
}

#[test]
fn secondary_leading_tone_chords_are_secondary_dominants() {
    // F♯°7 → G: vii°7/V; C♯°7 → Dm: vii°7/ii.
    let p = progression("C major", &["F# dim7", "G major", "C# dim7", "D minor"]);
    assert_eq!(summary(&p), ["D:vii°7/V", "D:V", "D:vii°7/ii", "S:ii"]);
}

#[test]
fn borrowed_chords_name_their_mode() {
    // C major: iv and ♭VI and ♭VII from C minor, ♭II from C Phrygian, vii°7 from harmonic
    // minor, IV7 from Dorian, I7 from Mixolydian.
    let p = progression(
        "C major",
        &[
            "4 minor", "b6 major", "b7 major", "b2 major", "7 dim7", "4 dom7", "1 dom7",
        ],
    );
    assert_eq!(
        outside(&p),
        [
            Some(Outside::Borrowed { mode: Mode::Minor }),
            Some(Outside::Borrowed { mode: Mode::Minor }),
            Some(Outside::Borrowed { mode: Mode::Minor }),
            Some(Outside::Borrowed {
                mode: Mode::Phrygian
            }),
            Some(Outside::Borrowed {
                mode: Mode::HarmonicMinor
            }),
            Some(Outside::Borrowed { mode: Mode::Dorian }),
            Some(Outside::Borrowed {
                mode: Mode::Mixolydian
            }),
        ]
    );
    assert_eq!(
        summary(&p),
        [
            "S:iv", "S:bVI", "S:bVII", "S:bII", "D:vii°7", "S:IV7", "T:I7"
        ]
    );
}

#[test]
fn minor_keys_borrow_the_dominant_from_harmonic_minor() {
    // Am Dm E7 Am, then D major (Dorian IV) and a closing A major (Picardy third).
    let p = progression(
        "A minor",
        &[
            "1 minor", "4 minor", "5 dom7", "1 minor", "4 major", "1 major",
        ],
    );
    assert_eq!(
        outside(&p),
        [
            None,
            None,
            Some(Outside::Borrowed {
                mode: Mode::HarmonicMinor
            }),
            None,
            Some(Outside::Borrowed { mode: Mode::Dorian }),
            Some(Outside::Borrowed { mode: Mode::Major }),
        ]
    );
    assert_eq!(summary(&p), ["T:i", "S:iv", "D:V7", "T:i", "S:IV", "T:I"]);
}

#[test]
fn a_tonic_chord_that_resolves_as_a_dominant_is_secondary() {
    // A7 → Dm in A minor is V7/iv; C7 → F in C major is V7/IV, C7 → C7 is I7 (Mixolydian).
    let minor = progression("A minor", &["1 dom7", "4 minor"]);
    assert_eq!(summary(&minor), ["D:V7/iv", "S:iv"]);
    let blues = progression("C major", &["1 dom7", "1 dom7", "4 dom7"]);
    assert_eq!(summary(&blues)[0], "T:I7");
    assert_eq!(summary(&blues)[1], "D:V7/IV");
}

#[test]
fn unresolved_secondary_dominants_stay_secondary_unless_borrowed() {
    // D7 → C in C major is still V7/V (no parallel mode but Lydian has F♯); A7 → F is V7/ii.
    let p = progression("C major", &["D dom7", "1 major", "A dom7", "4 major"]);
    assert_eq!(summary(&p), ["D:V7/V", "T:I", "D:V7/ii", "S:IV"]);
}

#[test]
fn tritone_substitutes_need_to_resolve() {
    // D♭7 → C: subV7. E♭7 → Dm: subV7/ii. D♭7 → F: chromatic.
    let p = progression(
        "C major",
        &[
            "Db dom7", "1 major", "Eb dom7", "2 minor", "Db dom7", "4 major",
        ],
    );
    assert_eq!(
        summary(&p),
        ["D:subV7", "T:I", "D:subV7/ii", "S:ii", "-:bII7", "S:IV"]
    );
    assert_eq!(
        outside(&p),
        [
            Some(Outside::TritoneSubstitute),
            None,
            Some(Outside::TritoneSubstitute),
            None,
            Some(Outside::Chromatic),
            None
        ]
    );
    // Written as a substitute, it stays one wherever it goes.
    let written = progression("C major", &["sub dom7", "4 major"]);
    assert_eq!(summary(&written)[0], "D:subV7");
}

#[test]
fn the_ii_of_a_secondary_two_five_is_secondary() {
    // Bm7 E7 Am in C: ii7/vi V7/vi vi.
    let p = progression("C major", &["B min7", "E dom7", "A min7"]);
    assert_eq!(summary(&p), ["S:ii7/vi", "D:V7/vi", "T:vi7"]);
    assert_eq!(outside(&p)[0], Some(Outside::Secondary));
}

#[test]
fn chromatic_chords_have_no_function() {
    // F♯ major in C: not secondary (B's triad is diminished), not borrowed.
    let p = progression("C major", &["F# major", "1 major"]);
    assert_eq!(summary(&p)[0], "-:#IV");
    assert_eq!(outside(&p)[0], Some(Outside::Chromatic));
}

#[test]
fn a_bass_outside_the_key_makes_the_chord_outside() {
    // C/B♭ has a B♭: from C Mixolydian. C/E is all in C.
    let p = progression("C major", &["1 major/Bb", "1 major/E"]);
    assert_eq!(
        outside(&p),
        [
            Some(Outside::Borrowed {
                mode: Mode::Mixolydian
            }),
            None
        ]
    );
}

#[test]
fn unknown_chords_count_as_their_root() {
    let p = progression("C major", &["1 nope", "b6 nope"]);
    let analysis = analyze(&p, catalog());
    assert_eq!(analysis.chords[0].outside, None);
    assert_eq!(
        analysis.chords[1].outside,
        Some(Outside::Borrowed { mode: Mode::Minor })
    );
}

#[test]
fn analyze_chord_matches_the_progression_analysis() {
    let p = progression(
        "C major",
        &[
            "B min7", "E dom7", "A min7", "Db dom7", "1 major", "4 minor",
        ],
    );
    let whole = analyze(&p, catalog());
    for (index, chord) in p.chords.iter().enumerate() {
        let one = analyze_chord(p.key, chord, p.chords.get(index + 1), catalog());
        assert_eq!(one, whole.chords[index], "chord {index}");
    }
}

#[test]
fn cadences_are_found_with_their_chords_and_bars() {
    // | C | F | G7 | C | → plagal? no: IV → V. Authentic G7 → C in chords 2-3, bars 2-3.
    let p = progression("C major", &["1 major", "4 major", "5 dom7", "1 major"]);
    assert_eq!(patterns(&p), ["authentic 2-3@2-3 1"]);

    let plagal = progression("C major", &["4 major", "1 major", "4 minor", "1 major"]);
    assert_eq!(
        patterns(&plagal),
        ["plagal 0-1@0-1 1", "minor-plagal 2-3@2-3 1"]
    );
    // iv → i in a minor key is plagal.
    let minor = progression("A minor", &["4 minor", "1 minor"]);
    assert_eq!(patterns(&minor), ["plagal 0-1@0-1 1"]);

    let deceptive = progression("C major", &["2 minor", "5 dom7", "6 minor"]);
    assert_eq!(
        patterns(&deceptive),
        ["two-five 0-1@0-1 1", "deceptive 1-2@1-2 6"]
    );
    let flat_six = progression("C major", &["5 dom7", "b6 major"]);
    assert_eq!(patterns(&flat_six), ["deceptive 0-1@0-1 b6"]);

    let leading = progression("C major", &["7 dim7", "1 major"]);
    assert_eq!(patterns(&leading)[0], "authentic 0-1@0-1 1");
}

#[test]
fn half_cadences_end_the_progression_or_a_four_bar_phrase() {
    let ending = progression("C major", &["1 major", "4 major", "5 major", "5 dom7"]);
    assert_eq!(patterns(&ending), ["half 1-3@1-3 5"]);

    // Bar 4 ends on V, bar 5 goes on to IV: a half cadence mid-way. Then V → I is authentic.
    let phrases = progression(
        "C major",
        &[
            "1 major", "6 minor", "2 minor", "5 major", "4 major", "5 major", "1 major",
        ],
    );
    assert_eq!(
        patterns(&phrases),
        [
            "two-five 2-3@2-3 1",
            "half 2-3@2-3 5",
            "authentic 5-6@5-6 1"
        ]
    );

    // A V in bar 2 isn't a phrase end; a V on bar 4 that runs into vi is deceptive only.
    let short = progression(
        "C major",
        &["1 major", "5 major", "4 major", "5 major", "6 minor"],
    );
    assert_eq!(patterns(&short), ["deceptive 3-4@3-4 6"]);
}

#[test]
fn two_five_ones_on_any_degree_and_secondary_resolutions() {
    // | Dm7 G7 | C | : chords 2 beats each make bars.
    let mut p = progression(
        "C major",
        &["2 min7", "5 dom7", "1 maj7", "B min7", "E dom7", "A min7"],
    );
    for chord in &mut p.chords {
        chord.beats = 2;
    }
    assert_eq!(
        patterns(&p),
        [
            "two-five-one 0-2@0-1 1",
            "authentic 1-2@0-1 1",
            "two-five-one 3-5@1-2 6",
            "secondary-resolution 4-5@2-2 6",
        ]
    );
}

#[test]
fn secondary_dominant_chains_resolve_one_by_one() {
    // E7 A7 D7 G7 C: V7/vi → vi (as A7), V7/ii → ii, V7/V → V, then V7 → I.
    let p = progression(
        "C major",
        &["E dom7", "A dom7", "D dom7", "G dom7", "C major"],
    );
    assert_eq!(summary(&p), ["D:V7/vi", "D:V7/ii", "D:V7/V", "D:V7", "T:I"]);
    assert_eq!(
        patterns(&p),
        [
            "secondary-resolution 0-1@0-1 6",
            "secondary-resolution 1-2@1-2 2",
            "secondary-resolution 2-3@2-3 5",
            "authentic 3-4@3-4 1",
        ]
    );
}

#[test]
fn backdoor_from_iv_when_it_comes_first() {
    let p = progression("C major", &["4 min7", "b7 dom7", "1 maj7"]);
    assert_eq!(patterns(&p), ["backdoor 0-2@0-2 1"]);
    let short = progression("C major", &["1 maj7", "b7 dom7", "1 maj7"]);
    assert_eq!(patterns(&short), ["backdoor 1-2@1-2 1"]);
}

#[test]
fn bars_follow_the_time_signature() {
    let mut p = progression("C major", &["5 dom7", "1 major"]);
    p.time = TimeSignature::new(3, 4).unwrap();
    p.chords[0].beats = 5;
    p.chords[1].beats = 1;
    // G7 runs over beats 0-4 (bars 0-1), C is beat 5 (bar 1).
    let analysis = analyze(&p, catalog());
    assert_eq!(analysis.patterns[0].bars, 0..=1);
    assert_eq!(analysis.patterns[0].chords, 0..=1);
}

#[test]
fn an_empty_progression_has_no_analysis() {
    let p = progression("C major", &[]);
    assert_eq!(
        analyze(&p, catalog()),
        Analysis {
            chords: Vec::new(),
            patterns: Vec::new()
        }
    );
}

fn symbols(text: &str) -> Vec<ChordSymbol> {
    text.split_whitespace()
        .map(|symbol| catalog().parse_symbol(symbol).unwrap())
        .collect()
}

fn fit_keys(text: &str) -> Vec<String> {
    keys_that_fit(&symbols(text), catalog(), 4)
        .iter()
        .map(|fit| format!("{} {}", fit.key, fit.diatonic_count()))
        .collect()
}

#[test]
fn keys_that_fit_rank_by_diatonic_chords_then_the_tonic_at_the_ends() {
    assert_eq!(
        fit_keys("C Am F G"),
        ["C major 4", "A minor 4", "G major 3", "F major 3"]
    );
    assert_eq!(fit_keys("Am F C G Am")[..2], ["A minor 5", "C major 5"]);
    // E7 is outside both A minor and C major; the tonic at the ends decides.
    let fits = keys_that_fit(&symbols("Am Dm E7 Am"), catalog(), 2);
    assert_eq!(fits[0].key, key("A minor"));
    assert_eq!(fits[0].diatonic, [true, true, false, true]);
    assert_eq!(fits[0].outside, ["G#".parse::<NoteName>().unwrap()]);
}

#[test]
fn keys_that_fit_are_named_as_the_chords_are_spelled() {
    assert_eq!(fit_keys("Gb Cb Db Gb")[0], "Gb major 4");
    assert_eq!(fit_keys("F# B C# F#")[0], "F# major 4");
    assert_eq!(fit_keys("Db Gb Ab")[0], "Db major 3");
    // No spelling to go by: fewer accidentals (D♭ major's five flats, not C♯'s seven sharps).
    let fits = keys_that_fit(&symbols("Db Gb Ab"), catalog(), 1);
    assert_eq!(fits[0].outside, Vec::<NoteName>::new());
}

#[test]
fn keys_that_fit_nothing_is_empty() {
    assert!(keys_that_fit(&[], catalog(), 4).is_empty());
    assert_eq!(keys_that_fit(&symbols("C Am F G"), catalog(), 2).len(), 2);
}

proptest! {
    /// Transposing a progression doesn't change its analysis: functions, places, reasons and
    /// patterns are relative to the key.
    #[test]
    fn analysis_is_the_same_in_every_key(semitones in 1i32..12, minor in any::<bool>()) {
        let key_text = if minor { "A minor" } else { "C major" };
        let p = progression(key_text, &[
            "1 maj7", "D dom7", "5 dom7", "E dom7", "A min7", "B min7", "E dom7", "4 minor",
            "b7 dom7", "Db dom7", "1 major", "F# major", "5 dom7", "6 minor",
        ]);
        let moved = p.transposed(semitones);
        prop_assert_eq!(analyze(&p, catalog()), analyze(&moved, catalog()));
    }

    /// A chord whose notes are all in the key is never outside it, and has a function.
    #[test]
    fn diatonic_triads_and_sevenths_have_functions(number in 1u8..=7, seventh in any::<bool>(), mode_index in 0usize..7) {
        let mode = Mode::ALL[mode_index];
        let key = Key::new("C".parse().unwrap(), mode).unwrap();
        let stacking = if seventh { crate::harmonize::Stacking::Sevenths } else { crate::harmonize::Stacking::Triads };
        let chords = crate::keys::key_chords(key, stacking, catalog());
        let chord = &chords[usize::from(number) - 1];
        let Some(id) = chord.chord_id.clone() else { return Ok(()); };
        let chord = ProgressionChord::new(ChordRoot::Place(chord.place), id, 4);
        let analysis = analyze_chord(key, &chord, None, catalog());
        prop_assert_eq!(analysis.outside, None);
        prop_assert_eq!(analysis.function, Some(HarmonicFunction::of_degree(Degree::natural(number).unwrap())));
    }
}
