use crate::chords::ChordCatalog;
use crate::harmonize::{HarmonizedChord, RomanNumeral, Stacking, harmonize};
use crate::notes::{
    Accidental, Accidentals, ChordPlace, Degree, Glyphs, Interval, Key, Mode, PitchClass, Spelled,
};
use crate::scales::ScaleCatalog;

/// A chord of a key, or one used in it, spelled by key (ADR-72).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct KeyChord {
    /// Where the root sits in the key: a degree (diatonic or borrowed) or a secondary chord.
    pub place: ChordPlace,
    /// The chord's numeral, as Harmonize writes it (ADR-30): `ii7`, `♭VI`; for a secondary
    /// chord its numeral in the key of its target (`V7` in `V7/ii`).
    pub numeral: RomanNumeral,
    /// A secondary chord's target: the numeral of the key's triad on that degree (`ii`).
    pub target: Option<RomanNumeral>,
    /// The catalog chord with these intervals (a user chord beats a built-in one), or `None`.
    pub chord_id: Option<String>,
    /// The tones, root first, each with its interval label from the root (`1 b3 5 b7`).
    pub tones: Vec<KeyTone>,
    /// Whether every tone is a degree of the key the chord was found for.
    pub diatonic: bool,
}

/// One tone of a [`KeyChord`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct KeyTone {
    /// The label from the chord's root: `1`, `b3`, `#5`, `bb7`.
    pub interval: Interval,
    pub note: Spelled,
}

impl KeyChord {
    /// The root, spelled by key.
    pub fn root(&self) -> Spelled {
        self.tones[0].note
    }

    /// The tones' pitch classes, root first.
    pub fn pitch_classes(&self) -> Vec<PitchClass> {
        self.tones
            .iter()
            .map(|tone| tone.note.name.pitch_class())
            .collect()
    }

    /// The numeral as written in the key: `ii7`, `♭VI`, `V7/ii` (a secondary chord's numeral,
    /// a slash and its target's).
    pub fn format_numeral(&self, glyphs: Glyphs) -> String {
        match self.target {
            Some(target) => format!("{}/{}", self.numeral.format(glyphs), target.format(glyphs)),
            None => self.numeral.format(glyphs),
        }
    }

    /// Whether `other` is the same chord in sound: the same root pitch class and the same
    /// intervals above it, however each is spelled.
    fn sounds_like(&self, other: &KeyChord) -> bool {
        let semitones = |chord: &KeyChord| -> Vec<u8> {
            chord.tones.iter().map(|t| t.interval.semitones()).collect()
        };
        self.root().name.pitch_class() == other.root().name.pitch_class()
            && semitones(self) == semitones(other)
    }
}

/// The key's chord on each of its seven degrees, stacked in thirds from its scale as Harmonize
/// does (ADR-30): C major's triads I ii iii IV V vi vii°, A harmonic minor's sevenths
/// imaj7 iiø7 III+maj7 iv7 V7 VImaj7 vii°7. Named from `chords`; spelled by key, so they never
/// fall back.
pub fn key_chords(key: Key, stacking: Stacking, chords: &ChordCatalog) -> Vec<KeyChord> {
    harmonize_key(key, stacking, chords)
        .into_iter()
        .filter_map(|(number, chord)| {
            let place = ChordPlace::Degree(Degree::natural(number)?);
            Some(spell(key, place, chord, None, Accidentals::Sharps))
        })
        .collect()
}

/// The chords diatonic to both keys, in `from`'s degree order: each as a chord of `from` and
/// as the same chord of `to`, with its numeral and spelling in each. C major to G major as
/// triads: I = IV, iii = vi, V = I, vi = ii. Chords are compared by sound, so keys a long way
/// round the line of fifths share chords too (B major and C♭ major share all seven, each
/// spelled in its key's own letters). Keys whose signatures are within six of each other spell every
/// pivot alike in both.
pub fn pivot_chords(
    from: Key,
    to: Key,
    stacking: Stacking,
    chords: &ChordCatalog,
) -> Vec<(KeyChord, KeyChord)> {
    let others = key_chords(to, stacking, chords);
    key_chords(from, stacking, chords)
        .into_iter()
        .filter_map(|chord| {
            let other = others.iter().find(|other| chord.sounds_like(other))?;
            Some((chord, other.clone()))
        })
        .collect()
}

/// The dominant (`V`, or `V7` for sevenths) of each degree 2 … 7 whose triad is major or
/// minor, in degree order: in C major V/ii (A), V/iii (B), V/IV (C), V/V (D), V/vi (E); vii°
/// has none, nor I (its dominant is the key's V). Each is spelled from its target's letter
/// (V7/ii is A C♯ E G in C, C E G B♭ in E♭), falling back to `fallback` past a double sharp or
/// flat. Some are diatonic as triads (V/IV is I); [`KeyChord::diatonic`] says which.
pub fn secondary_dominants(
    key: Key,
    stacking: Stacking,
    chords: &ChordCatalog,
    fallback: Accidentals,
) -> Vec<KeyChord> {
    let triads = key_chords(key, Stacking::Triads, chords);
    let major = builtin_scale(Mode::Major);
    let five = Degree::natural(5).expect("5 is a degree");
    triads
        .iter()
        .skip(1)
        .filter(|triad| triad.numeral.mark.is_none())
        .filter_map(|triad| {
            let ChordPlace::Degree(target) = triad.place else {
                return None;
            };
            // V of the target's major scale: the dominant triad or seventh, named and numbered
            // by Harmonize.
            let dominant = harmonize(major, triad.root().name, fallback, stacking, chords)
                .into_iter()
                .nth(4)?
                .chord?;
            let place = ChordPlace::Secondary {
                degree: five,
                target,
            };
            Some(spell(key, place, dominant, Some(triad.numeral), fallback))
        })
        .collect()
}

/// The chords of `key`'s parallel key in `mode` that are not diatonic to `key`, in degree
/// order, numbered and spelled as degrees of `key` raised or lowered (ADR-75): borrowed from C
/// minor into C major, i ii° ♭III iv v ♭VI ♭VII (A♭ C E♭ for ♭VI). Falls back to `fallback`
/// past a double sharp or flat. Empty if the parallel key can't be spelled.
pub fn borrowed_chords(
    key: Key,
    mode: Mode,
    stacking: Stacking,
    chords: &ChordCatalog,
    fallback: Accidentals,
) -> Vec<KeyChord> {
    let Some(parallel) = key.parallel(mode) else {
        return Vec::new();
    };
    let own = key.mode().semitones();
    let theirs = mode.semitones();
    harmonize_key(parallel, stacking, chords)
        .into_iter()
        .filter_map(|(number, chord)| {
            let index = usize::from(number) - 1;
            let shift = i8::try_from(i16::from(theirs[index]) - i16::from(own[index])).ok()?;
            let degree = Degree::new(number, Accidental::from_semitones(shift)?)?;
            let numeral = RomanNumeral {
                accidental: shift,
                ..chord.numeral
            };
            let chord = HarmonizedChord { numeral, ..chord };
            let chord = spell(key, ChordPlace::Degree(degree), chord, None, fallback);
            (!chord.diatonic).then_some(chord)
        })
        .collect()
}

/// The parallel mode chords are usually borrowed from: minor for a key with a major third
/// (major, Lydian, Mixolydian), major for the others.
pub fn borrowed_from(key: Key) -> Mode {
    if key.mode().semitones()[2] == 4 {
        Mode::Minor
    } else {
        Mode::Major
    }
}

/// The built-in scale of `mode`: the key's chords don't change with the user's catalog.
fn builtin_scale(mode: Mode) -> &'static crate::scales::Scale {
    ScaleCatalog::builtin()
        .get(mode.scale_id())
        .expect("every mode's scale is built in")
}

/// Harmonize's chord on each degree of `key`, with the degree number.
fn harmonize_key(
    key: Key,
    stacking: Stacking,
    chords: &ChordCatalog,
) -> Vec<(u8, HarmonizedChord)> {
    harmonize(
        builtin_scale(key.mode()),
        key.tonic(),
        Accidentals::Sharps,
        stacking,
        chords,
    )
    .into_iter()
    .filter_map(|degree| Some((degree.degree, degree.chord?)))
    .collect()
}

/// `chord` at `place` in `key`, its tones respelled by key.
fn spell(
    key: Key,
    place: ChordPlace,
    chord: HarmonizedChord,
    target: Option<RomanNumeral>,
    fallback: Accidentals,
) -> KeyChord {
    let intervals: Vec<Interval> = chord.tones.iter().map(|tone| tone.interval).collect();
    let tones: Vec<KeyTone> = key
        .chord(place, &intervals, fallback)
        .into_iter()
        .zip(intervals)
        .map(|(note, interval)| KeyTone { interval, note })
        .collect();
    let diatonic = tones
        .iter()
        .all(|tone| key.degree_of(tone.note.name.pitch_class()).is_some());
    KeyChord {
        place,
        numeral: chord.numeral,
        target,
        chord_id: chord.chord_id,
        tones,
        diatonic,
    }
}
