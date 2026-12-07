use proptest::prelude::*;

use super::*;
use crate::chords::SymbolStyle;
use crate::notes::Accidentals;
use crate::progressions::{parse_progressions, write_progressions};

fn chords() -> &'static ChordCatalog {
    ChordCatalog::builtin()
}

fn parse(toml: &str) -> (Vec<BuiltinProgression>, Vec<BuiltinProgressionError>) {
    parse_builtin(toml, chords(), TagRules::builtin())
}

fn builtin(id: &str) -> &'static Progression {
    &ProgressionCatalog::builtin()
        .builtin_progression(id)
        .unwrap_or_else(|| panic!("no built-in {id}"))
        .progression
}

fn numerals(progression: &Progression) -> Vec<String> {
    let key = progression.key;
    progression
        .chords
        .iter()
        .map(|chord| {
            chord
                .numeral(key)
                .format(key.mode(), chords(), Glyphs::Unicode)
                .unwrap()
        })
        .collect()
}

fn symbols(progression: &Progression) -> Vec<String> {
    progression
        .chords
        .iter()
        .map(|chord| {
            chord
                .symbol(
                    progression.key,
                    chords(),
                    Accidentals::Sharps,
                    SymbolStyle::Standard,
                )
                .unwrap()
        })
        .collect()
}

/// Error messages without the item prefix.
fn messages(errors: &[BuiltinProgressionError]) -> Vec<String> {
    errors.iter().map(|error| error.message.clone()).collect()
}

const ONE_GOOD: &str = r#"
[[progression]]
id = "good"
name = "Good"
group = "Pop"
key = "C major"
bars = 2
numerals = ["I", "V7"]
beats = [4, 4]
tags = ["happy"]
"#;

#[test]
fn builtin_progressions_are_valid() {
    let (progressions, errors) = parse(BUILTIN_TOML);
    let errors: Vec<String> = errors.iter().map(ToString::to_string).collect();
    assert_eq!(errors, Vec::<String>::new(), "built-in progression errors");
    assert_eq!(progressions.len(), builtin_progressions().len());
    for builtin in &progressions {
        let progression = &builtin.progression;
        assert!(!builtin.tags.is_empty(), "{} has no tags", progression.id);
        assert!(
            progression.total_beats() % u32::from(progression.time.beats()) == 0,
            "{} ends inside a bar",
            progression.id
        );
        // Every chord has a numeral, a Nashville number and a symbol in its key.
        let key = progression.key;
        for chord in &progression.chords {
            assert!(
                chord
                    .numeral(key)
                    .format(key.mode(), chords(), Glyphs::Unicode)
                    .is_some()
            );
            assert!(
                chord
                    .nashville(key)
                    .format(chords(), Glyphs::Unicode)
                    .is_some()
            );
        }
        symbols(progression);
    }
}

#[test]
fn builtins_are_the_issue_list_by_group() {
    let groups: Vec<(&str, Vec<&str>)> = ProgressionCatalog::builtin()
        .groups()
        .into_iter()
        .map(|group| {
            let ids = group
                .progressions
                .iter()
                .map(|builtin| builtin.progression.id.as_str())
                .collect();
            (group.name, ids)
        })
        .collect();
    assert_eq!(
        groups,
        [
            (
                "Pop",
                vec!["pop-1-5-6-4", "pop-6-4-1-5", "pop-fifties", "pop-1-4-6-5"]
            ),
            (
                "Jazz",
                vec![
                    "jazz-2-5-1",
                    "jazz-1-6-2-5",
                    "jazz-minor-2-5-1",
                    "jazz-rhythm-changes-a"
                ]
            ),
            (
                "Blues",
                vec![
                    "blues-12-bar",
                    "blues-quick-change",
                    "blues-minor",
                    "blues-jazz"
                ]
            ),
            (
                "Rock and modal",
                vec![
                    "rock-1-b7-4",
                    "rock-aeolian-vamp",
                    "rock-andalusian",
                    "rock-aeolian-cadence"
                ]
            ),
            (
                "Classical",
                vec![
                    "classical-canon",
                    "classical-6-2-5-1",
                    "classical-lament-bass"
                ]
            ),
        ]
    );
}

#[test]
fn builtins_read_as_their_numerals_in_their_key() {
    let pop = builtin("pop-1-5-6-4");
    assert_eq!(pop.key.to_string(), "C major");
    assert_eq!(numerals(pop), ["I", "V", "vi", "IV"]);
    assert_eq!(symbols(pop), ["C", "G", "Am", "F"]);
    assert_eq!(pop.bar_count(), 4);

    let minor = builtin("jazz-minor-2-5-1");
    assert_eq!(numerals(minor), ["iiø7", "V7♭9", "i6"]);
    assert_eq!(symbols(minor), ["Dm7♭5", "G7♭9", "Cm6"]);

    let andalusian = builtin("rock-andalusian");
    assert_eq!(andalusian.key.to_string(), "A minor");
    assert_eq!(symbols(andalusian), ["Am", "G", "F", "E"]);

    let aeolian = builtin("rock-aeolian-cadence");
    assert_eq!(numerals(aeolian), ["♭VI", "♭VII", "I"]);
    assert_eq!(symbols(aeolian), ["A♭", "B♭", "C"]);

    let lament = builtin("classical-lament-bass");
    assert_eq!(symbols(lament), ["Am", "Em/G", "Dm/F", "E"]);

    let rhythm = builtin("jazz-rhythm-changes-a");
    assert_eq!(rhythm.bar_count(), 8);
    assert_eq!(
        symbols(rhythm)[..4],
        ["B♭6".to_owned(), "G7".into(), "Cm7".into(), "F7".into()]
    );
    assert_eq!(numerals(rhythm)[9], "V7/IV");
    assert_eq!(symbols(rhythm)[12], "B♭/F");

    let jazz_blues = builtin("blues-jazz");
    assert_eq!(jazz_blues.bar_count(), 12);
    assert_eq!(numerals(jazz_blues)[6], "♯iv°7");
    assert_eq!(symbols(jazz_blues)[6], "Bdim7");

    for (id, bars) in [
        ("blues-12-bar", 12),
        ("blues-quick-change", 12),
        ("blues-minor", 12),
        ("classical-canon", 4),
    ] {
        assert_eq!(builtin(id).bar_count(), bars, "{id}");
    }
    assert_eq!(symbols(builtin("blues-minor"))[3], "F7");
    assert_eq!(
        symbols(builtin("classical-canon")),
        ["D", "A", "Bm", "F♯m", "G", "D", "G", "A"]
    );
}

#[test]
fn builtins_save_as_the_users_and_read_back() {
    let progressions: Vec<Progression> = builtin_progressions()
        .iter()
        .map(|builtin| builtin.progression.clone())
        .collect();
    let text = write_progressions(&progressions).unwrap();
    let parsed = parse_progressions(&text).unwrap();
    assert_eq!(parsed.warnings, []);
    assert_eq!(parsed.progressions, progressions);
}

#[test]
fn a_numeral_that_does_not_parse_is_an_error() {
    let toml = ONE_GOOD.replace("\"V7\"", "\"V7b99\"");
    let (progressions, errors) = parse(&toml);
    assert_eq!(progressions, []);
    assert_eq!(errors.len(), 1, "{errors:?}");
    assert_eq!(errors[0].item, Some(0));
    assert_eq!(errors[0].id.as_deref(), Some("good"));
    assert!(
        errors[0].message.starts_with("numeral 2 \"V7b99\": "),
        "{}",
        errors[0]
    );
    assert!(
        errors[0]
            .to_string()
            .starts_with("progression 1 (\"good\"): numeral 2")
    );
}

#[test]
fn a_numeral_not_written_as_the_app_writes_it_is_an_error() {
    let toml = ONE_GOOD.replace("\"V7\"", "\"Vdom7\"");
    let (_, errors) = parse(&toml);
    assert_eq!(
        messages(&errors),
        ["numeral 2 \"Vdom7\" is written \"V7\" by the app; write that"]
    );
}

#[test]
fn beats_must_fill_the_bars() {
    let (_, errors) = parse(&ONE_GOOD.replace("beats = [4, 4]", "beats = [4, 3]"));
    assert_eq!(
        messages(&errors),
        ["the beats add up to 7, but 2 bars of 4/4 are 8"]
    );
    let (_, errors) = parse(&ONE_GOOD.replace("bars = 2", "bars = 3"));
    assert_eq!(
        messages(&errors),
        ["the beats add up to 8, but 3 bars of 4/4 are 12"]
    );
    let waltz = ONE_GOOD.replace("bars = 2", "bars = 2\ntime = \"3/4\"");
    let (_, errors) = parse(&waltz.replace("beats = [4, 4]", "beats = [3, 3]"));
    assert_eq!(errors, []);
    let (_, errors) = parse(&ONE_GOOD.replace("beats = [4, 4]", "beats = [8]"));
    assert_eq!(
        messages(&errors),
        ["2 numerals but 1 beats: give each chord its length"]
    );
    let (_, errors) = parse(&ONE_GOOD.replace("beats = [4, 4]", "beats = [0, 8]"));
    assert_eq!(messages(&errors), ["chord 1 lasts 0 beats, not 1 to 256"]);
}

#[test]
fn ids_must_be_unique_and_kebab_case() {
    let twice = format!("{ONE_GOOD}{ONE_GOOD}");
    let (progressions, errors) = parse(&twice);
    assert_eq!(progressions.len(), 1);
    assert_eq!(errors.len(), 1);
    assert_eq!(errors[0].item, Some(1));
    assert_eq!(
        errors[0].message,
        "duplicate id, already used by progression 1"
    );
    let (_, errors) = parse(&ONE_GOOD.replace("id = \"good\"", "id = \"Good One\""));
    assert_eq!(messages(&errors), ["id must be lowercase kebab-case"]);
}

#[test]
fn tags_must_be_mood_tags() {
    let (_, errors) = parse(&ONE_GOOD.replace("[\"happy\"]", "[\"happy\", \"groovy\", \"happy\"]"));
    assert_eq!(
        messages(&errors),
        [
            "tag \"groovy\" is not a mood tag of the tag rules",
            "tag \"happy\" is given twice"
        ]
    );
}

#[test]
fn basses_are_degrees_by_chord_number() {
    let with_bass = ONE_GOOD.replace("tags =", "bass = { 2 = \"7\" }\ntags =");
    let (progressions, errors) = parse(&with_bass);
    assert_eq!(errors, []);
    let progression = &progressions[0].progression;
    assert_eq!(progression.chords[0].bass, None);
    assert_eq!(progression.chords[1].bass, Some("7".parse().unwrap()));
    assert_eq!(symbols(progression), ["C", "G7/B"]);

    let (_, errors) = parse(&ONE_GOOD.replace("tags =", "bass = { 3 = \"7\", 1 = \"E\" }\ntags ="));
    assert_eq!(
        messages(&errors),
        [
            "bass of chord 1: \"E\" is not a degree such as 3 or b7",
            "bass \"3\" is not a chord number from 1 to 2",
        ]
    );
}

#[test]
fn unknown_fields_and_bad_keys_are_errors_and_other_entries_load() {
    let toml = format!(
        "{ONE_GOOD}\n{}\n{}",
        ONE_GOOD
            .replace("id = \"good\"", "id = \"extra\"")
            .replace("tags =", "colour = \"red\"\ntags ="),
        ONE_GOOD
            .replace("id = \"good\"", "id = \"bad-key\"")
            .replace("C major", "H major"),
    );
    let (progressions, errors) = parse(&toml);
    assert_eq!(progressions.len(), 1);
    assert_eq!(errors.len(), 2, "{errors:?}");
    assert_eq!(errors[0].id.as_deref(), Some("extra"));
    assert!(errors[0].message.contains("colour"), "{}", errors[0]);
    assert_eq!(errors[1].id.as_deref(), Some("bad-key"));
    assert!(errors[1].message.starts_with("key: "), "{}", errors[1]);

    let (_, errors) = parse("version = 1\n");
    assert_eq!(messages(&errors), ["unknown key \"version\""]);
}

#[test]
fn the_users_file_loads_beside_the_builtins() {
    let user = r#"
version = 1

[[progression]]
id = "pop-1-5-6-4"
name = "My axis"
key = "E major"

[[progression.chord]]
root = "1"
chord = "major"

[[progression]]
name = "No id"

[[progression]]
id = "mine"
name = "Mine"
"#;
    let loaded = ProgressionCatalog::with_user_file(user);
    assert_eq!(loaded.error, None);
    let ids: Vec<&str> = loaded
        .catalog
        .user()
        .iter()
        .map(|progression| progression.id.as_str())
        .collect();
    // A user progression may share a built-in's id: the two lists are apart.
    assert_eq!(ids, ["pop-1-5-6-4", "mine"]);
    assert_eq!(loaded.warnings.len(), 1);
    assert_eq!(
        loaded.warnings[0].to_string(),
        "progression 2: no id; skipped"
    );
    assert_eq!(loaded.catalog.builtins(), builtin_progressions());
    assert_eq!(loaded.catalog.groups().len(), 5);
    assert_eq!(
        loaded
            .catalog
            .builtin_progression("pop-1-5-6-4")
            .unwrap()
            .progression
            .name,
        "I–V–vi–IV"
    );
}

#[test]
fn a_user_file_that_cannot_be_used_leaves_the_builtins() {
    let loaded = ProgressionCatalog::with_user_file("not = [toml");
    assert!(matches!(
        loaded.error,
        Some(ProgressionFileError::NotToml(_))
    ));
    assert_eq!(loaded.catalog.user(), []);
    assert_eq!(
        loaded.catalog.builtins().len(),
        builtin_progressions().len()
    );

    let blank = ProgressionCatalog::with_user_file("  \n");
    assert_eq!(blank.error, None);
    assert_eq!(blank.warnings, []);
    assert_eq!(blank.catalog, ProgressionCatalog::builtin());
}

proptest! {
    /// Transposing a built-in keeps its numerals and its bars: they are places, not names.
    #[test]
    fn transposed_builtins_keep_numerals_and_bars(
        index in 0..builtin_progressions().len(),
        semitones in -11i32..=11,
    ) {
        let progression = &builtin_progressions()[index].progression;
        let moved = progression.transposed(semitones);
        prop_assert_eq!(numerals(&moved), numerals(progression));
        prop_assert_eq!(moved.bar_count(), progression.bar_count());
        let shift = progression.key.tonic().pitch_class().interval_to(moved.key.tonic().pitch_class());
        prop_assert_eq!(i32::from(shift.semitones()), semitones.rem_euclid(12));
    }
}
