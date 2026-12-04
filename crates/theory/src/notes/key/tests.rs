use proptest::prelude::*;

use super::*;
use crate::notes::Glyphs;
use crate::scales::ScaleCatalog;

fn key(input: &str) -> Key {
    input.parse().unwrap()
}

fn name(input: &str) -> NoteName {
    input.parse().unwrap()
}

fn degree(input: &str) -> Degree {
    input.parse().unwrap()
}

fn pc(value: u8) -> PitchClass {
    PitchClass::new(value).unwrap()
}

fn names(notes: impl IntoIterator<Item = NoteName>) -> String {
    notes
        .into_iter()
        .map(|note| note.format(Glyphs::Unicode))
        .collect::<Vec<_>>()
        .join(" ")
}

fn spelled(notes: &[Spelled]) -> String {
    names(notes.iter().map(|note| note.name))
}

fn intervals(labels: &str) -> Vec<Interval> {
    labels
        .split(' ')
        .map(|label| label.parse().unwrap())
        .collect()
}

/// Every key that exists: any tonic spelling, any mode.
fn all_keys() -> Vec<Key> {
    let accidentals = [
        Accidental::DoubleFlat,
        Accidental::Flat,
        Accidental::Natural,
        Accidental::Sharp,
        Accidental::DoubleSharp,
    ];
    let mut keys = Vec::new();
    for letter in Letter::ALL {
        for accidental in accidentals {
            for mode in Mode::ALL {
                if let Some(key) = Key::new(NoteName::new(letter, accidental), mode) {
                    keys.push(key);
                }
            }
        }
    }
    keys
}

/// The 15 named keys of every mode.
fn listed_keys() -> Vec<Key> {
    Mode::ALL.into_iter().flat_map(Key::list).collect()
}

#[test]
fn degrees_take_consecutive_letters() {
    assert_eq!(names(key("Eb major").scale()), "E♭ F G A♭ B♭ C D");
    assert_eq!(names(key("F# major").scale()), "F♯ G♯ A♯ B C♯ D♯ E♯");
    assert_eq!(names(key("Gb major").scale()), "G♭ A♭ B♭ C♭ D♭ E♭ F");
    assert_eq!(names(key("C# minor").scale()), "C♯ D♯ E F♯ G♯ A B");
    assert_eq!(names(key("D Dorian").scale()), "D E F G A B C");
    assert_eq!(names(key("A harmonic minor").scale()), "A B C D E F G♯");
    assert_eq!(names(key("A melodic minor").scale()), "A B C D E F♯ G♯");
    assert_eq!(
        names(key("G# harmonic minor").scale()),
        "G♯ A♯ B C♯ D♯ E F𝄪"
    );
    assert_eq!(names(key("Bb Locrian").scale()), "B♭ C♭ D♭ E♭ F♭ G♭ A♭");
}

#[test]
fn key_signatures() {
    let signature = |input: &str| {
        let signature = key(input).signature();
        (signature.fifths(), names(signature.notes()))
    };
    assert_eq!(signature("C major"), (0, String::new()));
    assert_eq!(signature("Eb major"), (-3, "B♭ E♭ A♭".to_owned()));
    assert_eq!(signature("F# major"), (6, "F♯ C♯ G♯ D♯ A♯ E♯".to_owned()));
    assert_eq!(signature("C minor"), (-3, "B♭ E♭ A♭".to_owned()));
    assert_eq!(signature("A harmonic minor"), (0, String::new()));
    assert_eq!(signature("E Phrygian"), (0, String::new()));
    assert_eq!(signature("F Lydian"), (0, String::new()));
    assert_eq!(
        signature("G# major"),
        (8, "F𝄪 C♯ G♯ D♯ A♯ E♯ B♯".to_owned())
    );
    assert_eq!(
        signature("Fb major"),
        (-8, "B𝄫 E♭ A♭ D♭ G♭ C♭ F♭".to_owned())
    );
    assert_eq!(key("A major").signature().accidental(), Accidental::Sharp);
    assert_eq!(key("D minor").signature().accidental(), Accidental::Flat);
    assert_eq!(key("A minor").signature().accidental(), Accidental::Natural);
}

#[test]
fn fifteen_names_per_mode() {
    let list = |mode| {
        Key::list(mode)
            .into_iter()
            .map(|key| key.tonic().format(Glyphs::Unicode))
            .collect::<Vec<_>>()
            .join(" ")
    };
    assert_eq!(list(Mode::Major), "C♭ G♭ D♭ A♭ E♭ B♭ F C G D A E B F♯ C♯");
    assert_eq!(list(Mode::Minor), "A♭ E♭ B♭ F C G D A E B F♯ C♯ G♯ D♯ A♯");
    assert_eq!(list(Mode::Dorian), "D♭ A♭ E♭ B♭ F C G D A E B F♯ C♯ G♯ D♯");
    for mode in Mode::ALL {
        let fifths: Vec<i8> = Key::list(mode)
            .iter()
            .map(|key| key.signature().fifths())
            .collect();
        assert_eq!(fifths, (-7..=7).collect::<Vec<i8>>(), "{mode}");
    }
}

#[test]
fn relative_and_parallel_keys() {
    let relative = |input: &str, mode| key(input).relative(mode).unwrap().to_string();
    assert_eq!(relative("C major", Mode::Minor), "A minor");
    assert_eq!(relative("Eb major", Mode::Minor), "C minor");
    assert_eq!(relative("F# minor", Mode::Major), "A major");
    assert_eq!(relative("A harmonic minor", Mode::Major), "C major");
    assert_eq!(relative("C major", Mode::HarmonicMinor), "A harmonic minor");
    assert_eq!(relative("D Dorian", Mode::Major), "C major");
    assert_eq!(relative("Bb major", Mode::Lydian), "Eb Lydian");
    // The relative minor of the 15 major keys.
    let minors: Vec<String> = Key::list(Mode::Major)
        .into_iter()
        .map(|major| major.relative(Mode::Minor).unwrap().to_string())
        .collect();
    let expected: Vec<String> = Key::list(Mode::Minor)
        .into_iter()
        .map(|minor| minor.to_string())
        .collect();
    assert_eq!(minors, expected);
    // C## major's relative harmonic minor would need A## minor's G###.
    assert_eq!(key("C## major").relative(Mode::HarmonicMinor), None);

    assert_eq!(key("C major").parallel(Mode::Minor), Some(key("C minor")));
    assert_eq!(key("B## Locrian").parallel(Mode::Major), None);
}

#[test]
fn enharmonic_partners() {
    let partner = |input: &str| key(input).enharmonic().map(|key| key.to_string());
    assert_eq!(partner("C# major").as_deref(), Some("Db major"));
    assert_eq!(partner("Db major").as_deref(), Some("C# major"));
    assert_eq!(partner("F# major").as_deref(), Some("Gb major"));
    assert_eq!(partner("Gb major").as_deref(), Some("F# major"));
    assert_eq!(partner("B major").as_deref(), Some("Cb major"));
    assert_eq!(partner("Cb major").as_deref(), Some("B major"));
    assert_eq!(partner("G# major").as_deref(), Some("Ab major"));
    assert_eq!(partner("D# minor").as_deref(), Some("Eb minor"));
    assert_eq!(partner("A# minor").as_deref(), Some("Bb minor"));
    assert_eq!(partner("G# minor").as_deref(), Some("Ab minor"));
    assert_eq!(partner("C major"), None);
    assert_eq!(partner("E major"), None);
    assert_eq!(partner("Ab major"), None);
}

#[test]
fn the_key_beats_the_preference() {
    // ADR-72: E♭ major with sharps on is not D♯ F G G♯ A♯ C D.
    let eb = key("Eb major");
    let spell = |pitch_class| eb.spell(pc(pitch_class), Accidentals::Sharps);
    let notes: Vec<Spelled> = [3, 5, 7, 8, 10, 0, 2].into_iter().map(spell).collect();
    assert_eq!(spelled(&notes), "E♭ F G A♭ B♭ C D");
    assert!(notes.iter().all(|note| !note.fallback));
    // D♭ major with sharps on has G♭, not F♯.
    let db = key("Db major");
    assert_eq!(db.spell(pc(6), Accidentals::Sharps).name, name("Gb"));
}

#[test]
fn notes_outside_the_key() {
    let chromatic = |input: &str| {
        let key = key(input);
        names((0..12).map(|value| key.spell(pc(value), Accidentals::Sharps).name))
    };
    assert_eq!(chromatic("C major"), "C D♭ D E♭ E F F♯ G A♭ A B♭ B");
    assert_eq!(chromatic("A minor"), "C C♯ D D♯ E F F♯ G G♯ A B♭ B");
    assert_eq!(chromatic("Eb major"), "C D♭ D E♭ F♭ F G♭ G A♭ A B♭ C♭");
    assert_eq!(chromatic("F# major"), "B♯ C♯ D D♯ E E♯ F♯ G G♯ A A♯ B");
    // Degrees of the mode win over the table: Locrian keeps its ♭5, Lydian its ♯4.
    assert_eq!(chromatic("C Locrian"), "C D♭ D E♭ E F G♭ G A♭ A B♭ B");
    assert_eq!(chromatic("C Lydian"), "C D♭ D E♭ E F F♯ G A♭ A B♭ B");
}

#[test]
fn altered_degrees() {
    let c = key("C major");
    let altered = |key: Key, input: &str| key.degree(degree(input), Accidentals::Sharps).name;
    assert_eq!(altered(c, "b6"), name("Ab"));
    assert_eq!(altered(c, "b7"), name("Bb"));
    assert_eq!(altered(c, "b3"), name("Eb"));
    assert_eq!(altered(c, "#4"), name("F#"));
    assert_eq!(altered(c, "2"), name("D"));
    let a = key("A minor");
    assert_eq!(altered(a, "6"), name("F"));
    assert_eq!(altered(a, "#6"), name("F#"));
    assert_eq!(altered(a, "#7"), name("G#"));
    assert_eq!(altered(a, "b2"), name("Bb"));
    assert_eq!(altered(key("Eb major"), "b6"), name("Cb"));
}

#[test]
fn chords_by_their_place() {
    let chord = |input: &str, place, labels: &str| {
        spelled(&key(input).chord(place, &intervals(labels), Accidentals::Sharps))
    };
    let on = |input: &str| ChordPlace::Degree(degree(input));
    let secondary = |of: &str, target: &str| ChordPlace::Secondary {
        degree: degree(of),
        target: degree(target),
    };
    // Diatonic.
    assert_eq!(chord("Eb major", on("2"), "1 b3 5 b7"), "F A♭ C E♭");
    assert_eq!(chord("C major", on("7"), "1 b3 b5"), "B D F");
    assert_eq!(chord("A harmonic minor", on("3"), "1 3 #5"), "C E G♯");
    assert_eq!(chord("Gb major", on("4"), "1 3 5 7"), "C♭ E♭ G♭ B♭");
    // Borrowed from the parallel mode.
    assert_eq!(chord("C major", on("b6"), "1 3 5"), "A♭ C E♭");
    assert_eq!(chord("C major", on("b7"), "1 3 5"), "B♭ D F");
    assert_eq!(chord("C major", on("4"), "1 b3 5"), "F A♭ C");
    assert_eq!(chord("A minor", on("4"), "1 3 5"), "D F♯ A");
    // Secondary chords take their letter from the target.
    assert_eq!(
        chord("C major", secondary("5", "2"), "1 3 5 b7"),
        "A C♯ E G"
    );
    assert_eq!(
        chord("Eb major", secondary("5", "2"), "1 3 5 b7"),
        "C E G B♭"
    );
    assert_eq!(
        chord("C major", secondary("7", "5"), "1 b3 b5 bb7"),
        "F♯ A C E♭"
    );
    assert_eq!(
        chord("C major", secondary("5", "5"), "1 3 5 b7"),
        "D F♯ A C"
    );
    assert_eq!(
        chord("C major", secondary("5", "b6"), "1 3 5 b7"),
        "E♭ G B♭ D♭"
    );
    assert_eq!(
        chord("Db major", secondary("5", "6"), "1 3 5 b7"),
        "F A C E♭"
    );
    // Tritone substitutes are on the flat side.
    let sub = |target: &str| ChordPlace::TritoneSubstitute {
        target: degree(target),
    };
    assert_eq!(chord("C major", sub("1"), "1 3 5 b7"), "D♭ F A♭ C♭");
    assert_eq!(chord("C major", sub("2"), "1 3 5 b7"), "E♭ G B♭ D♭");
    assert_eq!(chord("E major", sub("1"), "1 3 5 b7"), "F A C E♭");
    assert_eq!(
        key("C major")
            .chord_root(sub("1"), Accidentals::Sharps)
            .name,
        name("Db")
    );
}

#[test]
fn past_a_double_accidental_falls_back_flagged() {
    // C𝄪 major has every letter double sharp, so its ♯4 would be F♯♯♯.
    let c_double_sharp = key("C## major");
    let g_sharp = c_double_sharp.spell(pc(8), Accidentals::Sharps);
    assert_eq!(
        g_sharp,
        Spelled {
            name: name("G#"),
            fallback: true
        }
    );
    let a_flat = c_double_sharp.spell(pc(8), Accidentals::Flats);
    assert_eq!(a_flat.name, name("Ab"));
    assert!(a_flat.fallback);
    // Its own notes are still spelled by key.
    let d = c_double_sharp.spell(pc(4), Accidentals::Flats);
    assert_eq!((d.name, d.fallback), (name("D##"), false));
    // A raised 7th in B♯ major would be A♯♯♯ (C).
    let raised = key("B# major").degree(degree("#7"), Accidentals::Flats);
    assert_eq!((raised.name, raised.fallback), (name("C"), true));
    // A chord on a root that fell back is flagged in every note.
    let chord = key("B# major").chord(
        ChordPlace::Degree(degree("#7")),
        &intervals("1 3 5"),
        Accidentals::Flats,
    );
    assert_eq!(spelled(&chord), "C E G");
    assert!(chord.iter().all(|note| note.fallback));
}

#[test]
fn parses_and_formats_keys() {
    assert_eq!(key("Eb major").format(Glyphs::Unicode), "E♭ major");
    assert_eq!(key(" f#   minor ").format(Glyphs::Unicode), "F♯ minor");
    assert_eq!(key("E♭ Major").to_string(), "Eb major");
    assert_eq!(key("D dorian").to_string(), "D Dorian");
    assert_eq!(key("C ionian"), key("C major"));
    assert_eq!(key("A aeolian"), key("A minor"));
    assert_eq!(key("A natural minor"), key("A minor"));
    assert_eq!(key("A harmonic-minor").to_string(), "A harmonic minor");
    assert_eq!(key("A Harmonic Minor").mode(), Mode::HarmonicMinor);
    assert_eq!(key("Bb melodic_minor").mode(), Mode::MelodicMinor);
    for input in [
        "",
        "C",
        "major",
        "H major",
        "C blues",
        "C# b minor",
        "Cmajor",
    ] {
        assert_eq!(
            input.parse::<Key>(),
            Err(ParseError::Key(input.to_owned())),
            "{input:?}"
        );
    }
    assert_eq!(
        "B## major".parse::<Key>(),
        Err(ParseError::KeyAccidentals("B## major".to_owned()))
    );
    for key in all_keys() {
        assert_eq!(key.to_string().parse::<Key>(), Ok(key));
        assert_eq!(key.format(Glyphs::Unicode).parse::<Key>(), Ok(key));
    }
}

#[test]
fn parses_degrees() {
    assert_eq!(degree("b6"), Degree::new(6, Accidental::Flat).unwrap());
    assert_eq!(degree("♭6"), degree("b6"));
    assert_eq!(degree(" #4 "), Degree::new(4, Accidental::Sharp).unwrap());
    assert_eq!(degree("1"), Degree::TONIC);
    assert_eq!(degree("bb7").format(Glyphs::Unicode), "𝄫7");
    assert_eq!(degree("#4").to_string(), "#4");
    for input in ["", "b", "0", "8", "13", "6b", "#b4", "x"] {
        assert_eq!(
            input.parse::<Degree>(),
            Err(ParseError::Degree(input.to_owned())),
            "{input:?}"
        );
    }
    assert_eq!(Degree::natural(8), None);
}

#[test]
fn modes_match_the_scale_catalog() {
    let catalog = ScaleCatalog::builtin();
    for mode in Mode::ALL {
        let scale = catalog.get(mode.scale_id()).unwrap();
        let semitones: Vec<u8> = scale.formula().semitones().collect();
        assert_eq!(semitones, mode.semitones(), "{mode}");
        assert_eq!(Mode::from_id(mode.id()), Some(mode));
        assert_eq!(mode.id().parse::<Mode>(), Ok(mode));
        assert_eq!(mode.name().parse::<Mode>(), Ok(mode));
    }
}

#[test]
fn every_key_spells_its_degrees_on_consecutive_letters() {
    for key in all_keys() {
        let scale = key.scale();
        for (index, note) in scale.iter().enumerate() {
            assert_eq!(
                note.letter(),
                key.tonic().letter().step(index as i32),
                "{key}"
            );
            let semitones = i32::from(key.mode().semitones()[index]);
            assert_eq!(
                note.pitch_class(),
                key.tonic().pitch_class().transpose(semitones),
                "{key}"
            );
            assert_eq!(key.degree_of(note.pitch_class()), Some(index as u8 + 1));
        }
        // The signature gives every letter of a diatonic mode its accidental; harmonic and
        // melodic minor differ only on their raised 6th and 7th.
        let signature = key.signature();
        let checked = match key.mode() {
            Mode::HarmonicMinor | Mode::MelodicMinor => 5,
            _ => 7,
        };
        for note in &scale[..checked] {
            assert_eq!(
                signature.accidental_of(note.letter()),
                note.accidental(),
                "{key}"
            );
        }
    }
}

#[test]
fn every_spelling_keeps_the_pitch_class() {
    for key in all_keys() {
        for value in 0..12 {
            for accidentals in [Accidentals::Sharps, Accidentals::Flats] {
                let note = key.spell(pc(value), accidentals);
                assert_eq!(note.name.pitch_class(), pc(value), "{key}");
                if key.degree_of(pc(value)).is_some() {
                    assert!(!note.fallback, "{key}");
                }
            }
        }
    }
}

#[test]
fn named_keys_never_fall_back() {
    for key in listed_keys() {
        for value in 0..12 {
            assert!(!key.spell(pc(value), Accidentals::Sharps).fallback, "{key}");
        }
        // A diatonic mode's degrees raised or lowered once. (Harmonic and melodic minor in
        // G♯ and A♯ already have a double-sharp 7th, which can't be raised again.)
        if matches!(key.mode(), Mode::HarmonicMinor | Mode::MelodicMinor) {
            continue;
        }
        for number in 1..=7 {
            for accidental in [Accidental::Flat, Accidental::Natural, Accidental::Sharp] {
                let degree = Degree::new(number, accidental).unwrap();
                assert!(
                    !key.degree(degree, Accidentals::Sharps).fallback,
                    "{key} {degree}"
                );
            }
        }
    }
}

#[test]
fn relatives_share_the_signature_and_partners_the_pitches() {
    for key in all_keys() {
        for mode in Mode::ALL {
            if let Some(relative) = key.relative(mode) {
                assert_eq!(relative.signature(), key.signature(), "{key} → {relative}");
                assert_eq!(relative.mode(), mode);
            }
        }
        if let Some(partner) = key.enharmonic() {
            assert_eq!(partner.mode(), key.mode());
            assert_eq!(partner.tonic().pitch_class(), key.tonic().pitch_class());
            assert_ne!(partner.tonic(), key.tonic());
            assert!(partner.signature().fifths().abs() <= 7, "{key}");
            if key.signature().fifths().abs() <= 7 {
                assert_eq!(partner.enharmonic(), Some(key), "{key}");
            }
        }
    }
}

fn any_key() -> impl Strategy<Value = Key> {
    proptest::sample::select(all_keys())
}

fn any_degree() -> impl Strategy<Value = Degree> {
    (1..=7u8, -2..=2i8).prop_map(|(number, alteration)| {
        Degree::new(number, Accidental::from_semitones(alteration).unwrap()).unwrap()
    })
}

fn any_place() -> impl Strategy<Value = ChordPlace> {
    prop_oneof![
        any_degree().prop_map(ChordPlace::Degree),
        (any_degree(), any_degree())
            .prop_map(|(degree, target)| ChordPlace::Secondary { degree, target }),
        any_degree().prop_map(|target| ChordPlace::TritoneSubstitute { target }),
    ]
}

fn any_interval() -> impl Strategy<Value = Interval> {
    (1..=15u8, -2..=2i8).prop_filter_map("a valid label", |(degree, alteration)| {
        Interval::new(degree, Accidental::from_semitones(alteration).unwrap())
    })
}

/// The pitch class a place puts a chord's root on, by arithmetic alone.
fn root_pitch_class(key: Key, place: ChordPlace) -> PitchClass {
    let on = |degree: Degree| {
        let semitones = key.mode().semitones()[usize::from(degree.number()) - 1];
        key.tonic()
            .pitch_class()
            .transpose(i32::from(semitones) + i32::from(degree.accidental().semitones()))
    };
    match place {
        ChordPlace::Degree(degree) => on(degree),
        ChordPlace::Secondary { degree, target } => on(target).transpose(
            i32::from(MAJOR[usize::from(degree.number()) - 1])
                + i32::from(degree.accidental().semitones()),
        ),
        ChordPlace::TritoneSubstitute { target } => on(target).transpose(1),
    }
}

proptest! {
    /// A chord's notes sound as its root plus its intervals, and a note spelled by key has the
    /// letter its interval label counts to.
    #[test]
    fn chords_keep_pitch_classes_and_letters(
        key in any_key(),
        place in any_place(),
        intervals in proptest::collection::vec(any_interval(), 1..6),
        sharps in any::<bool>(),
    ) {
        let accidentals = if sharps { Accidentals::Sharps } else { Accidentals::Flats };
        let root = key.chord_root(place, accidentals);
        prop_assert_eq!(root.name.pitch_class(), root_pitch_class(key, place));
        let notes = key.chord(place, &intervals, accidentals);
        prop_assert_eq!(notes.len(), intervals.len());
        for (note, interval) in notes.iter().zip(&intervals) {
            prop_assert_eq!(note.name.pitch_class(), root.name.pitch_class().up(*interval));
            if !note.fallback {
                let letter = root.name.letter().step(i32::from(interval.degree()) - 1);
                prop_assert_eq!(note.name.letter(), letter);
            }
            if root.fallback {
                prop_assert!(note.fallback);
            }
        }
    }

    /// An altered degree keeps its degree's letter unless it fell back.
    #[test]
    fn degrees_keep_their_letter(key in any_key(), degree in any_degree()) {
        let note = key.degree(degree, Accidentals::Flats);
        prop_assert_eq!(note.name.pitch_class(), root_pitch_class(key, ChordPlace::Degree(degree)));
        if !note.fallback {
            let letter = key.tonic().letter().step(i32::from(degree.number()) - 1);
            prop_assert_eq!(note.name.letter(), letter);
        }
    }
}
