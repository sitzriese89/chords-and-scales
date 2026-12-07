//! Cadences and patterns across the chords of a progression.

use std::ops::RangeInclusive;

use super::{ChordAnalysis, Sound};
use crate::notes::{Accidentals, Degree, Key, PitchClass};
use crate::numerals::root_degree;
use crate::progressions::{Progression, degree_of_name};

/// A cadence or a pattern, by the chords' roots and qualities ([`Pattern`]). "V" is a chord
/// with a major 3rd on the 5th above the tonic (V, V7, V9; not Vsus4), "vii°" a
/// diminished or half-diminished chord a semitone below it, "I" any chord on the tonic.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum PatternKind {
    /// V → I or vii° → I.
    AuthenticCadence,
    /// IV → I (iv → i in a minor key): a chord with a 3rd on the 4th above the tonic, then a
    /// chord on the tonic.
    PlagalCadence,
    /// iv → I: a minor iv to a tonic chord with a major 3rd.
    MinorPlagalCadence,
    /// A phrase that ends on V: a V that is the last chord, or that ends a four-bar phrase
    /// (bar 4, 8, …) and isn't followed by a chord on the tonic or the 6th degree. It spans the V and the chord
    /// before it with another root.
    HalfCadence,
    /// V → a chord on the 6th degree (vi, ♭VI; VI in minor).
    DeceptiveCadence,
    /// ii–V not followed by its target: a chord with a minor 3rd (m7, ø7) a 5th above a
    /// dominant chord (major 3rd, no major 7th). On any degree, so ii/vi–V/vi is one too.
    TwoFive,
    /// ii–V–I: a [`PatternKind::TwoFive`] followed by a chord on the target, a 5th below the V.
    TwoFiveOne,
    /// V/x → x: a secondary dominant ([`ChordAnalysis::is_secondary_dominant`]) followed by a
    /// chord on its target (any quality, so chains like E7 A7 D7 G7 are one each).
    SecondaryResolution,
    /// ♭VII7 → I, from iv when it comes first (iv–♭VII7–I): a dominant seventh chord a whole
    /// tone below the tonic, then a chord on the tonic. iv–♭VII7 is not also listed as a ii–V
    /// (of ♭III): it goes to I.
    Backdoor,
}

impl PatternKind {
    /// `authentic`, `plagal`, `minor-plagal`, `half`, `deceptive`, `two-five`, `two-five-one`,
    /// `secondary-resolution`, `backdoor`.
    pub fn id(self) -> &'static str {
        match self {
            Self::AuthenticCadence => "authentic",
            Self::PlagalCadence => "plagal",
            Self::MinorPlagalCadence => "minor-plagal",
            Self::HalfCadence => "half",
            Self::DeceptiveCadence => "deceptive",
            Self::TwoFive => "two-five",
            Self::TwoFiveOne => "two-five-one",
            Self::SecondaryResolution => "secondary-resolution",
            Self::Backdoor => "backdoor",
        }
    }

    /// Whether this is one of the cadences (authentic, plagal, minor plagal, half, deceptive).
    pub fn is_cadence(self) -> bool {
        matches!(
            self,
            Self::AuthenticCadence
                | Self::PlagalCadence
                | Self::MinorPlagalCadence
                | Self::HalfCadence
                | Self::DeceptiveCadence
        )
    }
}

/// A cadence or pattern found in a progression, with what it spans: a bracket under the bars.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Pattern {
    pub kind: PatternKind,
    /// The degree it arrives at, or points to if it doesn't arrive: `1` for an authentic
    /// cadence, `5` for a half cadence, `6` for V/vi → vi, the target of a ii–V.
    pub target: Degree,
    /// The chords it spans, from 0, both ends included.
    pub chords: RangeInclusive<usize>,
    /// The bars those chords touch, from 0, both ends included.
    pub bars: RangeInclusive<u32>,
}

/// The patterns of `progression`, whose chords sound as `sounds` and were analysed as
/// `chords`.
pub(super) fn find(
    progression: &Progression,
    sounds: &[Sound],
    chords: &[ChordAnalysis],
) -> Vec<Pattern> {
    let key = progression.key;
    let starts = progression.starts();
    let bar = u32::from(progression.time.beats());
    let end = |index: usize| starts[index] + u32::from(progression.chords[index].beats);
    let pattern = |kind, target, first: usize, last: usize| Pattern {
        kind,
        target,
        chords: first..=last,
        bars: starts[first] / bar..=(end(last) - 1) / bar,
    };
    let degree = |pitch_class: PitchClass| degree_at_pitch(key, pitch_class);
    let natural = |number| Degree::natural(number).expect("1 … 7 are degrees");
    let on_tonic = |sound: &Sound| sound.root_at(key, 0);
    let five = |sound: &Sound| sound.root_at(key, 7) && sound.major_third();
    let leading = |sound: &Sound| sound.root_at(key, 11) && sound.diminished();

    let mut found = Vec::new();
    for (index, pair) in sounds.windows(2).enumerate() {
        let (first, second) = (&pair[0], &pair[1]);
        let next = index + 1;
        if (five(first) || leading(first)) && on_tonic(second) {
            found.push(pattern(
                PatternKind::AuthenticCadence,
                Degree::TONIC,
                index,
                next,
            ));
        }
        if first.root_at(key, 5) && (first.major_third() || first.minor_third()) && on_tonic(second)
        {
            let kind = if first.minor_third() && second.major_third() {
                PatternKind::MinorPlagalCadence
            } else {
                PatternKind::PlagalCadence
            };
            found.push(pattern(kind, Degree::TONIC, index, next));
        }
        let landing = root_degree(second.place, key.mode());
        if five(first) && landing.number() == 6 {
            found.push(pattern(PatternKind::DeceptiveCadence, landing, index, next));
        }
        let third = sounds.get(next + 1);
        let backdoor = |sound: &Sound, then: Option<&Sound>| {
            sound.root_at(key, 10) && sound.dominant_seventh() && then.is_some_and(on_tonic)
        };
        if first.minor_third() && second.dominant() && first.root == second.root.transpose(7) {
            let target = second.root.transpose(5);
            if third.is_some_and(|third| third.root == target) {
                found.push(pattern(
                    PatternKind::TwoFiveOne,
                    degree(target),
                    index,
                    next + 1,
                ));
            } else if !backdoor(second, third) {
                found.push(pattern(PatternKind::TwoFive, degree(target), index, next));
            }
        }
        if chords[index].is_secondary_dominant()
            && let Some(target) = chords[index].target()
            && second.root == key.degree(target, Accidentals::Sharps).name.pitch_class()
        {
            found.push(pattern(
                PatternKind::SecondaryResolution,
                target,
                index,
                next,
            ));
        }
        if backdoor(first, Some(second)) {
            let start = match index.checked_sub(1).map(|before| &sounds[before]) {
                Some(before) if before.root_at(key, 5) && before.minor_third() => index - 1,
                _ => index,
            };
            found.push(pattern(PatternKind::Backdoor, Degree::TONIC, start, next));
        }
    }

    let phrase = 4 * bar;
    for (index, sound) in sounds.iter().enumerate().skip(1) {
        let last = index + 1 == sounds.len();
        // A V that runs into I or vi is an authentic or deceptive cadence, not a half one.
        let phrase_end = end(index) % phrase == 0
            && sounds.get(index + 1).is_some_and(|next| {
                !on_tonic(next) && root_degree(next.place, key.mode()).number() != 6
            });
        if !five(sound) || !(last || phrase_end) {
            continue;
        }
        if let Some(start) = (0..index).rev().find(|&i| sounds[i].root != sound.root) {
            found.push(pattern(PatternKind::HalfCadence, natural(5), start, index));
        }
    }

    found.sort_by_key(|pattern| (*pattern.chords.start(), *pattern.chords.end()));
    found
}

/// The degree of `pitch_class` in `key`, named as the key names it (a chromatic note as ♭2 ♭3
/// ♯4 ♭6 ♭7 in major, ADR-75).
fn degree_at_pitch(key: Key, pitch_class: PitchClass) -> Degree {
    degree_of_name(key, key.spell(pitch_class, Accidentals::Sharps).name)
}
