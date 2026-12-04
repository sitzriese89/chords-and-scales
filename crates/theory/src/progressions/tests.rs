use proptest::prelude::*;

use super::*;
use crate::notes::{Accidental, Letter, Mode, PitchClass};

fn catalog() -> &'static ChordCatalog {
    ChordCatalog::builtin()
}

fn key(text: &str) -> Key {
    text.parse().unwrap()
}

fn root(text: &str) -> ChordRoot {
    text.parse().unwrap_or_else(|e| panic!("{text}: {e}"))
}

fn degree(text: &str) -> Degree {
    text.parse().unwrap()
}

fn note(text: &str) -> NoteName {
    text.parse().unwrap()
}

fn chord(root_text: &str, chord_id: &str, beats: u16) -> ProgressionChord {
    ProgressionChord::new(root(root_text), chord_id, beats)
}

fn with_bass(mut chord: ProgressionChord, bass: &str) -> ProgressionChord {
    chord.bass = Some(bass.parse().unwrap());
    chord
}

fn with_shape(mut chord: ProgressionChord, shape: &str) -> ProgressionChord {
    chord.shape = Some(parse_shape(shape).unwrap());
    chord
}

fn progression(key_text: &str, chords: Vec<ProgressionChord>) -> Progression {
    Progression {
        chords,
        ..Progression::new("test", "Test", key(key_text))
    }
}

/// The chords as numerals in the progression's key, Unicode.
fn numerals(progression: &Progression) -> Vec<String> {
    progression
        .chords
        .iter()
        .map(|chord| {
            chord
                .numeral(progression.key)
                .format(progression.key.mode(), catalog(), Glyphs::Unicode)
                .unwrap()
        })
        .collect()
}

/// The chords as symbols in the progression's key.
fn symbols(progression: &Progression) -> Vec<String> {
    progression
        .chords
        .iter()
        .map(|chord| {
            chord
                .symbol(
                    progression.key,
                    catalog(),
                    Accidentals::Sharps,
                    SymbolStyle::Standard,
                )
                .unwrap()
        })
        .collect()
}

#[test]
fn roots_read_and_write_places_and_notes() {
    let cases = [
        ("2", ChordRoot::Place(ChordPlace::Degree(degree("2")))),
        ("b6", ChordRoot::Place(ChordPlace::Degree(degree("b6")))),
        (
            "5/2",
            ChordRoot::Place(ChordPlace::Secondary {
                degree: degree("5"),
                target: degree("2"),
            }),
        ),
        (
            "sub",
            ChordRoot::Place(ChordPlace::TritoneSubstitute {
                target: Degree::TONIC,
            }),
        ),
        (
            "sub/2",
            ChordRoot::Place(ChordPlace::TritoneSubstitute {
                target: degree("2"),
            }),
        ),
        ("Eb", ChordRoot::Note(note("Eb"))),
        ("Bb", ChordRoot::Note(note("Bb"))),
    ];
    for (text, expected) in cases {
        assert_eq!(root(text), expected, "{text}");
        assert_eq!(expected.to_string(), text);
    }
    assert_eq!(root(" ♭6 "), root("b6"));
    assert_eq!(root("bb"), ChordRoot::Note(note("Bb")));
    assert_eq!(root("sub / 2"), root("sub/2"));
    assert_eq!(root("b6").format(Glyphs::Unicode), "♭6");
    for bad in ["", "8", "H", "5/", "/2", "sub/x", "subway", "b9"] {
        assert_eq!(
            bad.parse::<ChordRoot>(),
            Err(ValueError::Root(bad.to_owned())),
            "{bad}"
        );
    }
}

#[test]
fn basses_times_and_shapes_read_and_write() {
    assert_eq!("3".parse::<ChordBass>(), Ok(ChordBass::Degree(degree("3"))));
    assert_eq!("E".parse::<ChordBass>(), Ok(ChordBass::Note(note("E"))));
    assert_eq!(ChordBass::Degree(degree("b7")).to_string(), "b7");
    assert!("9".parse::<ChordBass>().is_err());

    for text in ["4/4", "3/4", "6/8", "12/8", "5/4"] {
        assert_eq!(text.parse::<TimeSignature>().unwrap().to_string(), text);
    }
    assert_eq!(
        " 7 / 8".parse::<TimeSignature>(),
        Ok(TimeSignature::new(7, 8).unwrap())
    );
    for bad in ["4", "0/4", "4/3", "33/4", "x/4", "4/4/4"] {
        assert!(bad.parse::<TimeSignature>().is_err(), "{bad}");
    }

    assert_eq!(
        parse_shape("x, 3,2,0,1,0"),
        Ok(vec![None, Some(3), Some(2), Some(0), Some(1), Some(0)])
    );
    assert_eq!(
        format_shape(&parse_shape("x,3,2,0,1,0").unwrap()),
        "x,3,2,0,1,0"
    );
    for bad in [
        "",
        "x,3,2",
        "0,0,0,0,0,0,0,0,0,0",
        "x,3,2,0,1,37",
        "x,3,2,-1,1,0",
        "a,b,c,d",
    ] {
        assert!(parse_shape(bad).is_err(), "{bad}");
    }
}

#[test]
fn bars_follow_from_the_beats() {
    let mut p = progression(
        "C major",
        vec![
            chord("1", "major", 4),
            chord("6", "minor", 2),
            chord("2", "min7", 2),
            chord("5", "dom7", 8),
            chord("1", "major", 3),
        ],
    );
    assert_eq!(p.total_beats(), 19);
    assert_eq!(p.starts(), [0, 4, 6, 8, 16]);
    assert_eq!(p.bar_count(), 5);
    p.time = "3/4".parse().unwrap();
    assert_eq!(p.bar_count(), 7);
    assert_eq!(Progression::new("x", "X", key("C major")).bar_count(), 0);
}

#[test]
fn chords_are_named_by_key() {
    let p = progression(
        "Eb major",
        vec![
            chord("1", "maj7", 4),
            chord("5/2", "dom7", 4),
            chord("2", "min7", 4),
            chord("sub", "dom7", 4),
            chord("b6", "major", 4),
            with_bass(chord("1", "major", 4), "3"),
            with_bass(chord("Ab", "major", 4), "C"),
        ],
    );
    assert_eq!(
        symbols(&p),
        ["E♭maj7", "C7", "Fm7", "F♭7", "C♭", "E♭/G", "A♭/C"]
    );
    assert_eq!(
        numerals(&p),
        ["Imaj7", "V7/ii", "ii7", "subV7", "♭VI", "I", "IV"]
    );
    let nashville: Vec<String> = p
        .chords
        .iter()
        .map(|chord| {
            chord
                .nashville(p.key)
                .format(catalog(), Glyphs::Unicode)
                .unwrap()
        })
        .collect();
    assert_eq!(nashville, ["1maj7", "6⁷", "2m⁷", "♭2⁷", "♭6", "1/3", "4/6"]);
}

#[test]
fn a_note_root_is_placed_by_its_letter() {
    let c = key("C major");
    let place = |name: &str| chord(name, "major", 4).place(c);
    assert_eq!(place("Ab"), ChordPlace::Degree(degree("b6")));
    assert_eq!(place("G#"), ChordPlace::Degree(degree("#5")));
    assert_eq!(place("F"), ChordPlace::Degree(degree("4")));
    assert_eq!(
        chord("Bb", "major", 4).place(key("A minor")),
        ChordPlace::Degree(degree("b2"))
    );
    // C𝄫 in C♯ major would be a triple flat 1: the nearest degree, 6.
    assert_eq!(
        chord("Cbb", "major", 4).place(key("C# major")),
        ChordPlace::Degree(degree("6"))
    );
}

#[test]
fn transposing_keeps_places_and_moves_notes() {
    let p = progression(
        "D major",
        vec![
            with_shape(chord("1", "major", 4), "x,x,0,2,3,2"),
            chord("F#", "minor", 4),
            with_bass(chord("5/2", "dom7", 4), "C#"),
            with_bass(chord("4", "major", 4), "1"),
        ],
    );
    let up = p.transposed(1);
    assert_eq!(up.key, key("Eb major"));
    assert_eq!(up.chords[0].root, p.chords[0].root);
    assert_eq!(up.chords[0].shape, None);
    assert_eq!(up.chords[1].root, root("G"));
    assert_eq!(up.chords[2].bass, Some(ChordBass::Note(note("D"))));
    assert_eq!(up.chords[3].bass, p.chords[3].bass);
    assert_eq!(symbols(&up), ["E♭", "Gm", "C7/D", "A♭/E♭"]);
    assert_eq!(
        up.transposed(-1),
        Progression {
            chords: p
                .chords
                .iter()
                .map(|c| ProgressionChord {
                    shape: None,
                    ..c.clone()
                })
                .collect(),
            ..p.clone()
        }
    );
    assert_eq!(p.transposed(12), p);
    assert_eq!(p.transposed(-24), p);
}

#[test]
fn transposing_picks_the_key_with_fewer_accidentals() {
    let tonic = |from: &str, semitones: i32| {
        progression(from, vec![])
            .transposed(semitones)
            .key
            .format(Glyphs::Unicode)
    };
    assert_eq!(tonic("C major", 1), "D♭ major");
    assert_eq!(tonic("C major", -1), "B major");
    assert_eq!(tonic("C major", 6), "G♭ major");
    assert_eq!(tonic("D major", 4), "F♯ major");
    assert_eq!(tonic("F major", 1), "G♭ major");
    assert_eq!(tonic("A minor", 1), "B♭ minor");
    assert_eq!(tonic("A minor", 3), "C minor");
    assert_eq!(tonic("E minor", 4), "G♯ minor");
    assert_eq!(tonic("D Dorian", 2), "E Dorian");
    assert_eq!(tonic("A harmonic minor", 5), "D harmonic minor");
}

#[test]
fn transposing_to_a_tonic() {
    let p = progression("C major", vec![chord("E", "minor", 4)]);
    let moved = p.transposed_to(note("Db")).unwrap();
    assert_eq!(moved.key, key("Db major"));
    assert_eq!(moved.chords[0].root, root("F"));
    let sharp = p.transposed_to(note("C#")).unwrap();
    assert_eq!(sharp.chords[0].root, root("E#"));
    assert_eq!(p.transposed_to(note("B##")), None);
}

#[test]
fn switching_to_the_parallel_key_keeps_degrees() {
    let p = progression(
        "C major",
        vec![
            with_shape(chord("1", "major", 4), "x,3,2,0,1,0"),
            chord("6", "minor", 4),
            chord("2", "min7", 4),
            chord("5", "dom7", 4),
            chord("b6", "major", 4),
            with_shape(chord("2", "dom7", 4), "x,x,0,2,1,2"),
            chord("5/6", "dom7", 4),
            with_bass(chord("1", "major", 4), "3"),
            chord("5", "sus4", 4),
        ],
    );
    let minor = p.with_parallel(Mode::Minor, catalog()).unwrap();
    assert_eq!(minor.key, key("C minor"));
    assert_eq!(
        numerals(&minor),
        ["i", "VI", "iiø7", "v7", "VI", "II7", "V7/VI", "i", "Vsus4"]
    );
    assert_eq!(
        symbols(&minor),
        [
            "Cm", "A♭", "Dm7♭5", "Gm7", "A♭", "D7", "E♭7", "Cm/E♭", "Gsus4"
        ]
    );
    assert_eq!(minor.chords[0].shape, None);
    assert_eq!(minor.chords[5].shape, p.chords[5].shape);

    // Back to major: the key's own chords come back; the borrowed ♭VI is now the diatonic 6.
    let back = minor.with_parallel(Mode::Major, catalog()).unwrap();
    assert_eq!(
        numerals(&back),
        ["I", "vi", "ii7", "V7", "vi", "II7", "V7/vi", "I", "Vsus4"]
    );

    let harmonic = p.with_parallel(Mode::HarmonicMinor, catalog()).unwrap();
    assert_eq!(numerals(&harmonic)[3], "V7");
    assert_eq!(
        progression("Dbb major", vec![]).with_parallel(Mode::Minor, catalog()),
        None
    );
}

#[test]
fn reads_and_writes_progressions_toml() {
    let p = Progression {
        time: "6/8".parse().unwrap(),
        ..progression(
            "Eb major",
            vec![
                with_shape(chord("1", "maj7", 6), "x,6,5,7,8,x"),
                with_bass(chord("5/2", "dom7flat9", 3), "#5"),
                chord("sub/2", "dom7", 3),
                with_bass(chord("Gb", "major", 6), "Bb"),
            ],
        )
    };
    let text = write_progressions(std::slice::from_ref(&p)).unwrap();
    assert!(text.starts_with("# Your progressions"), "{text}");
    assert!(text.contains("version = 1"), "{text}");
    assert!(text.contains("[[progression]]"), "{text}");
    assert!(text.contains("[[progression.chord]]"), "{text}");
    assert!(text.contains("key = \"Eb major\""), "{text}");
    assert!(text.contains("root = \"5/2\""), "{text}");
    assert!(text.contains("shape = \"x,6,5,7,8,x\""), "{text}");
    let parsed = parse_progressions(&text).unwrap();
    assert_eq!(parsed.warnings, []);
    assert_eq!(parsed.progressions, [p]);

    let empty = write_progressions(&[]).unwrap();
    assert_eq!(
        parse_progressions(&empty),
        Ok(ParsedProgressions::default())
    );
}

#[test]
fn writing_refuses_what_would_not_read_back() {
    let good = progression("C major", vec![chord("1", "major", 4)]);
    let refused = |change: fn(&mut Progression)| {
        let mut p = good.clone();
        change(&mut p);
        write_progressions(&[p]).unwrap_err()
    };
    assert_eq!(
        refused(|p| p.id = "Bad Id".to_owned()),
        ProgressionWriteError::Id("Bad Id".to_owned())
    );
    assert_eq!(
        refused(|p| p.name = "  ".to_owned()),
        ProgressionWriteError::BlankName("test".to_owned())
    );
    assert_eq!(
        refused(|p| p.chords[0].beats = 0),
        ProgressionWriteError::Beats {
            id: "test".to_owned(),
            chord: 0
        }
    );
    assert_eq!(
        refused(|p| p.chords[0].shape = Some(vec![Some(1); 3])),
        ProgressionWriteError::Shape {
            id: "test".to_owned(),
            chord: 0
        }
    );
    assert_eq!(
        refused(|p| p.chords[0].chord_id = "Major".to_owned()),
        ProgressionWriteError::ChordId {
            id: "test".to_owned(),
            chord: 0
        }
    );
    assert_eq!(
        write_progressions(&[good.clone(), good]).unwrap_err(),
        ProgressionWriteError::DuplicateId("test".to_owned())
    );
}

#[test]
fn a_hand_written_file_reads_with_defaults() {
    let parsed = parse_progressions(
        r#"
version = 1

[[progression]]
id = "axis"
name = "Axis"

[[progression.chord]]
root = "1"
chord = "major"

[[progression.chord]]
root = "5"
chord = "major"
beats = 2
"#,
    )
    .unwrap();
    assert_eq!(parsed.warnings, []);
    let p = &parsed.progressions[0];
    assert_eq!(p.key, key("C major"));
    assert_eq!(p.time, TimeSignature::COMMON);
    assert_eq!(p.chords[0].beats, 4);
    assert_eq!(p.chords[1].beats, 2);
}

#[test]
fn bad_values_fall_back_and_bad_items_are_dropped() {
    let parsed = parse_progressions(
        r#"
version = 1
extra = true

[[progression]]
id = "first"
name = 3
key = "H major"
time = "4/3"
colour = "red"

[[progression.chord]]
root = "9"
chord = "major"

[[progression.chord]]
root = "1"
chord = "Major 7"

[[progression.chord]]
root = "1"
chord = "maj7"
beats = 0
bass = "H"
shape = "x,3"
mood = "happy"

[[progression]]
name = "No id"

[[progression]]
id = "first"

[[progression]]
id = "Not Kebab"
"#,
    )
    .unwrap();
    assert_eq!(parsed.progressions.len(), 1);
    let p = &parsed.progressions[0];
    assert_eq!(p.name, "first");
    assert_eq!(p.key, key("C major"));
    assert_eq!(p.time, TimeSignature::COMMON);
    assert_eq!(p.chords, [chord("1", "maj7", 4)]);
    let messages: Vec<String> = parsed.warnings.iter().map(ToString::to_string).collect();
    let expected_starts = [
        "unknown key \"extra\"",
        "progression 1 (\"first\"): name must be text",
        "progression 1 (\"first\"): \"H major\" is not a key",
        "progression 1 (\"first\"): \"4/3\" is not a time signature",
        "progression 1 (\"first\"), chord 1: \"9\" is not a chord root",
        "progression 1 (\"first\"), chord 2: chord must be a chord id",
        "progression 1 (\"first\"), chord 3: beats must be a whole number",
        "progression 1 (\"first\"), chord 3: \"H\" is not a bass",
        "progression 1 (\"first\"), chord 3: \"x,3\" is not a shape",
        "progression 1 (\"first\"), chord 3: unknown key \"mood\"",
        "progression 1 (\"first\"): unknown key \"colour\"",
        "progression 2: no id",
        "progression 3 (\"first\"): duplicate id, already used by progression 1",
        "progression 4 (\"Not Kebab\"): id must be lowercase kebab-case",
    ];
    assert_eq!(messages.len(), expected_starts.len(), "{messages:#?}");
    for (message, start) in messages.iter().zip(expected_starts) {
        assert!(
            message.starts_with(start),
            "{message:?} should start with {start:?}"
        );
    }
    assert_eq!(parsed.warnings[4].chord, Some(0));
    assert_eq!(parsed.warnings[4].progression, Some(0));
    assert_eq!(parsed.warnings[0].progression, None);
}

#[test]
fn unusable_files_are_errors() {
    assert!(matches!(
        parse_progressions("version = "),
        Err(ProgressionFileError::NotToml(_))
    ));
    assert_eq!(
        parse_progressions("[[progression]]\nid = \"x\"\n"),
        Err(ProgressionFileError::NoVersion)
    );
    assert_eq!(
        parse_progressions("version = \"1\"\n"),
        Err(ProgressionFileError::NoVersion)
    );
    assert_eq!(
        parse_progressions("version = 2\n"),
        Err(ProgressionFileError::UnsupportedVersion(2))
    );
    assert!(
        ProgressionFileError::UnsupportedVersion(2)
            .to_string()
            .contains("version 2")
    );
}

#[test]
fn new_ids_are_free() {
    let existing = [Progression::new("my-blues", "My blues", key("C major"))];
    assert_eq!(new_progression_id("My Blues", &existing), "my-blues-2");
    assert_eq!(new_progression_id("Axis", &existing), "axis");
}

fn any_key() -> impl Strategy<Value = Key> {
    (proptest::sample::select(Mode::ALL.to_vec()), 0..15usize)
        .prop_map(|(mode, index)| Key::list(mode)[index])
}

fn any_degree() -> impl Strategy<Value = Degree> {
    (1..=7u8, -1..=1i8).prop_map(|(number, alteration)| {
        Degree::new(number, Accidental::from_semitones(alteration).unwrap()).unwrap()
    })
}

fn any_note() -> impl Strategy<Value = NoteName> {
    (proptest::sample::select(Letter::ALL.to_vec()), -2..=2i8).prop_map(|(letter, alteration)| {
        NoteName::new(letter, Accidental::from_semitones(alteration).unwrap())
    })
}

fn any_root() -> impl Strategy<Value = ChordRoot> {
    prop_oneof![
        any_degree().prop_map(|degree| ChordRoot::Place(ChordPlace::Degree(degree))),
        (any_degree(), any_degree()).prop_map(|(degree, target)| {
            ChordRoot::Place(ChordPlace::Secondary { degree, target })
        }),
        any_degree().prop_map(|target| ChordRoot::Place(ChordPlace::TritoneSubstitute { target })),
        any_note().prop_map(ChordRoot::Note),
    ]
}

fn any_bass() -> impl Strategy<Value = Option<ChordBass>> {
    proptest::option::of(prop_oneof![
        any_degree().prop_map(ChordBass::Degree),
        any_note().prop_map(ChordBass::Note),
    ])
}

fn any_chord() -> impl Strategy<Value = ProgressionChord> {
    let ids: Vec<String> = catalog()
        .chords()
        .iter()
        .map(|chord| chord.id().to_owned())
        .collect();
    (
        any_root(),
        proptest::sample::select(ids),
        1..=MAX_CHORD_BEATS,
        any_bass(),
        proptest::option::of(proptest::collection::vec(
            proptest::option::of(0..=MAX_SHAPE_FRET),
            4..=9,
        )),
    )
        .prop_map(|(root, chord_id, beats, bass, shape)| ProgressionChord {
            root,
            chord_id,
            beats,
            bass,
            shape,
        })
}

fn any_progression() -> impl Strategy<Value = Progression> {
    (
        "[a-z][a-z0-9]{0,6}(-[a-z0-9]{1,4}){0,2}",
        "[A-Za-z0-9 ♭♯'\"#]{0,12}[A-Za-z]",
        any_key(),
        (
            1..=32u8,
            proptest::sample::select(vec![1u8, 2, 4, 8, 16, 32]),
        ),
        proptest::collection::vec(any_chord(), 0..6),
    )
        .prop_map(|(id, name, key, (beats, unit), chords)| Progression {
            id,
            name,
            key,
            time: TimeSignature::new(beats, unit).unwrap(),
            chords,
        })
}

/// A progression whose notes are spelled in its key, as the app makes them.
fn any_spelled_progression() -> impl Strategy<Value = Progression> {
    (any_progression(), proptest::collection::vec(0..12u8, 6)).prop_map(|(mut p, pitches)| {
        for (chord, pitch) in p.chords.iter_mut().zip(pitches) {
            let pitch_class = PitchClass::new(pitch).unwrap();
            if let ChordRoot::Note(_) = chord.root {
                chord.root = ChordRoot::Note(p.key.spell(pitch_class, Accidentals::Flats).name);
            }
            if let Some(ChordBass::Note(_)) = chord.bass {
                let bass = pitch_class.transpose(7);
                chord.bass = Some(ChordBass::Note(p.key.spell(bass, Accidentals::Flats).name));
            }
        }
        p
    })
}

proptest! {
    /// What is written reads back as it was, with no warnings.
    #[test]
    fn toml_reads_back(progressions in proptest::collection::vec(any_progression(), 0..4)) {
        let mut seen = std::collections::HashSet::new();
        let progressions: Vec<Progression> = progressions
            .into_iter()
            .filter(|p| seen.insert(p.id.clone()))
            .collect();
        let parsed = parse_progressions(&write_progressions(&progressions).unwrap()).unwrap();
        prop_assert_eq!(parsed.warnings, vec![]);
        prop_assert_eq!(parsed.progressions, progressions);
    }

    /// Up and back down gives the progression again (without its shapes): exactly for keys with
    /// at most five sharps or flats, which are the only names of their pitch; for the others
    /// the same tonic pitch and the same sounds.
    #[test]
    fn transposing_up_and_back(p in any_spelled_progression(), semitones in -11..=11i32) {
        let back = p.transposed(semitones).transposed(-semitones);
        prop_assert_eq!(back.key.mode(), p.key.mode());
        prop_assert_eq!(back.key.tonic().pitch_class(), p.key.tonic().pitch_class());
        prop_assert_eq!(back.chords.len(), p.chords.len());
        for (after, before) in back.chords.iter().zip(&p.chords) {
            let sound = |chord: &ProgressionChord, key: Key| {
                (
                    chord.root_name(key, Accidentals::Sharps).name.pitch_class(),
                    chord.bass_name(key, Accidentals::Sharps).map(|b| b.name.pitch_class()),
                )
            };
            prop_assert_eq!(sound(after, back.key), sound(before, p.key));
            prop_assert_eq!(&after.chord_id, &before.chord_id);
        }
        if p.key.signature().fifths().abs() <= 5 {
            let expected = if semitones == 0 {
                p.clone()
            } else {
                Progression {
                    chords: p
                        .chords
                        .iter()
                        .map(|chord| ProgressionChord { shape: None, ..chord.clone() })
                        .collect(),
                    ..p.clone()
                }
            };
            prop_assert_eq!(back, expected);
        }
    }

    /// Transposing keeps every chord's sound moved by the interval.
    #[test]
    fn transposing_moves_every_note(p in any_spelled_progression(), semitones in -11..=11i32) {
        let up = p.transposed(semitones);
        for (after, before) in up.chords.iter().zip(&p.chords) {
            let root = |chord: &ProgressionChord, key: Key| {
                chord.root_name(key, Accidentals::Sharps).name.pitch_class()
            };
            prop_assert_eq!(root(after, up.key), root(before, p.key).transpose(semitones));
        }
    }
}
