use proptest::prelude::*;

use super::rules::{builtin_parse, parse_rules};
use super::*;
use crate::notes::Glyphs;
use crate::numerals::Numeral;
use crate::progressions::ChordRoot;
use crate::tags::TagRules;

fn catalog() -> &'static ChordCatalog {
    ChordCatalog::builtin()
}

fn scale_catalog() -> &'static ScaleCatalog {
    ScaleCatalog::builtin()
}

/// A chord from `root chord_id` (`5/2 dom7`, `Ab major`), four beats long.
fn chord(text: &str) -> ProgressionChord {
    let (root, id) = text.split_once(' ').unwrap();
    ProgressionChord::new(
        root.parse::<ChordRoot>()
            .unwrap_or_else(|e| panic!("{root}: {e}")),
        id,
        4,
    )
}

fn progression(key: &str, chords: &[&str]) -> Progression {
    Progression {
        chords: chords.iter().map(|text| chord(text)).collect(),
        ..Progression::new("test", "Test", key.parse().unwrap())
    }
}

fn numeral(key: Key, chord: &ProgressionChord) -> String {
    Numeral {
        place: chord.place(key),
        chord_id: chord.chord_id.clone(),
    }
    .format(key.mode(), catalog(), Glyphs::Ascii)
    .unwrap()
}

fn pattern_ids(patterns: &[PatternKind]) -> String {
    if patterns.is_empty() {
        String::new()
    } else {
        let ids: Vec<&str> = patterns.iter().map(|kind| kind.id()).collect();
        format!(" ({})", ids.join(", "))
    }
}

/// Each substitute as `kind: numerals (patterns)`, `tritone: subV7`.
fn subs(p: &Progression, index: usize) -> Vec<String> {
    substitutes(p, index, catalog())
        .iter()
        .map(|sub| {
            let numerals: Vec<String> = sub
                .chords
                .iter()
                .map(|c| numeral(p.key, &c.chord))
                .collect();
            format!(
                "{}: {}{}",
                sub.kind.id(),
                numerals.join(" "),
                pattern_ids(&sub.patterns)
            )
        })
        .collect()
}

/// Each next chord as `numeral (patterns)`.
fn nexts(p: &Progression, index: usize) -> Vec<String> {
    next_chords(p, index, catalog())
        .iter()
        .map(|next| {
            format!(
                "{}{}",
                numeral(p.key, &next.chord.chord),
                pattern_ids(&next.patterns)
            )
        })
        .collect()
}

/// The chord-scales' ids.
fn scale_ids(p: &Progression, index: usize, limit: usize) -> Vec<&'static str> {
    chord_scales(
        p,
        index,
        catalog(),
        scale_catalog(),
        Accidentals::Sharps,
        limit,
    )
    .iter()
    .map(|found| found.scale.id())
    .collect()
}

#[test]
fn builtin_progression_rules_are_valid() {
    let (rules, errors) = builtin_parse();
    let messages: Vec<String> = errors.iter().map(ToString::to_string).collect();
    assert!(messages.is_empty(), "{messages:#?}");
    assert!(!rules.substitutes.is_empty());
    assert!(!rules.next.is_empty());
    assert!(!rules.scales.is_empty());
    // Every kind of substitute has a rule.
    for kind in SubstituteKind::ALL {
        assert!(
            rules.substitutes.iter().any(|rule| rule.kind == kind),
            "no rule for {kind:?}"
        );
    }
}

#[test]
fn every_rule_applies_to_some_chord() {
    // Every rule gives a suggestion for one of these chords, in C major or A minor.
    let chords = [
        "1 major", "1 maj7", "2 minor", "2 min7", "3 minor", "4 major", "4 maj7", "5 major",
        "5 dom7", "6 minor", "6 min7", "7 dim", "7 min7b5", "5/2 dom7", "5/6 dom7", "sub dom7",
        "b7 dom7", "b6 major", "5 minor", "4 minor", "1 minor", "7 major", "6 major", "3 major",
        "2 dim",
    ];
    let rules = super::rules::builtin_rules();
    let mut used_subs = vec![false; rules.substitutes.len()];
    let mut used_next = vec![false; rules.next.len()];
    let mut used_scales = vec![false; rules.scales.len()];
    for key in ["C major", "A minor"] {
        for text in chords {
            for after in [None, Some("1 major")] {
                let mut list = vec![text];
                list.extend(after);
                let p = progression(key, &list);
                let context = Context::new(&p, 0, catalog()).unwrap();
                for (used, rule) in used_subs.iter_mut().zip(&rules.substitutes) {
                    *used |= context.matches(&rule.when)
                        && rule
                            .chords
                            .iter()
                            .all(|chord| context.make(chord, 4).is_some());
                }
                for (used, rule) in used_next.iter_mut().zip(&rules.next) {
                    *used |= context.matches(&rule.when) && context.make(&rule.chord, 4).is_some();
                }
                for (used, rule) in used_scales.iter_mut().zip(&rules.scales) {
                    *used |= context.matches(&rule.when);
                }
            }
        }
    }
    let unused = |used: &[bool]| -> Vec<usize> {
        used.iter()
            .enumerate()
            .filter(|(_, used)| !**used)
            .map(|(index, _)| index + 1)
            .collect()
    };
    assert_eq!(unused(&used_subs), Vec::<usize>::new(), "substitute rules");
    assert_eq!(unused(&used_next), Vec::<usize>::new(), "next rules");
    assert_eq!(
        unused(&used_scales),
        Vec::<usize>::new(),
        "chord-scale rules"
    );
}

#[test]
fn same_function_substitutes_share_two_notes_and_the_function() {
    for key in ["C major", "A minor", "Eb major", "F# minor"] {
        for seventh in [false, true] {
            let key: Key = key.parse().unwrap();
            let stacking = if seventh {
                Stacking::Sevenths
            } else {
                Stacking::Triads
            };
            for chord in key_chords(key, stacking, catalog()) {
                let Some(id) = chord.chord_id.clone() else {
                    continue;
                };
                let p = Progression {
                    chords: vec![ProgressionChord::new(ChordRoot::Place(chord.place), id, 4)],
                    ..Progression::new("t", "T", key)
                };
                let original = analyze_chord(key, &p.chords[0], None, catalog());
                let notes = |c: &ProgressionChord| -> Vec<PitchClass> {
                    let root = c.root_name(key, Accidentals::Sharps).name.pitch_class();
                    catalog().get(&c.chord_id).unwrap().pitch_classes(root)
                };
                for sub in substitutes(&p, 0, catalog()) {
                    if sub.kind != SubstituteKind::SameFunction {
                        continue;
                    }
                    let other = &sub.chords[0];
                    let shared = notes(&other.chord)
                        .iter()
                        .filter(|pc| notes(&p.chords[0]).contains(pc))
                        .count();
                    assert!(shared >= 2, "{key} {:?}: {:?}", chord.place, other.chord);
                    assert_eq!(other.analysis.function, original.function);
                    assert_eq!(other.analysis.outside, None);
                }
            }
        }
    }
}

#[test]
fn rules_files_are_checked() {
    let parse = |toml: &str| {
        let (_, errors) = parse_rules(toml, catalog(), scale_catalog(), TagRules::builtin());
        errors.iter().map(ToString::to_string).collect::<Vec<_>>()
    };
    assert_eq!(parse(""), Vec::<String>::new());
    assert_eq!(parse("x = 1"), ["unknown key \"x\""]);
    assert!(parse("[[substitute]\n")[0].starts_with("not valid TOML"));
    let errors = parse(
        r#"
        [[substitute]]
        kind = "nope"
        reason = " "
        tag = "grumpy"
        when = { quality = ["weird"], target-third = "minor" }
        chords = [{ interval = "b5", degree = "2" }, { target = "2", chord = "zzz" }]

        [[next]]
        reason = "r"
        chord = { degree = "9", chord = "same", seventh = "min7" }

        [[chord-scale]]
        when = { place = ["nowhere"] }
        scales = ["no-scale"]
        "#,
    );
    assert_eq!(
        errors,
        [
            "substitute 1: kind \"nope\" is not a substitute kind",
            "substitute 1: reason is blank",
            "substitute 1: tag \"grumpy\" is not a mood tag of the tag rules",
            "substitute 1: quality: \"weird\" is not one",
            "substitute 1: target-third needs a target condition",
            "substitute 1: a chord needs one of degree, interval or target",
            "substitute 1: a root from the target needs a target condition",
            "substitute 1: chord \"zzz\" is not a built-in chord",
            "next 1: degree: \"9\" is not a degree such as 4 or b6",
            "next 1: seventh goes with a chord id, not \"same\"",
            "chord-scale 1: place: \"nowhere\" is not one",
            "chord-scale 1: scale \"no-scale\" is not a built-in scale",
        ]
    );
    assert_eq!(
        parse("[[next]]\nreason = \"r\"\nchord = { degree = \"1\" }\nextra = 1"),
        ["next 1: unknown field `extra`, expected one of `reason`, `tag`, `when`, `chord`"]
    );
}

#[test]
fn a_dominant_gets_tritone_two_five_backdoor_and_altered_substitutes() {
    let p = progression("C major", &["2 min7", "5 dom7", "1 maj7"]);
    assert_eq!(
        subs(&p, 1),
        [
            "tritone: subV7",
            "same-function: viiø7 (authentic)",
            "two-five: ii7 V7 (two-five-one, authentic)",
            "backdoor: iv7 (minor-plagal)",
            "backdoor: bVII7 (backdoor)",
            "altered: V7alt (two-five-one, authentic)",
        ]
    );
}

#[test]
fn next_chords_name_the_patterns_they_make() {
    let p = progression("C major", &["2 min7", "5 dom7"]);
    assert_eq!(
        nexts(&p, 1),
        ["Imaj7 (two-five-one, authentic)", "vi7 (deceptive)"]
    );
}

#[test]
fn a_secondary_dominant_keeps_its_target() {
    let p = progression("C major", &["5/2 dom7", "2 minor"]);
    assert_eq!(
        subs(&p, 0),
        [
            "tritone: subV7/ii",
            "two-five: iiø7/ii V7/ii (two-five-one, secondary-resolution)",
            "altered: V7b9/ii (secondary-resolution)",
            "altered: V7alt/ii (secondary-resolution)",
        ]
    );
    assert_eq!(nexts(&p, 0), ["ii7 (secondary-resolution)"]);
}

#[test]
fn a_typed_chord_is_suggested_for_as_the_analysis_reads_it() {
    // D7 in C major is V7/V to the analysis, whether typed as D or as II7.
    for root in ["D", "2"] {
        let p = progression("C major", &[&format!("{root} dom7"), "5 major"]);
        assert_eq!(
            subs(&p, 0),
            [
                "tritone: subV7/V (half)",
                "two-five: vi7 V7/V (two-five-one, secondary-resolution, half)",
                "altered: V7alt/V (secondary-resolution, half)",
            ]
        );
        assert_eq!(nexts(&p, 0), ["V7 (secondary-resolution, half)"]);
    }
}

#[test]
fn a_dominant_without_its_target_is_still_substituted_towards_it() {
    // G7 last, or before vi: the tritone substitute is read as subV7 all the same.
    for chords in [&["5 dom7"][..], &["5 dom7", "6 minor"]] {
        let p = progression("C major", chords);
        let first = &substitutes(&p, 0, catalog())[0];
        assert_eq!(first.kind, SubstituteKind::Tritone);
        assert_eq!(
            first.chords[0].chord.root,
            ChordRoot::Place(ChordPlace::TritoneSubstitute {
                target: crate::notes::Degree::TONIC
            })
        );
    }
}

#[test]
fn a_tritone_substitute_turns_back_into_v() {
    let p = progression("C major", &["sub dom7", "1 major"]);
    assert_eq!(
        subs(&p, 0),
        [
            "tritone: V7 (authentic)",
            "two-five: ii7 subV7",
            "backdoor: iv7 (minor-plagal)",
            "backdoor: bVII7 (backdoor)",
            "altered: subV7alt",
        ]
    );
}

#[test]
fn minor_keys_get_minor_ii_and_flat_nine() {
    let p = progression("A minor", &["5 dom7", "1 minor"]);
    assert_eq!(
        subs(&p, 0),
        [
            "tritone: subV7",
            "two-five: iiø7 V7 (two-five-one, authentic)",
            "backdoor: iv7 (plagal)",
            "backdoor: VII7 (backdoor)",
            "altered: V7b9 (authentic)",
            "altered: V7alt (authentic)",
        ]
    );
    assert_eq!(nexts(&p, 0), ["i7 (authentic)", "VImaj7 (deceptive)"]);
}

#[test]
fn tonic_and_subdominant_chords_get_relatives_and_moves() {
    let p = progression("C major", &["1 major", "4 major"]);
    assert_eq!(subs(&p, 0), ["relative: vi", "same-function: iii"]);
    assert_eq!(nexts(&p, 0), ["IV", "V (half)", "vi", "ii"]);
    let p = progression("C major", &["4 maj7"]);
    assert_eq!(subs(&p, 0), ["relative: ii7"]);
    assert_eq!(nexts(&p, 0), ["V7 (half)", "Imaj7 (plagal)", "iv7"]);
    let p = progression("C major", &["b6 major"]);
    assert_eq!(subs(&p, 0), ["relative: iv"]);
    assert_eq!(nexts(&p, 0), ["bVII", "V (half)"]);
    let p = progression("A minor", &["1 minor"]);
    assert_eq!(subs(&p, 0), ["relative: III", "same-function: VI"]);
}

#[test]
fn suggestions_carry_reasons_tags_and_beats() {
    let mut p = progression("C major", &["5 dom7", "1 major"]);
    p.chords[0].beats = 3;
    let found = substitutes(&p, 0, catalog());
    let tritone = &found[0];
    assert!(tritone.reason.starts_with("Tritone substitute"));
    assert_eq!(tritone.tag.as_deref(), Some("jazzy"));
    assert_eq!(tritone.chords[0].chord.beats, 3);
    let split = found
        .iter()
        .find(|sub| sub.kind == SubstituteKind::TwoFive)
        .unwrap();
    let beats: Vec<u16> = split.chords.iter().map(|c| c.chord.beats).collect();
    assert_eq!(beats, [1, 2]);
    assert_eq!(
        split.chords[1].analysis.function,
        Some(crate::progressions::HarmonicFunction::Dominant)
    );
    // A one-beat chord can't be split.
    p.chords[0].beats = 1;
    assert!(
        substitutes(&p, 0, catalog())
            .iter()
            .all(|sub| sub.kind != SubstituteKind::TwoFive)
    );
    let next = &next_chords(&p, 1, catalog())[0];
    assert_eq!(next.chord.chord.beats, 4);
    assert!(!next.reason.is_empty());
}

#[test]
fn no_chord_no_suggestions() {
    let p = progression("C major", &["1 major"]);
    assert!(substitutes(&p, 1, catalog()).is_empty());
    assert!(next_chords(&p, 1, catalog()).is_empty());
    assert!(scale_ids(&p, 1, 6).is_empty());
    // A chord the catalog doesn't have counts as its root alone: no quality, so only the rules
    // by degree.
    let p = progression("C major", &["1 nope"]);
    assert_eq!(subs(&p, 0), ["same-function: iii", "same-function: vi"]);
    assert_eq!(nexts(&p, 0), ["IV", "V (half)", "vi", "ii"]);
}

#[test]
fn chord_scales_fit_the_key() {
    let first = |key: &str, chords: &[&str]| scale_ids(&progression(key, chords), 0, 1)[0];
    assert_eq!(first("C major", &["5 dom7", "1 major"]), "mixolydian");
    assert_eq!(
        first("C major", &["5/6 dom7", "6 minor"]),
        "phrygian-dominant"
    );
    assert_eq!(first("C major", &["E dom7"]), "phrygian-dominant");
    assert_eq!(first("C major", &["5/2 dom7"]), "mixolydian-flat-6");
    assert_eq!(first("C major", &["D dom7", "5 major"]), "mixolydian");
    assert_eq!(first("C major", &["4 maj7"]), "lydian");
    assert_eq!(first("C major", &["2 min7"]), "dorian");
    assert_eq!(first("C major", &["7 min7b5"]), "locrian");
    assert_eq!(first("C major", &["1 maj7"]), "major");
    // Borrowed chords fit the mode they come from.
    assert_eq!(first("C major", &["4 minor"]), "dorian");
    assert_eq!(first("C major", &["b6 major"]), "lydian");
    assert_eq!(
        first("A minor", &["5 dom7", "1 minor"]),
        "phrygian-dominant"
    );
    // The rules put Lydian dominant first for a tritone substitute.
    assert_eq!(
        first("C major", &["sub dom7", "1 major"]),
        "lydian-dominant"
    );
    assert_eq!(
        scale_ids(&progression("C major", &["5 dom7"]), 0, 3),
        ["mixolydian", "dominant-pentatonic", "bebop-dominant"]
    );
}

#[test]
fn chord_scales_are_spelled_from_the_root() {
    let p = progression("C major", &["5/6 dom7", "6 minor"]);
    let found = chord_scales(&p, 0, catalog(), scale_catalog(), Accidentals::Flats, 1);
    let names = |notes: &[NoteName]| -> Vec<String> {
        notes.iter().map(|n| n.format(Glyphs::Ascii)).collect()
    };
    assert_eq!(found[0].root.format(Glyphs::Ascii), "E");
    assert_eq!(names(&found[0].notes), ["E", "F", "G#", "A", "B", "C", "D"]);
    assert_eq!(names(&found[0].outside), ["G#"]);
    let p = progression("Eb major", &["sub dom7", "1 major"]);
    let found = chord_scales(&p, 0, catalog(), scale_catalog(), Accidentals::Sharps, 1);
    assert_eq!(
        names(&found[0].notes),
        ["Fb", "Gb", "Ab", "Bb", "Cb", "Db", "Ebb"]
    );
}

proptest! {
    /// Suggestions are relative to the key: transposing the progression gives the same places,
    /// chords, kinds and patterns.
    #[test]
    fn suggestions_are_the_same_in_every_key(semitones in 1i32..12, minor in any::<bool>(), index in 0usize..10) {
        let key = if minor { "A minor" } else { "C major" };
        let p = progression(key, &[
            "1 maj7", "D dom7", "5 dom7", "E dom7", "A min7", "4 major", "b7 dom7", "Db dom7",
            "1 major", "b6 major",
        ]);
        let moved = p.transposed(semitones);
        prop_assert_eq!(substitutes(&p, index, catalog()), substitutes(&moved, index, catalog()));
        prop_assert_eq!(next_chords(&p, index, catalog()), next_chords(&moved, index, catalog()));
        let ids = |p: &Progression| -> Vec<(String, Vec<u8>)> {
            chord_scales(p, index, catalog(), scale_catalog(), Accidentals::Sharps, 6)
                .iter()
                .map(|found| {
                    let tonic = p.key.tonic().pitch_class();
                    let outside = found.outside.iter().map(|n| tonic.interval_to(n.pitch_class()).semitones()).collect();
                    (found.scale.id().to_owned(), outside)
                })
                .collect()
        };
        prop_assert_eq!(ids(&p), ids(&moved));
    }
}
