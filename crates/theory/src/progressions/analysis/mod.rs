//! Harmonic analysis of a progression (SPEC §4.5, ADR-71, ADR-80).
//!
//! For each chord, [`analyze`] gives its **function** in the key (tonic, subdominant, dominant
//! or none), **why it is outside the key** if it is (a secondary chord, borrowed from a
//! parallel mode, a tritone substitute, or other chromatic) and the **place** it was analysed
//! at, so D7 typed as a symbol in C major comes back as `V7/V`. Across chords it finds
//! **cadences and patterns** with the chords and bars they span ([`Pattern`]). For chords typed
//! as symbols without a key, [`keys_that_fit`] ranks the major and minor keys by how many of
//! them are diatonic.
//!
//! Everything is decided by the chords' sounds (root, catalog intervals and bass as pitch
//! classes) and their places in the key, by the rules documented on each item. Nothing is
//! spelled here: places and degrees are given, the caller names them by key (ADR-75).
//!
//! Files: chord analysis (this file), cadences and patterns (`patterns`), keys that fit
//! (`fit`).

mod fit;
mod patterns;

#[cfg(test)]
mod tests;

pub use fit::{DEFAULT_KEY_LIMIT, KeyFit, keys_that_fit};
pub use patterns::{Pattern, PatternKind};

use super::{Progression, ProgressionChord};
use crate::chords::ChordCatalog;
use crate::notes::{Accidentals, ChordPlace, Degree, Key, Mode, PitchClass};

/// The function of a chord in its key: rest (tonic), departure (subdominant) or tension that
/// wants to resolve (dominant).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum HarmonicFunction {
    Tonic,
    Subdominant,
    Dominant,
}

impl HarmonicFunction {
    /// The function of a chord on `degree` of a key (the key's own degrees, ADR-76):
    ///
    /// - `1`, `3` and `6` are tonic (I, iii, vi; i, III, VI in minor);
    /// - `2` and `4` are subdominant (ii, IV);
    /// - `5` and `7` are dominant (V, vii°; the subtonic VII in minor too);
    /// - a lowered `2`, `6` or `7` is subdominant: the Neapolitan ♭II and the borrowed ♭VI and
    ///   ♭VII are predominants (so is the backdoor ♭VII7; the backdoor pattern says where it
    ///   goes). Other raised or lowered degrees keep their number's function (♭III is tonic).
    pub fn of_degree(degree: Degree) -> Self {
        let lowered = degree.accidental().semitones() < 0;
        match degree.number() {
            2 | 6 | 7 if lowered => Self::Subdominant,
            1 | 3 | 6 => Self::Tonic,
            2 | 4 => Self::Subdominant,
            _ => Self::Dominant,
        }
    }

    /// `tonic`, `subdominant`, `dominant`.
    pub fn id(self) -> &'static str {
        match self {
            Self::Tonic => "tonic",
            Self::Subdominant => "subdominant",
            Self::Dominant => "dominant",
        }
    }

    /// The letter on a chord card: `T`, `S`, `D`.
    pub fn letter(self) -> char {
        match self {
            Self::Tonic => 'T',
            Self::Subdominant => 'S',
            Self::Dominant => 'D',
        }
    }
}

/// Why a chord is outside the key: one of its notes (a chord tone or the slash bass) is not a
/// degree of the key.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Outside {
    /// A secondary chord: its [`ChordAnalysis::place`] is [`ChordPlace::Secondary`], which
    /// names the degree and the target. Degree `5` (V/x) and `7` (vii°/x) are secondary
    /// dominants; `2` is the ii of a secondary ii–V.
    Secondary,
    /// Borrowed from the parallel key in `mode` (C minor's ♭VI in C major): every note is in
    /// that mode's scale on the same tonic.
    Borrowed { mode: Mode },
    /// A tritone substitute: its place is [`ChordPlace::TritoneSubstitute`], which names the
    /// target.
    TritoneSubstitute,
    /// Chromatic, and none of the above.
    Chromatic,
}

impl Outside {
    /// `secondary`, `borrowed`, `tritone-substitute`, `chromatic`.
    pub fn id(self) -> &'static str {
        match self {
            Self::Secondary => "secondary",
            Self::Borrowed { .. } => "borrowed",
            Self::TritoneSubstitute => "tritone-substitute",
            Self::Chromatic => "chromatic",
        }
    }
}

/// What one chord of a progression is in its key.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct ChordAnalysis {
    /// Where the analysis puts the chord: its own place, except that a chord on a degree that
    /// is heard as a secondary chord or a tritone substitute is placed as one (D7 in C major is
    /// the 5 of 5, `V7/V`; D♭7 before C is the tritone substitute for 1).
    pub place: ChordPlace,
    /// The function in the key ([`HarmonicFunction::of_degree`]); for a secondary chord or a
    /// tritone substitute, the function it has towards its target (V/vi and subV7 are
    /// dominant, ii/V subdominant). `None` for a chromatic chord.
    pub function: Option<HarmonicFunction>,
    /// Why the chord is outside the key; `None` if all its notes are in it.
    pub outside: Option<Outside>,
}

impl ChordAnalysis {
    /// The degree a secondary chord or tritone substitute leads to: `6` for V7/vi.
    pub fn target(&self) -> Option<Degree> {
        match self.place {
            ChordPlace::Degree(_) => None,
            ChordPlace::Secondary { target, .. } | ChordPlace::TritoneSubstitute { target } => {
                Some(target)
            }
        }
    }

    /// Whether the chord is a secondary dominant: the 5 or the 7 of its target (V/x, vii°/x).
    pub fn is_secondary_dominant(&self) -> bool {
        matches!(self.place, ChordPlace::Secondary { degree, .. } if matches!(degree.number(), 5 | 7))
    }
}

/// The analysis of a whole progression: one [`ChordAnalysis`] per chord, in order, and the
/// cadences and patterns found, ordered by first chord, then by length (shortest first).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Analysis {
    pub chords: Vec<ChordAnalysis>,
    pub patterns: Vec<Pattern>,
}

/// The harmonic analysis of `progression` in its key: each chord ([`analyze_chord`], with the
/// chord after it as context) and the cadences and patterns ([`PatternKind`]). Chord ids are
/// looked up in `catalog`; a chord it doesn't have counts as its root (and bass) alone.
pub fn analyze(progression: &Progression, catalog: &ChordCatalog) -> Analysis {
    let key = progression.key;
    let sounds: Vec<Sound> = progression
        .chords
        .iter()
        .map(|chord| Sound::of(chord, key, catalog))
        .collect();
    let chords: Vec<ChordAnalysis> = sounds
        .iter()
        .enumerate()
        .map(|(index, sound)| classify(key, sound, sounds.get(index + 1)))
        .collect();
    let patterns = patterns::find(progression, &sounds, &chords);
    Analysis { chords, patterns }
}

/// The analysis of `chord` in `key`, with `next`, the chord after it, as context (a secondary
/// dominant that resolves, a tritone substitute, the ii of a ii–V need it). The rules, in
/// order:
///
/// 1. A chord at a secondary place (`V7/vi`) or a tritone substitute's place stays there; it
///    is outside the key if a note is.
/// 2. A chord on a degree whose notes are all in the key is diatonic: its function is its
///    degree's.
/// 3. Otherwise, by sound, the first that fits:
///    1. **Tritone substitute:** a dominant seventh chord (major 3rd and minor 7th) whose
///       root is a semitone above the next chord's, which is on a degree of the key.
///    2. **Secondary dominant that resolves:** a dominant chord (a major 3rd and no major 7th)
///       a 5th above, or a diminished chord (minor 3rd, diminished 5th) a semitone below, the
///       next chord's root, which is degree 2 … 7 of the key with a major or minor triad.
///    3. **ii of a secondary ii–V:** a chord with a minor 3rd a 5th above the next chord, which
///       is a secondary dominant by the rule above (resolving or not).
///    4. **Borrowed:** every note is in the scale of a parallel mode, tried in a fixed order
///       ([`borrowing_modes`]).
///    5. **Secondary dominant** as in 3.2, without resolving (D7 in C major is V7/V wherever
///       it goes).
///    6. **Chromatic**, with no function.
pub fn analyze_chord(
    key: Key,
    chord: &ProgressionChord,
    next: Option<&ProgressionChord>,
    catalog: &ChordCatalog,
) -> ChordAnalysis {
    let next = next.map(|next| Sound::of(next, key, catalog));
    classify(key, &Sound::of(chord, key, catalog), next.as_ref())
}

/// The parallel modes a chord outside `key` may be borrowed from, in the order they are
/// tried. For a key with a major 3rd (major, Lydian, Mixolydian): natural minor, harmonic
/// minor, Dorian, Phrygian, Mixolydian, major, melodic minor. For one with a minor 3rd: harmonic
/// minor, Dorian, major, natural minor, Phrygian, melodic minor, Mixolydian. The key's own mode
/// is left out. So in C major F minor and A♭ are from C minor, D♭ from C Phrygian, B°7 from C
/// harmonic minor; in A minor E7 is from A harmonic minor, D major from A Dorian, a closing A
/// major from A major. Lydian and Locrian are never sources: a ♯4 or ♭5 chord is more often a
/// secondary dominant or chromatic.
pub fn borrowing_modes(key: Key) -> Vec<Mode> {
    let order: [Mode; 7] = if key.mode().semitones()[2] == 4 {
        [
            Mode::Minor,
            Mode::HarmonicMinor,
            Mode::Dorian,
            Mode::Phrygian,
            Mode::Mixolydian,
            Mode::Major,
            Mode::MelodicMinor,
        ]
    } else {
        [
            Mode::HarmonicMinor,
            Mode::Dorian,
            Mode::Major,
            Mode::Minor,
            Mode::Phrygian,
            Mode::MelodicMinor,
            Mode::Mixolydian,
        ]
    };
    order
        .into_iter()
        .filter(|&mode| mode != key.mode())
        .collect()
}

/// A chord as heard: root, intervals and bass as pitch classes, with its place in the key.
#[derive(Debug, Clone, Copy)]
pub(in crate::progressions) struct Sound {
    pub(in crate::progressions) place: ChordPlace,
    pub(in crate::progressions) root: PitchClass,
    /// Bit `n` set for a chord tone `n` semitones above the root (within the octave).
    pub(in crate::progressions) intervals: u16,
    pub(in crate::progressions) bass: Option<PitchClass>,
}

impl Sound {
    pub(in crate::progressions) fn of(
        chord: &ProgressionChord,
        key: Key,
        catalog: &ChordCatalog,
    ) -> Self {
        let root = chord.root_name(key, Accidentals::Sharps).name.pitch_class();
        let intervals = catalog.get(&chord.chord_id).map_or(1, |found| {
            found
                .formula()
                .semitones()
                .fold(0u16, |mask, semitones| mask | 1 << (semitones % 12))
        });
        Self {
            place: chord.place(key),
            root,
            intervals,
            bass: chord
                .bass_name(key, Accidentals::Sharps)
                .map(|bass| bass.name.pitch_class()),
        }
    }

    pub(in crate::progressions) fn has(&self, semitones: u8) -> bool {
        self.intervals & 1 << semitones != 0
    }

    pub(in crate::progressions) fn major_third(&self) -> bool {
        self.has(4)
    }

    pub(in crate::progressions) fn minor_third(&self) -> bool {
        self.has(3) && !self.has(4)
    }

    /// A major 3rd and no major 7th: a major triad or a dominant chord (7, 9, 13, altered).
    pub(in crate::progressions) fn dominant(&self) -> bool {
        self.has(4) && !self.has(11)
    }

    /// A major 3rd and a minor 7th.
    fn dominant_seventh(&self) -> bool {
        self.has(4) && self.has(10)
    }

    /// A minor 3rd and a diminished 5th: diminished, diminished 7th, half-diminished.
    pub(in crate::progressions) fn diminished(&self) -> bool {
        self.minor_third() && self.has(6) && !self.has(7)
    }

    /// Whether the root is `semitones` above the tonic of `key`.
    fn root_at(&self, key: Key, semitones: i32) -> bool {
        self.root == key.tonic().pitch_class().transpose(semitones)
    }

    /// Whether every note (chord tones and bass) is in the scale of `mode` on `tonic`.
    pub(in crate::progressions) fn fits(&self, tonic: PitchClass, mode: Mode) -> bool {
        let scale = mode.semitones();
        let in_scale = |pc: PitchClass| scale.contains(&tonic.interval_to(pc).semitones());
        (0..12u8)
            .filter(|&semitones| self.has(semitones))
            .map(|semitones| self.root.transpose(i32::from(semitones)))
            .chain(self.bass)
            .all(in_scale)
    }
}

fn classify(key: Key, sound: &Sound, next: Option<&Sound>) -> ChordAnalysis {
    let diatonic = sound.fits(key.tonic().pitch_class(), key.mode());
    let outside = |reason: Outside| (!diatonic).then_some(reason);
    match sound.place {
        ChordPlace::Secondary { degree, .. } => ChordAnalysis {
            place: sound.place,
            function: Some(HarmonicFunction::of_degree(degree)),
            outside: outside(Outside::Secondary),
        },
        ChordPlace::TritoneSubstitute { .. } => ChordAnalysis {
            place: sound.place,
            function: Some(HarmonicFunction::Dominant),
            outside: outside(Outside::TritoneSubstitute),
        },
        ChordPlace::Degree(degree) if diatonic => ChordAnalysis {
            place: sound.place,
            function: Some(HarmonicFunction::of_degree(degree)),
            outside: None,
        },
        ChordPlace::Degree(degree) => by_sound(key, sound, degree, next),
    }
}

/// Rule 3 of [`analyze_chord`]: a chord on `degree` with a note outside the key.
fn by_sound(key: Key, sound: &Sound, degree: Degree, next: Option<&Sound>) -> ChordAnalysis {
    let resolves_to = |pc: PitchClass| next.is_some_and(|next| next.root == pc);
    let secondary = |place: ChordPlace| ChordAnalysis {
        place,
        function: Some(match place {
            ChordPlace::Secondary { degree, .. } => HarmonicFunction::of_degree(degree),
            _ => HarmonicFunction::Dominant,
        }),
        outside: Some(match place {
            ChordPlace::TritoneSubstitute { .. } => Outside::TritoneSubstitute,
            _ => Outside::Secondary,
        }),
    };

    let below = sound.root.transpose(-1);
    if sound.dominant_seventh()
        && resolves_to(below)
        && let Some(number) = key.degree_of(below)
    {
        let target = Degree::natural(number).expect("a key's degree is 1 … 7");
        return secondary(ChordPlace::TritoneSubstitute { target });
    }

    let dominant = secondary_dominant(key, sound);
    if let Some((place, target)) = dominant
        && resolves_to(target)
    {
        return secondary(place);
    }

    if sound.minor_third()
        && let Some(next) = next
        && next.root == sound.root.transpose(5)
        && let Some((ChordPlace::Secondary { target, .. }, _)) = secondary_dominant(key, next)
    {
        let two = Degree::natural(2).expect("2 is a degree");
        return secondary(ChordPlace::Secondary {
            degree: two,
            target,
        });
    }

    let tonic = key.tonic().pitch_class();
    if let Some(mode) = borrowing_modes(key)
        .into_iter()
        .find(|&mode| sound.fits(tonic, mode))
    {
        return ChordAnalysis {
            place: sound.place,
            function: Some(HarmonicFunction::of_degree(degree)),
            outside: Some(Outside::Borrowed { mode }),
        };
    }

    if let Some((place, _)) = dominant {
        return secondary(place);
    }

    ChordAnalysis {
        place: sound.place,
        function: None,
        outside: Some(Outside::Chromatic),
    }
}

/// The secondary-dominant place of `sound` in `key`, with its target's root: a dominant chord
/// a 5th above, or a diminished chord a semitone below, degree 2 … 7 of the key where the
/// key's triad is major or minor (the tonic's dominant is the key's own V, and vii° has none).
/// A chord already placed as a secondary dominant keeps its place.
fn secondary_dominant(key: Key, sound: &Sound) -> Option<(ChordPlace, PitchClass)> {
    if let ChordPlace::Secondary { degree, target } = sound.place
        && matches!(degree.number(), 5 | 7)
    {
        let root = key.degree(target, Accidentals::Sharps).name.pitch_class();
        return Some((sound.place, root));
    }
    let (number, root) = if sound.dominant() {
        (5, sound.root.transpose(5))
    } else if sound.diminished() {
        (7, sound.root.transpose(1))
    } else {
        return None;
    };
    let target = key
        .degree_of(root)
        .filter(|&n| n >= 2 && has_triad(key.mode(), n))?;
    let place = ChordPlace::Secondary {
        degree: Degree::natural(number)?,
        target: Degree::natural(target)?,
    };
    Some((place, root))
}

/// Whether the triad on degree `number` of `mode` is major or minor (a perfect 5th).
fn has_triad(mode: Mode, number: u8) -> bool {
    let scale = mode.semitones();
    let index = usize::from(number) - 1;
    let above = |steps: usize| (scale[(index + steps) % 7] + 12 - scale[index]) % 12;
    matches!(above(2), 3 | 4) && above(4) == 7
}
