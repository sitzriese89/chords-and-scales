use proptest::prelude::*;

use super::*;
use crate::chords::ChordCatalog;
use crate::harmonize::{Stacking, harmonize};
use crate::notes::{Accidental, Accidentals, ChordPlace, Degree, Glyphs, Mode, NoteName};
use crate::scales::ScaleCatalog;

fn catalog() -> &'static ChordCatalog {
    ChordCatalog::builtin()
}

fn degree(text: &str) -> Degree {
    text.parse().unwrap()
}

fn at(text: &str) -> ChordPlace {
    ChordPlace::Degree(degree(text))
}

fn secondary(degree_text: &str, target: &str) -> ChordPlace {
    ChordPlace::Secondary {
        degree: degree(degree_text),
        target: degree(target),
    }
}

fn sub(target: &str) -> ChordPlace {
    ChordPlace::TritoneSubstitute {
        target: degree(target),
    }
}

fn parse(text: &str) -> (ChordPlace, String) {
    let numeral = Numeral::parse(text, catalog()).unwrap_or_else(|e| panic!("{text}: {e}"));
    (numeral.place, numeral.chord_id)
}

fn format(place: ChordPlace, chord_id: &str, mode: Mode) -> String {
    Numeral {
        place,
        chord_id: chord_id.to_owned(),
    }
    .format(mode, catalog(), Glyphs::Unicode)
    .unwrap()
}

fn error(text: &str) -> (usize, NumeralErrorKind) {
    let error = Numeral::parse(text, catalog()).unwrap_err();
    (error.position(), error.kind().clone())
}

#[test]
fn parses_numerals_with_qualities_as_harmonize_writes_them() {
    let cases = [
        ("I", at("1"), "major"),
        ("ii", at("2"), "minor"),
        ("ii7", at("2"), "min7"),
        ("vii°", at("7"), "dim"),
        ("viio", at("7"), "dim"),
        ("vii°7", at("7"), "dim7"),
        ("viiø7", at("7"), "min7b5"),
        ("viiø", at("7"), "min7b5"),
        ("III+", at("3"), "aug"),
        ("III+7", at("3"), "dom7sharp5"),
        ("III+maj7", at("3"), "maj7sharp5"),
        ("imaj7", at("1"), "minmaj7"),
        ("IVmaj7", at("4"), "maj7"),
        ("V7", at("5"), "dom7"),
        (" V7 ", at("5"), "dom7"),
    ];
    for (text, place, id) in cases {
        assert_eq!(parse(text), (place, id.to_owned()), "{text}");
    }
}

#[test]
fn parses_accidentals_figures_secondaries_and_substitutes() {
    let cases = [
        ("bVII", at("b7"), "major"),
        ("♭VII", at("b7"), "major"),
        ("♯iv°", at("#4"), "dim"),
        ("#iv°7", at("#4"), "dim7"),
        ("bbVII", at("bb7"), "major"),
        ("iv6", at("4"), "min6"),
        ("I6/9", at("1"), "maj6-9"),
        ("ii6/9", at("2"), "min6-9"),
        ("Vsus4", at("5"), "sus4"),
        ("V7sus4", at("5"), "dom7sus4"),
        ("Iadd9", at("1"), "add9"),
        ("I5", at("1"), "power"),
        ("V7b9", at("5"), "dom7flat9"),
        ("V7♭9", at("5"), "dom7flat9"),
        ("V+7b9", at("5"), "dom7sharp5flat9"),
        ("V7/vi", secondary("5", "6"), "dom7"),
        ("V7/VI", secondary("5", "6"), "dom7"),
        ("viiø7/V", secondary("7", "5"), "min7b5"),
        ("vii°7/V", secondary("7", "5"), "dim7"),
        ("ii7/V", secondary("2", "5"), "min7"),
        ("V/bVI", secondary("5", "b6"), "major"),
        ("V6/9/ii", secondary("5", "2"), "maj6-9"),
        ("subV7", sub("1"), "dom7"),
        ("subV", sub("1"), "major"),
        ("subV7/ii", sub("2"), "dom7"),
    ];
    for (text, place, id) in cases {
        assert_eq!(parse(text), (place, id.to_owned()), "{text}");
    }
}

#[test]
fn formats_as_harmonize_does() {
    let major = Mode::Major;
    assert_eq!(format(at("1"), "major", major), "I");
    assert_eq!(format(at("2"), "min7", major), "ii7");
    assert_eq!(format(at("7"), "min7b5", major), "viiø7");
    assert_eq!(format(at("7"), "dim7", major), "vii°7");
    assert_eq!(format(at("7"), "dim", major), "vii°");
    assert_eq!(format(at("3"), "aug", major), "III+");
    assert_eq!(format(at("3"), "maj7sharp5", major), "III+maj7");
    assert_eq!(format(at("5"), "dom7sharp5", major), "V+7");
    assert_eq!(format(at("1"), "minmaj7", major), "imaj7");
    assert_eq!(format(at("b7"), "major", major), "♭VII");
    assert_eq!(format(at("#4"), "dim", major), "♯iv°");
    assert_eq!(format(at("4"), "min6", major), "iv6");
    assert_eq!(format(at("1"), "maj6-9", major), "I6/9");
    assert_eq!(format(at("5"), "sus4", major), "Vsus4");
    assert_eq!(format(at("5"), "dom7flat9", major), "V7♭9");
    assert_eq!(format(at("5"), "dom7flat5", major), "V7♭5");
    assert_eq!(format(at("1"), "power", major), "I5");
}

#[test]
fn formats_secondary_targets_in_the_case_of_their_triad() {
    assert_eq!(format(secondary("5", "6"), "dom7", Mode::Major), "V7/vi");
    assert_eq!(format(secondary("5", "6"), "dom7", Mode::Minor), "V7/VI");
    assert_eq!(
        format(secondary("7", "5"), "min7b5", Mode::Major),
        "viiø7/V"
    );
    assert_eq!(format(secondary("5", "b6"), "major", Mode::Major), "V/♭VI");
    assert_eq!(format(secondary("5", "#4"), "dom7", Mode::Major), "V7/♯iv");
    assert_eq!(format(sub("1"), "dom7", Mode::Major), "subV7");
    assert_eq!(format(sub("2"), "dom7", Mode::Major), "subV7/ii");
    let ascii = Numeral {
        place: secondary("5", "b6"),
        chord_id: "dom7flat9".to_owned(),
    }
    .format(Mode::Major, catalog(), Glyphs::Ascii);
    assert_eq!(ascii.as_deref(), Some("V7b9/bVI"));
}

#[test]
fn unknown_chord_ids_have_no_numeral() {
    let numeral = Numeral {
        place: at("1"),
        chord_id: "nope".to_owned(),
    };
    assert_eq!(
        numeral.format(Mode::Major, catalog(), Glyphs::Unicode),
        None
    );
}

#[test]
fn errors_name_the_bad_part_and_where_it_is() {
    assert_eq!(error(""), (0, NumeralErrorKind::Empty));
    assert_eq!(error("   "), (0, NumeralErrorKind::Empty));
    assert_eq!(
        error("VIII"),
        (0, NumeralErrorKind::Numeral("VIII".to_owned()))
    );
    assert_eq!(
        error("bIIII7"),
        (1, NumeralErrorKind::Numeral("IIII".to_owned()))
    );
    assert_eq!(error("X7"), (0, NumeralErrorKind::Numeral("X7".to_owned())));
    assert_eq!(
        error("Ii7"),
        (0, NumeralErrorKind::MixedCase("Ii".to_owned()))
    );
    assert_eq!(
        error("#bIV"),
        (0, NumeralErrorKind::Accidental("#b".to_owned()))
    );
    assert_eq!(
        error("V7b99"),
        (1, NumeralErrorKind::Chord("7b99".to_owned()))
    );
    assert_eq!(
        error(" ii°maj9"),
        (3, NumeralErrorKind::Chord("°maj9".to_owned()))
    );
    assert_eq!(
        error("V7/viii"),
        (3, NumeralErrorKind::Target("viii".to_owned()))
    );
    assert_eq!(
        error("V7/vi7"),
        (3, NumeralErrorKind::Target("vi7".to_owned()))
    );
    assert_eq!(
        error("subIV7"),
        (3, NumeralErrorKind::Numeral("IV7".to_owned()))
    );
    let message = Numeral::parse("V7b99", catalog()).unwrap_err().to_string();
    assert!(message.contains("\"7b99\""), "{message}");
    assert!(message.contains("position 1"), "{message}");
}

#[test]
fn parses_a_line_with_positions_in_the_whole_text() {
    let numerals = Numeral::parse_line("I  vi ii7 V7/ii", catalog()).unwrap();
    let ids: Vec<&str> = numerals.iter().map(|n| n.chord_id.as_str()).collect();
    assert_eq!(ids, ["major", "minor", "min7", "dom7"]);
    assert_eq!(numerals[3].place, secondary("5", "2"));
    let error = Numeral::parse_line("I vi VIII V", catalog()).unwrap_err();
    assert_eq!(error.position(), 5);
    assert_eq!(
        Numeral::parse_line(" ", catalog()).unwrap_err().kind(),
        &NumeralErrorKind::Empty
    );
}

#[test]
fn user_chords_have_numerals() {
    let user = crate::chords::parse_user_chords(
        "[[chord]]\nid = \"quartal\"\nname = \"Quartal\"\nsymbol = \"q\"\nintervals = [\"1\", \"4\", \"b7\"]\n",
    );
    assert!(user.errors.is_empty(), "{:?}", user.errors);
    let catalog = catalog().with_user_chords(user.chords);
    let numeral = Numeral::parse("IVq", &catalog).unwrap();
    assert_eq!(numeral.chord_id, "quartal");
    assert_eq!(
        numeral
            .format(Mode::Major, &catalog, Glyphs::Unicode)
            .as_deref(),
        Some("IVq")
    );
}

/// Harmonize's numerals and a [`Numeral`] for the same chord are written alike: one format.
#[test]
fn numerals_match_harmonize_on_every_degree() {
    let scales = ScaleCatalog::builtin();
    let tonic: NoteName = "C".parse().unwrap();
    for mode in Mode::ALL {
        let scale = scales.get(mode.scale_id()).unwrap();
        for stacking in [Stacking::Triads, Stacking::Sevenths] {
            for degree in harmonize(scale, tonic, Accidentals::Sharps, stacking, catalog()) {
                let Some(chord) = degree.chord else { continue };
                let Some(id) = chord.chord_id else { continue };
                let numeral = Numeral {
                    place: ChordPlace::Degree(Degree::natural(degree.degree).unwrap()),
                    chord_id: id,
                };
                assert_eq!(
                    numeral.format(mode, catalog(), Glyphs::Unicode).unwrap(),
                    chord.numeral.format(Glyphs::Unicode),
                    "{mode:?} degree {}",
                    degree.degree
                );
            }
        }
    }
}

#[test]
fn roman_numerals_keep_their_format() {
    let numeral = RomanNumeral {
        accidental: -1,
        number: 3,
        lowercase: false,
        mark: Some(NumeralMark::Augmented),
        seventh: Some(NumeralSeventh::Major),
    };
    assert_eq!(numeral.format(Glyphs::Unicode), "♭III+maj7");
    assert_eq!(numeral.to_string(), "bIII+maj7");
}

fn nashville(text: &str) -> (Degree, String, Option<Degree>) {
    let number = NashvilleNumber::parse(text, catalog()).unwrap_or_else(|e| panic!("{text}: {e}"));
    (number.degree, number.chord_id, number.bass)
}

fn number(degree_text: &str, chord_id: &str) -> NashvilleNumber {
    NashvilleNumber {
        degree: degree(degree_text),
        chord_id: chord_id.to_owned(),
        bass: None,
    }
}

#[test]
fn parses_nashville_numbers() {
    let cases = [
        ("1", "1", "major", None),
        ("6m", "6", "minor", None),
        ("6-", "6", "minor", None),
        ("2m7", "2", "min7", None),
        ("2m⁷", "2", "min7", None),
        ("5⁷", "5", "dom7", None),
        ("5^7", "5", "dom7", None),
        ("57", "5", "dom7", None),
        ("b7", "b7", "major", None),
        ("♭7", "b7", "major", None),
        ("4maj7", "4", "maj7", None),
        ("1mmaj7", "1", "minmaj7", None),
        ("7ø7", "7", "min7b5", None),
        ("7°", "7", "dim", None),
        ("3+", "3", "aug", None),
        ("5sus4", "5", "sus4", None),
        ("16/9", "1", "maj6-9", None),
        ("1/3", "1", "major", Some("3")),
        ("5⁷/b7", "5", "dom7", Some("b7")),
        ("16/9/3", "1", "maj6-9", Some("3")),
    ];
    for (text, root, id, bass) in cases {
        assert_eq!(
            nashville(text),
            (degree(root), id.to_owned(), bass.map(degree)),
            "{text}"
        );
    }
}

#[test]
fn formats_nashville_numbers() {
    let chart: Vec<String> = [
        number("1", "major"),
        number("6", "minor"),
        number("2", "minor"),
        number("5", "dom7"),
    ]
    .iter()
    .map(|n| n.format(catalog(), Glyphs::Unicode).unwrap())
    .collect();
    assert_eq!(chart.join(" "), "1 6m 2m 5⁷");
    let cases = [
        (number("2", "min7"), "2m⁷", "2m7"),
        (number("b7", "major"), "♭7", "b7"),
        (number("4", "maj7"), "4maj7", "4maj7"),
        (number("7", "min7b5"), "7ø⁷", "7ø7"),
        (number("7", "dim7"), "7°⁷", "7°7"),
        (number("1", "minmaj7"), "1mmaj7", "1mmaj7"),
        (number("5", "dom7flat9"), "5⁷♭9", "57b9"),
        (number("5", "dom7sus4"), "5⁷sus4", "57sus4"),
        (number("1", "maj6-9"), "1⁶/9", "16/9"),
    ];
    for (number, unicode, ascii) in cases {
        assert_eq!(number.format(catalog(), Glyphs::Unicode).unwrap(), unicode);
        assert_eq!(number.format(catalog(), Glyphs::Ascii).unwrap(), ascii);
    }
    let slash = NashvilleNumber {
        bass: Some(degree("3")),
        ..number("1", "major")
    };
    assert_eq!(slash.format(catalog(), Glyphs::Unicode).unwrap(), "1/3");
}

#[test]
fn nashville_errors_name_the_bad_part() {
    let error = |text: &str| {
        let error = NashvilleNumber::parse(text, catalog()).unwrap_err();
        (error.position(), error.kind().clone())
    };
    assert_eq!(error("8"), (0, NumeralErrorKind::Number("8".to_owned())));
    assert_eq!(error("V7"), (0, NumeralErrorKind::Number("V7".to_owned())));
    assert_eq!(error("5x9"), (1, NumeralErrorKind::Chord("x9".to_owned())));
    assert_eq!(error("1/9"), (1, NumeralErrorKind::Chord("/9".to_owned())));
    let line = NashvilleNumber::parse_line("1 6m 2m 9", catalog()).unwrap_err();
    assert_eq!(line.position(), 8);
    let parsed = NashvilleNumber::parse_line("1 6m 2m 5⁷", catalog()).unwrap();
    assert_eq!(parsed.len(), 4);
}

#[test]
fn secondary_chords_and_substitutes_get_their_own_degree() {
    let major = Mode::Major;
    assert_eq!(root_degree(secondary("5", "6"), major), degree("3"));
    assert_eq!(root_degree(secondary("7", "5"), major), degree("#4"));
    assert_eq!(root_degree(secondary("5", "5"), major), degree("2"));
    assert_eq!(root_degree(sub("1"), major), degree("b2"));
    assert_eq!(root_degree(sub("2"), major), degree("b3"));
    assert_eq!(root_degree(secondary("5", "3"), Mode::Minor), degree("7"));
    assert_eq!(root_degree(secondary("5", "b6"), major), degree("b3"));
    assert_eq!(root_degree(at("b6"), major), degree("b6"));
}

/// Every built-in chord has a numeral and a Nashville number that read back as it.
#[test]
fn every_builtin_chord_reads_back() {
    for chord in catalog().chords() {
        for glyphs in [Glyphs::Ascii, Glyphs::Unicode] {
            let numeral = Numeral {
                place: secondary("b7", "5"),
                chord_id: chord.id().to_owned(),
            };
            let text = numeral.format(Mode::Major, catalog(), glyphs).unwrap();
            assert_eq!(Numeral::parse(&text, catalog()), Ok(numeral), "{text}");
            let number = NashvilleNumber {
                bass: Some(degree("#4")),
                ..number("b3", chord.id())
            };
            let text = number.format(catalog(), glyphs).unwrap();
            assert_eq!(
                NashvilleNumber::parse(&text, catalog()),
                Ok(number),
                "{text}"
            );
        }
    }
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

fn any_chord_id() -> impl Strategy<Value = String> {
    let ids: Vec<String> = catalog()
        .chords()
        .iter()
        .map(|chord| chord.id().to_owned())
        .collect();
    proptest::sample::select(ids)
}

fn any_mode() -> impl Strategy<Value = Mode> {
    proptest::sample::select(Mode::ALL.to_vec())
}

fn any_glyphs() -> impl Strategy<Value = Glyphs> {
    prop_oneof![Just(Glyphs::Ascii), Just(Glyphs::Unicode)]
}

proptest! {
    /// Every place and every built-in chord is written as a numeral that reads back as itself.
    #[test]
    fn numerals_read_back(
        place in any_place(),
        chord_id in any_chord_id(),
        mode in any_mode(),
        glyphs in any_glyphs(),
    ) {
        let numeral = Numeral { place, chord_id };
        let text = numeral.format(mode, catalog(), glyphs).unwrap();
        let parsed = Numeral::parse(&text, catalog());
        prop_assert_eq!(parsed.as_ref(), Ok(&numeral), "{}", text);
    }

    /// Every degree, built-in chord and bass is written as a Nashville number that reads back
    /// as itself.
    #[test]
    fn nashville_numbers_read_back(
        degree in any_degree(),
        chord_id in any_chord_id(),
        bass in proptest::option::of(any_degree()),
        glyphs in any_glyphs(),
    ) {
        let number = NashvilleNumber { degree, chord_id, bass };
        let text = number.format(catalog(), glyphs).unwrap();
        let parsed = NashvilleNumber::parse(&text, catalog());
        prop_assert_eq!(parsed.as_ref(), Ok(&number), "{}", text);
    }

    /// No text makes the parsers panic, and errors point inside the text.
    #[test]
    fn parsing_never_panics(text in "[ IVivb#♭♯°ø+o/sub0-9mMajdsu^⁷-]{0,10}") {
        let length = text.chars().count();
        if let Err(error) = Numeral::parse(&text, catalog()) {
            prop_assert!(error.position() <= length);
        }
        if let Err(error) = NashvilleNumber::parse(&text, catalog()) {
            prop_assert!(error.position() <= length);
        }
    }
}
