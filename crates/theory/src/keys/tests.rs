use std::collections::BTreeSet;

use super::*;
use crate::chords::ChordCatalog;
use crate::harmonize::Stacking;
use crate::notes::{Accidental, Accidentals, Glyphs, Key, Letter, Mode, NoteName, Spelled};

fn key(input: &str) -> Key {
    input.parse().unwrap()
}

fn chords() -> &'static ChordCatalog {
    ChordCatalog::builtin()
}

fn names(keys: &[Key]) -> String {
    keys.iter()
        .map(|key| key.format(Glyphs::Unicode))
        .collect::<Vec<_>>()
        .join(", ")
}

fn tonics(keys: &[Key]) -> String {
    keys.iter()
        .map(|key| key.tonic().format(Glyphs::Unicode))
        .collect::<Vec<_>>()
        .join(" ")
}

fn circle(mode: Mode) -> String {
    circle_of_fifths(mode)
        .iter()
        .map(|place| tonics(place).replace(' ', "/"))
        .collect::<Vec<_>>()
        .join(" ")
}

fn tones(chord: &KeyChord) -> String {
    chord
        .tones
        .iter()
        .map(|tone| tone.note.name.format(Glyphs::Unicode))
        .collect::<Vec<_>>()
        .join(" ")
}

/// `numeral tones` per chord: `V7/ii A C♯ E G`.
fn table(chords: &[KeyChord]) -> Vec<String> {
    chords
        .iter()
        .map(|chord| format!("{} {}", chord.format_numeral(Glyphs::Unicode), tones(chord)))
        .collect()
}

fn relations(key: Key) -> Vec<String> {
    related_keys(key)
        .iter()
        .map(|related| format!("{} {}", related.relation.id(), related.key))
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

/// The keys the pickers list: up to seven sharps or flats, every mode.
fn listed_keys() -> Vec<Key> {
    Mode::ALL.into_iter().flat_map(Key::list).collect()
}

const STACKINGS: [Stacking; 2] = [Stacking::Triads, Stacking::Sevenths];

/// Distance on the circle between two signatures: 0 … 6.
fn circle_distance(a: Key, b: Key) -> i32 {
    let difference =
        (i32::from(a.signature().fifths()) - i32::from(b.signature().fifths())).rem_euclid(12);
    difference.min(12 - difference)
}

#[test]
fn the_circle_spells_keys_as_players_do() {
    assert_eq!(circle(Mode::Major), "C G D A E B F♯/G♭ D♭ A♭ E♭ B♭ F");
    assert_eq!(circle(Mode::Minor), "A E B F♯ C♯ G♯ D♯/E♭ B♭ F C G D");
    assert_eq!(circle(Mode::Locrian), "B F♯ C♯ G♯ D♯ A♯ E♯/F C G D A E");
}

#[test]
fn a_key_and_its_partner_share_a_place() {
    assert_eq!(circle_place(key("C major")), 0);
    assert_eq!(circle_place(key("A minor")), 0);
    assert_eq!(circle_place(key("B Locrian")), 0);
    assert_eq!(circle_place(key("D Dorian")), 0);
    assert_eq!(circle_place(key("F# major")), 6);
    assert_eq!(circle_place(key("Gb major")), 6);
    assert_eq!(circle_place(key("C# major")), 7);
    assert_eq!(circle_place(key("Db major")), 7);
    assert_eq!(circle_place(key("F major")), 11);
    assert_eq!(circle_place(key("G# major")), 8);
    assert_eq!(circle_place(key("Ab major")), 8);
}

#[test]
fn every_circle_holds_each_place_once_and_neighbours_differ_by_one_accidental() {
    for mode in Mode::ALL {
        let circle = circle_of_fifths(mode);
        assert_eq!(circle.len(), CIRCLE_PLACES);
        for (place, keys) in circle.iter().enumerate() {
            assert!(!keys.is_empty(), "{mode:?} place {place}");
            for &key in keys {
                assert_eq!(key.mode(), mode);
                assert_eq!(circle_place(key), place, "{key}");
                assert!(key.signature().fifths().abs() <= 7, "{key}");
            }
            let pitches: BTreeSet<u8> = keys
                .iter()
                .map(|k| k.tonic().pitch_class().value())
                .collect();
            assert_eq!(
                pitches.len(),
                1,
                "one pitch class per place: {}",
                names(keys)
            );
            let next = &circle[(place + 1) % CIRCLE_PLACES];
            let neighbours = keys.iter().any(|&a| {
                next.iter()
                    .any(|&b| b.signature().fifths() - a.signature().fifths() == 1)
            });
            assert!(neighbours, "{} → {}", names(keys), names(next));
        }
        let tonics: BTreeSet<u8> = circle
            .iter()
            .map(|keys| keys[0].tonic().pitch_class().value())
            .collect();
        assert_eq!(tonics.len(), 12, "{mode:?}");
    }
}

#[test]
fn related_keys_of_major_and_minor() {
    assert_eq!(
        relations(key("C major")),
        [
            "relative A minor",
            "dominant G major",
            "dominant-relative E minor",
            "subdominant F major",
            "subdominant-relative D minor",
            "parallel C minor",
        ]
    );
    assert_eq!(
        relations(key("A minor")),
        [
            "relative C major",
            "dominant E minor",
            "dominant-relative G major",
            "subdominant D minor",
            "subdominant-relative F major",
            "parallel A major",
        ]
    );
    assert_eq!(
        relations(key("Eb major")),
        [
            "relative C minor",
            "dominant Bb major",
            "dominant-relative G minor",
            "subdominant Ab major",
            "subdominant-relative F minor",
            "parallel Eb minor",
        ]
    );
}

#[test]
fn related_keys_are_named_with_at_most_seven_accidentals() {
    // G# major and E# minor have eight sharps.
    assert_eq!(
        relations(key("C# major")),
        [
            "relative A# minor",
            "dominant Ab major",
            "dominant-relative F minor",
            "subdominant F# major",
            "subdominant-relative D# minor",
            "parallel C# minor",
        ]
    );
    // Cb minor has ten flats.
    assert_eq!(
        relations(key("Cb major")),
        [
            "relative Ab minor",
            "dominant Gb major",
            "dominant-relative Eb minor",
            "subdominant E major",
            "subdominant-relative C# minor",
            "parallel B minor",
        ]
    );
}

#[test]
fn related_keys_of_modes() {
    assert_eq!(
        relations(key("D Dorian")),
        [
            "relative C major",
            "relative A minor",
            "dominant A Dorian",
            "dominant-relative G major",
            "dominant-relative E minor",
            "subdominant G Dorian",
            "subdominant-relative F major",
            "subdominant-relative D minor",
            "parallel D major",
            "parallel D minor",
        ]
    );
    // A minor has A harmonic minor's signature and tonic: neither its relative nor its
    // parallel. Nor is E minor E harmonic minor's relative.
    assert_eq!(
        relations(key("A harmonic minor")),
        [
            "relative C major",
            "dominant E harmonic minor",
            "dominant-relative G major",
            "subdominant D harmonic minor",
            "subdominant-relative F major",
            "parallel A major",
        ]
    );
}

#[test]
fn closely_related_keys_are_within_one_accidental() {
    for key in all_keys() {
        for related in related_keys(key) {
            let other = related.key;
            assert!(other.signature().fifths().abs() <= 7, "{key}: {other}");
            assert_ne!(other, key);
            match related.relation {
                Relation::Relative => {
                    assert_eq!(circle_distance(key, other), 0, "{key}: {other}");
                    assert_ne!(other.tonic(), key.tonic(), "{key}: {other}");
                }
                Relation::Parallel => {
                    assert_eq!(
                        other.tonic().pitch_class(),
                        key.tonic().pitch_class(),
                        "{key}: {other}"
                    );
                    assert!(!related.relation.is_close());
                }
                Relation::Dominant | Relation::Subdominant => {
                    assert_eq!(other.mode(), key.mode(), "{key}: {other}");
                    assert_eq!(circle_distance(key, other), 1, "{key}: {other}");
                }
                Relation::DominantRelative | Relation::SubdominantRelative => {
                    assert_eq!(circle_distance(key, other), 1, "{key}: {other}");
                }
            }
        }
    }
    // A listed key's relatives keep its signature exactly.
    for key in listed_keys() {
        for related in related_keys(key) {
            if related.relation == Relation::Relative {
                assert_eq!(related.key.signature(), key.signature(), "{key}");
            }
        }
    }
}

#[test]
fn a_modes_parent_is_the_major_key_with_its_notes() {
    let parent = |input: &str| parent_key(key(input)).map(|key| key.to_string());
    assert_eq!(parent("C Dorian").as_deref(), Some("Bb major"));
    assert_eq!(parent("B Locrian").as_deref(), Some("C major"));
    assert_eq!(parent("E Phrygian").as_deref(), Some("C major"));
    assert_eq!(parent("F# Mixolydian").as_deref(), Some("B major"));
    assert_eq!(parent("C major").as_deref(), Some("C major"));
    assert_eq!(parent("A harmonic minor").as_deref(), Some("C major"));
    assert_eq!(parent("C# Lydian").as_deref(), Some("G# major"));
    for key in all_keys() {
        let diatonic = !matches!(key.mode(), Mode::HarmonicMinor | Mode::MelodicMinor);
        let Some(parent) = parent_key(key) else {
            continue;
        };
        assert_eq!(parent.signature(), key.signature(), "{key}");
        if diatonic {
            let own: BTreeSet<_> = key.scale().into_iter().map(|n| n.to_string()).collect();
            let theirs: BTreeSet<_> = parent.scale().into_iter().map(|n| n.to_string()).collect();
            assert_eq!(own, theirs, "{key} is a mode of {parent}");
        }
    }
}

#[test]
fn the_keys_chords_with_numerals() {
    assert_eq!(
        table(&key_chords(key("C major"), Stacking::Triads, chords())),
        [
            "I C E G",
            "ii D F A",
            "iii E G B",
            "IV F A C",
            "V G B D",
            "vi A C E",
            "vii° B D F"
        ]
    );
    assert_eq!(
        table(&key_chords(key("Eb major"), Stacking::Sevenths, chords())),
        [
            "Imaj7 E♭ G B♭ D",
            "ii7 F A♭ C E♭",
            "iii7 G B♭ D F",
            "IVmaj7 A♭ C E♭ G",
            "V7 B♭ D F A♭",
            "vi7 C E♭ G B♭",
            "viiø7 D F A♭ C"
        ]
    );
    assert_eq!(
        table(&key_chords(
            key("A harmonic minor"),
            Stacking::Sevenths,
            chords()
        )),
        [
            "imaj7 A C E G♯",
            "iiø7 B D F A",
            "III+maj7 C E G♯ B",
            "iv7 D F A C",
            "V7 E G♯ B D",
            "VImaj7 F A C E",
            "vii°7 G♯ B D F"
        ]
    );
    let sharp = key_chords(key("F# major"), Stacking::Triads, chords());
    assert_eq!(tones(&sharp[6]), "E♯ G♯ B");
    let flat = key_chords(key("Gb major"), Stacking::Triads, chords());
    assert_eq!(tones(&flat[3]), "C♭ E♭ G♭");
    let ids: Vec<_> = key_chords(key("C major"), Stacking::Sevenths, chords())
        .into_iter()
        .map(|chord| chord.chord_id.unwrap_or_default())
        .collect();
    assert_eq!(
        ids,
        ["maj7", "min7", "min7", "maj7", "dom7", "min7", "min7b5"]
    );
}

#[test]
fn every_keys_chords_are_its_own_notes() {
    for key in all_keys() {
        let scale: Vec<NoteName> = key.scale().to_vec();
        for stacking in STACKINGS {
            let chords = key_chords(key, stacking, chords());
            assert_eq!(chords.len(), 7, "{key}");
            for (index, chord) in chords.iter().enumerate() {
                assert_eq!(chord.root().name, scale[index], "{key}");
                assert!(chord.diatonic, "{key}");
                assert_eq!(chord.numeral.number as usize, index + 1);
                assert_eq!(chord.numeral.accidental, 0);
                for tone in &chord.tones {
                    assert!(!tone.note.fallback, "{key}");
                    assert!(scale.contains(&tone.note.name), "{key}: {}", tones(chord));
                }
            }
        }
    }
}

#[test]
fn pivot_chords_between_neighbours() {
    let pivots = |from: &str, to: &str, stacking| {
        pivot_chords(key(from), key(to), stacking, chords())
            .iter()
            .map(|(a, b)| {
                format!(
                    "{}={} {}",
                    a.format_numeral(Glyphs::Unicode),
                    b.format_numeral(Glyphs::Unicode),
                    tones(a)
                )
            })
            .collect::<Vec<_>>()
    };
    assert_eq!(
        pivots("C major", "G major", Stacking::Triads),
        ["I=IV C E G", "iii=vi E G B", "V=I G B D", "vi=ii A C E"]
    );
    assert_eq!(
        pivots("C major", "G major", Stacking::Sevenths),
        [
            "Imaj7=IVmaj7 C E G B",
            "iii7=vi7 E G B D",
            "vi7=ii7 A C E G"
        ]
    );
    assert_eq!(pivots("C major", "A minor", Stacking::Triads).len(), 7);
    assert_eq!(
        pivots("C major", "A harmonic minor", Stacking::Triads),
        ["ii=iv D F A", "IV=VI F A C", "vi=i A C E", "vii°=ii° B D F"]
    );
    assert!(pivots("C major", "F# major", Stacking::Triads).is_empty());
    // The same chords under each key's own letters.
    let far = pivot_chords(key("B major"), key("Cb major"), Stacking::Triads, chords());
    assert_eq!(far.len(), 7);
    assert_eq!(tones(&far[0].0), "B D♯ F♯");
    assert_eq!(tones(&far[0].1), "C♭ E♭ G♭");
}

#[test]
fn pivot_chords_are_diatonic_to_both_keys_and_spelled_alike() {
    let keys = listed_keys();
    for &from in keys
        .iter()
        .filter(|k| matches!(k.mode(), Mode::Major | Mode::Minor))
    {
        for &to in &keys {
            for stacking in STACKINGS {
                for (a, b) in pivot_chords(from, to, stacking, chords()) {
                    assert!(a.diatonic && b.diatonic, "{from} → {to}");
                    assert_eq!(a.pitch_classes(), b.pitch_classes(), "{from} → {to}");
                    assert_eq!(a.chord_id, b.chord_id);
                    let close = (i32::from(from.signature().fifths())
                        - i32::from(to.signature().fifths()))
                    .abs()
                        <= 6;
                    if close {
                        assert_eq!(tones(&a), tones(&b), "{from} → {to}");
                    }
                }
            }
        }
    }
}

#[test]
fn secondary_dominants_from_their_targets_letter() {
    assert_eq!(
        table(&secondary_dominants(
            key("C major"),
            Stacking::Triads,
            chords(),
            Accidentals::Sharps
        )),
        [
            "V/ii A C♯ E",
            "V/iii B D♯ F♯",
            "V/IV C E G",
            "V/V D F♯ A",
            "V/vi E G♯ B"
        ]
    );
    assert_eq!(
        table(&secondary_dominants(
            key("Eb major"),
            Stacking::Sevenths,
            chords(),
            Accidentals::Sharps
        )),
        [
            "V7/ii C E G B♭",
            "V7/iii D F♯ A C",
            "V7/IV E♭ G B♭ D♭",
            "V7/V F A C E♭",
            "V7/vi G B D F"
        ]
    );
    let minor = secondary_dominants(
        key("A minor"),
        Stacking::Triads,
        chords(),
        Accidentals::Sharps,
    );
    assert_eq!(
        table(&minor),
        [
            "V/III G B D",
            "V/iv A C♯ E",
            "V/v B D♯ F♯",
            "V/VI C E G",
            "V/VII D F♯ A"
        ]
    );
    let diatonic: Vec<bool> = minor.iter().map(|chord| chord.diatonic).collect();
    assert_eq!(diatonic, [true, false, false, true, false]);
    let sevenths = secondary_dominants(
        key("C major"),
        Stacking::Sevenths,
        chords(),
        Accidentals::Sharps,
    );
    assert!(sevenths.iter().all(|chord| !chord.diatonic));
    assert!(
        sevenths
            .iter()
            .all(|chord| chord.chord_id.as_deref() == Some("dom7"))
    );
    assert_eq!(
        sevenths[0].place,
        crate::notes::ChordPlace::Secondary {
            degree: "5".parse().unwrap(),
            target: "2".parse().unwrap()
        }
    );
}

#[test]
fn borrowed_chords_spelled_as_the_parallel_key() {
    let c = key("C major");
    assert_eq!(borrowed_from(c), Mode::Minor);
    assert_eq!(
        table(&borrowed_chords(
            c,
            Mode::Minor,
            Stacking::Triads,
            chords(),
            Accidentals::Sharps
        )),
        [
            "i C E♭ G",
            "ii° D F A♭",
            "♭III E♭ G B♭",
            "iv F A♭ C",
            "v G B♭ D",
            "♭VI A♭ C E♭",
            "♭VII B♭ D F"
        ]
    );
    let a = key("A minor");
    assert_eq!(borrowed_from(a), Mode::Major);
    assert_eq!(
        table(&borrowed_chords(
            a,
            Mode::Major,
            Stacking::Triads,
            chords(),
            Accidentals::Sharps
        )),
        [
            "I A C♯ E",
            "ii B D F♯",
            "♯iii C♯ E G♯",
            "IV D F♯ A",
            "V E G♯ B",
            "♯vi F♯ A C♯",
            "♯vii° G♯ B D"
        ]
    );
    // From Mixolydian into major: only the ♭VII family.
    assert_eq!(
        table(&borrowed_chords(
            c,
            Mode::Mixolydian,
            Stacking::Triads,
            chords(),
            Accidentals::Sharps
        )),
        ["iii° E G B♭", "v G B♭ D", "♭VII B♭ D F"]
    );
    assert!(
        borrowed_chords(
            c,
            Mode::Major,
            Stacking::Triads,
            chords(),
            Accidentals::Sharps
        )
        .is_empty()
    );
}

#[test]
fn borrowed_chords_keep_the_parallel_keys_letters() {
    for key in listed_keys() {
        for mode in Mode::ALL {
            let Some(parallel) = key.parallel(mode) else {
                continue;
            };
            for stacking in STACKINGS {
                let theirs = key_chords(parallel, stacking, chords());
                for chord in borrowed_chords(key, mode, stacking, chords(), Accidentals::Flats) {
                    assert!(!chord.diatonic);
                    let number = chord.numeral.number;
                    let original = &theirs[usize::from(number) - 1];
                    assert_eq!(chord.pitch_classes(), original.pitch_classes(), "{key}");
                    if chord.tones.iter().all(|tone| !tone.note.fallback) {
                        assert_eq!(tones(&chord), tones(original), "{key} from {parallel}");
                    }
                }
            }
        }
    }
}

#[test]
fn chromatic_chords_keep_their_pitches_and_flag_fallbacks() {
    for key in all_keys() {
        for stacking in STACKINGS {
            for fallback in [Accidentals::Sharps, Accidentals::Flats] {
                let chords = secondary_dominants(key, stacking, chords(), fallback)
                    .into_iter()
                    .chain(borrowed_chords(
                        key,
                        borrowed_from(key),
                        stacking,
                        chords(),
                        fallback,
                    ));
                for chord in chords {
                    let root = chord.root();
                    for tone in &chord.tones {
                        let Spelled {
                            name,
                            fallback: fell,
                        } = tone.note;
                        assert_eq!(
                            name.pitch_class(),
                            root.name.pitch_class().up(tone.interval),
                            "{key}: {}",
                            tones(&chord)
                        );
                        if root.fallback {
                            assert!(fell, "{key}: {}", tones(&chord));
                        }
                    }
                }
            }
        }
    }
}

#[test]
fn a_chromatic_chord_past_a_double_sharp_falls_back() {
    // Far up the line of fifths a secondary dominant runs out of double sharps.
    let fell = all_keys().into_iter().any(|key| {
        secondary_dominants(key, Stacking::Sevenths, chords(), Accidentals::Sharps)
            .iter()
            .any(|chord| chord.tones.iter().any(|tone| tone.note.fallback))
    });
    assert!(fell, "some key's secondary dominant falls back");
    // Listed major and minor keys never need it.
    for key in listed_keys()
        .into_iter()
        .filter(|k| matches!(k.mode(), Mode::Major | Mode::Minor))
    {
        for chord in secondary_dominants(key, Stacking::Sevenths, chords(), Accidentals::Sharps) {
            assert!(
                chord.tones.iter().all(|tone| !tone.note.fallback),
                "{key}: {}",
                tones(&chord)
            );
        }
    }
}
