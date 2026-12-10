//! Suggestions for a chord of a progression (SPEC §4.5, ADR-71, ADR-81): what can replace it
//! ([`substitutes`]), what tends to follow it ([`next_chords`]) and which scales to play over it
//! ([`chord_scales`]).
//!
//! The chord is taken as the harmonic analysis reads it in its place in the progression
//! ([`analyze_chord`], with the chord after it as context), so D7 typed in C major is matched
//! as V7/V. Which substitutes and next chords there are is data, the rules of
//! `crates/theory/data/progression-rules.toml` (ADR-5); the cadences and patterns they make are
//! found by the analysis ([`PatternKind`]), not written in the rules. Chord-scales come from the
//! scale finder (ADR-31): the catalog scales on the chord's root that hold all its notes,
//! ranked by how well they fit the key.
//!
//! Everything is decided by pitch classes and places, so the suggestions are the same in every
//! key. Suggested chords are progression chords placed where the analysis hears them (D♭7 before
//! C is `subV7`); the caller names them by key (ADR-75).

mod rules;

#[cfg(test)]
mod tests;

use self::rules::{
    ChordIdRule, ChordRule, Conditions, PlaceKind, Quality, RootRule, TargetCondition, Third,
    builtin_rules,
};
use super::analysis::Sound;
use super::{
    ChordAnalysis, ChordRoot, Outside, PatternKind, Progression, ProgressionChord, analyze,
    analyze_chord, degree_of_name,
};
use crate::chords::ChordCatalog;
use crate::harmonize::Stacking;
use crate::keys::{KeyChord, key_chords};
use crate::lookup::{NoteSet, ScaleSearch, find_scales};
use crate::notes::{
    Accidental, Accidentals, ChordPlace, Interval, Key, Mode, NoteName, PitchClass, Spelling,
};
use crate::scales::{Scale, ScaleCatalog};

/// How many chord-scales callers get when they have no preference.
pub const DEFAULT_CHORD_SCALE_LIMIT: usize = 6;

/// Why a chord can replace another.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum SubstituteKind {
    /// A dominant 7th a tritone away, for a dominant (D♭7 for G7).
    Tritone,
    /// A chord of the key with the same function that shares notes (iii or vi for I).
    SameFunction,
    /// The relative minor of a major chord or the relative major of a minor one.
    Relative,
    /// A dominant split into ii–V of its target (Dm7 G7 for G7).
    TwoFive,
    /// iv or ♭VII7 instead of V.
    Backdoor,
    /// The dominant with altered tones (G7alt, G7♭9).
    Altered,
}

impl SubstituteKind {
    pub const ALL: [SubstituteKind; 6] = [
        Self::Tritone,
        Self::SameFunction,
        Self::Relative,
        Self::TwoFive,
        Self::Backdoor,
        Self::Altered,
    ];

    /// `tritone`, `same-function`, `relative`, `two-five`, `backdoor`, `altered`.
    pub fn id(self) -> &'static str {
        match self {
            Self::Tritone => "tritone",
            Self::SameFunction => "same-function",
            Self::Relative => "relative",
            Self::TwoFive => "two-five",
            Self::Backdoor => "backdoor",
            Self::Altered => "altered",
        }
    }

    /// The kind with this id ([`SubstituteKind::id`]).
    pub fn from_id(id: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|kind| kind.id() == id)
    }
}

/// A suggested chord: placed where the analysis hears it, with that analysis.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SuggestedChord {
    /// The chord, its root at the analysed place (`ChordRoot::Place`), no bass, no shape.
    pub chord: ProgressionChord,
    pub analysis: ChordAnalysis,
}

/// What can replace a chord: a [`substitutes`] result.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Substitute {
    pub kind: SubstituteKind,
    /// Why, from the rules.
    pub reason: String,
    /// A mood tag of the tag rules, if the rule gives one.
    pub tag: Option<String>,
    /// The chord, or chords, in order; together they last as long as the one they replace.
    pub chords: Vec<SuggestedChord>,
    /// The cadences and patterns the progression has with the substitute in place that take
    /// in one of its chords (a ii–V–I for a split into ii–V), in the analysis's order.
    pub patterns: Vec<PatternKind>,
}

/// What can follow a chord: a [`next_chords`] result.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NextChord {
    /// The chord, as long as the one it follows.
    pub chord: SuggestedChord,
    /// Why, from the rules.
    pub reason: String,
    /// A mood tag of the tag rules, if the rule gives one.
    pub tag: Option<String>,
    /// The cadences and patterns that end on this chord after the progression up to the one it
    /// follows (an authentic cadence after V), in the analysis's order.
    pub patterns: Vec<PatternKind>,
}

/// A scale to play over a chord: a [`chord_scales`] result.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ChordScale<'a> {
    pub scale: &'a Scale,
    /// The chord's root, spelled by key: the scale's root.
    pub root: NoteName,
    /// The scale's notes from the root, each named from the root's letter by its interval.
    pub notes: Vec<NoteName>,
    /// The notes of `notes` that are not in the key.
    pub outside: Vec<NoteName>,
}

/// What can replace chord `index` of `progression`, in the order of the rules: tritone
/// substitutes, relative major or minor, chords of the same function, a split into ii–V,
/// backdoor chords and altered dominants, as the rules give them. A rule whose chords sound
/// like the original, or like an earlier suggestion, gives nothing; so does a split into two
/// chords of a chord one beat long. Empty if there is no chord `index`.
///
/// Each substitute chord is analysed with the chord after it as context: the next substitute
/// chord, then the original's next chord, except that a chord that resolves as a dominant (V,
/// V/x, subV) is followed by its target, so a tritone substitute reads as `subV7` even at the
/// end. Its patterns are found in the whole progression with the substitute in place.
pub fn substitutes(
    progression: &Progression,
    index: usize,
    catalog: &ChordCatalog,
) -> Vec<Substitute> {
    let Some(context) = Context::new(progression, index, catalog) else {
        return Vec::new();
    };
    let rules = builtin_rules();
    let after = context.after();
    let original = [(context.sound.root, context.chord.chord_id.clone())];
    let mut seen = vec![original.to_vec()];
    let mut found = Vec::new();
    for rule in rules.substitutes.iter() {
        if !context.matches(&rule.when) {
            continue;
        }
        let count = rule.chords.len() as u16;
        let beats = context.chord.beats;
        if beats < count {
            continue;
        }
        let each = beats / count;
        let chords: Option<Vec<ProgressionChord>> = rule
            .chords
            .iter()
            .enumerate()
            .map(|(position, chord)| {
                let last = position + 1 == rule.chords.len();
                let length = if last {
                    beats - each * (count - 1)
                } else {
                    each
                };
                context.make(chord, length)
            })
            .collect();
        let Some(chords) = chords else {
            continue;
        };
        let sounds: Vec<(PitchClass, String)> = chords
            .iter()
            .map(|chord| (context.root_of(chord), chord.chord_id.clone()))
            .collect();
        if seen.contains(&sounds) {
            continue;
        }
        seen.push(sounds);
        let suggested = chords
            .iter()
            .enumerate()
            .map(|(position, chord)| {
                let next = chords.get(position + 1).or(after.as_ref());
                let analysis = analyze_chord(context.key, chord, next, catalog);
                SuggestedChord {
                    chord: placed(chord, analysis.place),
                    analysis,
                }
            })
            .collect();
        found.push(Substitute {
            kind: rule.kind,
            reason: rule.reason.clone(),
            tag: rule.tag.clone(),
            chords: suggested,
            patterns: context.patterns_with(&chords),
        });
    }
    found
}

/// `chord` with its root at `place`.
fn placed(chord: &ProgressionChord, place: ChordPlace) -> ProgressionChord {
    ProgressionChord {
        root: ChordRoot::Place(place),
        ..chord.clone()
    }
}

/// What tends to follow chord `index` of `progression`, in the order of the rules: the target
/// of a dominant, the deceptive 6th degree, and common moves by degree and function, each as
/// long as chord `index`. A rule whose chord sounds like chord `index`, or like an earlier
/// suggestion, gives nothing. Empty if there is no chord `index`.
///
/// Each next chord is analysed with no chord after it; its patterns are the ones that end on
/// it when it follows the progression up to chord `index` (later chords left out).
pub fn next_chords(
    progression: &Progression,
    index: usize,
    catalog: &ChordCatalog,
) -> Vec<NextChord> {
    let Some(context) = Context::new(progression, index, catalog) else {
        return Vec::new();
    };
    let mut seen = vec![(context.sound.root, context.chord.chord_id.clone())];
    let mut found = Vec::new();
    for rule in builtin_rules().next.iter() {
        if !context.matches(&rule.when) {
            continue;
        }
        let Some(chord) = context.make(&rule.chord, context.chord.beats) else {
            continue;
        };
        let sound = (context.root_of(&chord), chord.chord_id.clone());
        if seen.contains(&sound) {
            continue;
        }
        seen.push(sound);
        let analysis = analyze_chord(context.key, &chord, None, catalog);
        found.push(NextChord {
            patterns: context.patterns_after(&chord),
            chord: SuggestedChord {
                chord: placed(&chord, analysis.place),
                analysis,
            },
            reason: rule.reason.clone(),
            tag: rule.tag.clone(),
        });
    }
    found
}

/// The scales to play over chord `index` of `progression`, best first, at most `limit`: the
/// scales of `scales` on the chord's root that hold all its notes (and its bass), from the
/// scale finder. Scales the rules name for the chord come first, in their order (Lydian
/// dominant for a tritone substitute); the others are ranked by how well they fit the scale the
/// chord comes from (the key's, or for a borrowed chord its mode's on the same tonic), with the
/// chord's notes in place of the notes on their letters: fewest notes outside it,
/// then fewest of its notes left out, then the finder's order. So V7 gets Mixolydian, V7/V
/// Mixolydian, V7/vi Phrygian dominant, V7/ii Mixolydian ♭6, IVmaj7 Lydian, iv in major Dorian.
/// Names that can't be spelled from the root fall back to `fallback`. Empty if there is no
/// chord `index`.
pub fn chord_scales<'a>(
    progression: &Progression,
    index: usize,
    chords: &ChordCatalog,
    scales: &'a ScaleCatalog,
    fallback: Accidentals,
    limit: usize,
) -> Vec<ChordScale<'a>> {
    let Some(context) = Context::new(progression, index, chords) else {
        return Vec::new();
    };
    let key = context.key;
    let sound = &context.sound;
    let mask = |pitch_classes: &mut dyn Iterator<Item = PitchClass>| {
        pitch_classes.fold(0u16, |mask, pc| mask | 1 << pc.value())
    };
    let source = match context.analysis.outside {
        Some(Outside::Borrowed { mode }) => mode,
        _ => key.mode(),
    };
    let fit = mask(&mut fitted(&context, source).into_iter());
    let tones = (0..12u8)
        .filter(|&semitones| sound.has(semitones))
        .map(|semitones| sound.root.transpose(i32::from(semitones)))
        .chain(sound.bass);
    let notes = NoteSet::new(tones, Some(sound.root));
    let preferred: Vec<&str> = builtin_rules()
        .scales
        .iter()
        .filter(|rule| context.matches(&rule.when))
        .flat_map(|rule| rule.scales.iter().map(String::as_str))
        .collect();
    let search = ScaleSearch {
        max_missing: 0,
        limit: usize::MAX,
    };
    let mut found: Vec<(&Scale, usize, u32, u32)> = find_scales(scales, &notes, fallback, search)
        .into_iter()
        .filter(|found| found.root.pitch_class() == sound.root)
        .map(|found| {
            let set = mask(&mut found.scale.formula().pitch_classes(sound.root));
            let rank = preferred
                .iter()
                .position(|&id| id == found.scale.id())
                .unwrap_or(usize::MAX);
            (
                found.scale,
                rank,
                (set & !fit).count_ones(),
                (fit & !set).count_ones(),
            )
        })
        .collect();
    found.sort_by_key(|&(_, rank, outside, lacking)| (rank, outside, lacking));

    let root = context.chord.root_name(key, fallback).name;
    let spelling = Spelling::new(fallback);
    found
        .into_iter()
        .take(limit)
        .map(|(scale, ..)| {
            let notes: Vec<NoteName> = scale
                .formula()
                .intervals()
                .iter()
                .map(|&interval| {
                    root.up(interval)
                        .unwrap_or_else(|| spelling.spell(root.pitch_class().up(interval)))
                })
                .collect();
            let outside = notes
                .iter()
                .copied()
                .filter(|name| key.degree_of(name.pitch_class()).is_none())
                .collect();
            ChordScale {
                scale,
                root,
                notes,
                outside,
            }
        })
        .collect()
}

/// The scale of `source` on the key's tonic, fitted to the chord: each of its notes (and its
/// bass) that is not in the scale takes the place of the scale's note on its letter, named by
/// key at the analysed place. So D7 (V7/V) in C major fits C D E F♯ G A B, E7 (V7/vi) C D E F
/// G♯ A B.
fn fitted(context: &Context, source: Mode) -> Vec<PitchClass> {
    let key = context.key;
    let scale = Key::new(key.tonic(), source).map_or_else(|| key.scale(), Key::scale);
    let unison = [Interval::new(1, Accidental::Natural).expect("1 is an interval")];
    let intervals = context
        .catalog
        .get(&context.chord.chord_id)
        .map_or(&unison[..], |chord| chord.formula().intervals());
    let tones: Vec<NoteName> = key
        .chord(context.analysis.place, intervals, Accidentals::Sharps)
        .into_iter()
        .map(|tone| tone.name)
        .chain(
            context
                .chord
                .bass_name(key, Accidentals::Sharps)
                .map(|bass| bass.name),
        )
        .collect();
    let in_scale = |name: &NoteName| {
        scale
            .iter()
            .any(|note| note.pitch_class() == name.pitch_class())
    };
    let replaced: Vec<_> = tones
        .iter()
        .filter(|tone| !in_scale(tone))
        .map(|tone| tone.letter())
        .collect();
    scale
        .iter()
        .filter(|note| !replaced.contains(&note.letter()))
        .chain(&tones)
        .map(|note| note.pitch_class())
        .collect()
}

/// Chord `index` of a progression as the rules see it.
struct Context<'a> {
    key: Key,
    catalog: &'a ChordCatalog,
    progression: &'a Progression,
    index: usize,
    chord: &'a ProgressionChord,
    sound: Sound,
    analysis: ChordAnalysis,
    quality: Option<Quality>,
    /// Whether the chord has a 7th (a diminished 7th included).
    seventh: bool,
    /// The root of the chord it resolves to as a dominant (V, vii°, V/x, vii°/x, subV).
    target: Option<PitchClass>,
    target_third: Option<Third>,
    /// The key's own chords, triads or sevenths as the chord is.
    key_chords: Vec<KeyChord>,
}

impl<'a> Context<'a> {
    fn new(progression: &'a Progression, index: usize, catalog: &'a ChordCatalog) -> Option<Self> {
        let key = progression.key;
        let chord = progression.chords.get(index)?;
        let next = progression.chords.get(index + 1);
        let sound = Sound::of(chord, key, catalog);
        let analysis = analyze_chord(key, chord, next, catalog);
        let tonic = key.tonic().pitch_class();
        let target = match analysis.place {
            ChordPlace::TritoneSubstitute { .. } => analysis.target(),
            ChordPlace::Secondary { .. } if analysis.is_secondary_dominant() => analysis.target(),
            ChordPlace::Secondary { .. } => None,
            ChordPlace::Degree(_) => {
                let five = sound.dominant() && sound.root == tonic.transpose(7);
                let leading = sound.diminished() && sound.root == tonic.transpose(11);
                (five || leading).then_some(crate::notes::Degree::TONIC)
            }
        }
        .map(|degree| key.degree(degree, Accidentals::Sharps).name.pitch_class());
        let target_third = target.and_then(|root| {
            let next = next.map(|next| Sound::of(next, key, catalog));
            match next {
                Some(next) if next.root == root && next.major_third() => Some(Third::Major),
                Some(next) if next.root == root && next.minor_third() => Some(Third::Minor),
                _ => {
                    let number = key.degree_of(root)?;
                    let scale = key.mode().semitones();
                    let index = usize::from(number) - 1;
                    match (scale[(index + 2) % 7] + 12 - scale[index]) % 12 {
                        4 => Some(Third::Major),
                        3 => Some(Third::Minor),
                        _ => None,
                    }
                }
            }
        });
        let seventh = sound.has(10) || sound.has(11) || (sound.diminished() && sound.has(9));
        let stacking = if seventh {
            Stacking::Sevenths
        } else {
            Stacking::Triads
        };
        Some(Self {
            key,
            catalog,
            progression,
            index,
            chord,
            quality: Quality::of(sound.intervals),
            sound,
            analysis,
            seventh,
            target,
            target_third,
            key_chords: key_chords(key, stacking, catalog),
        })
    }

    fn matches(&self, when: &Conditions) -> bool {
        let tonic = self.key.tonic().pitch_class();
        let place = match self.analysis.place {
            ChordPlace::Degree(_) => PlaceKind::Degree,
            ChordPlace::Secondary { .. } => PlaceKind::Secondary,
            ChordPlace::TritoneSubstitute { .. } => PlaceKind::TritoneSubstitute,
        };
        (when.quality.is_empty() || self.quality.is_some_and(|q| when.quality.contains(&q)))
            && (when.function.is_empty()
                || self
                    .analysis
                    .function
                    .is_some_and(|f| when.function.contains(&f)))
            && (when.degree.is_empty()
                || matches!(self.analysis.place, ChordPlace::Degree(d) if when.degree.contains(&d)))
            && (when.root.is_empty()
                || when
                    .root
                    .contains(&tonic.interval_to(self.sound.root).semitones()))
            && (when.place.is_empty() || when.place.contains(&place))
            && when.target.is_none_or(|condition| match self.target {
                None => false,
                Some(target) => match condition {
                    TargetCondition::Any => true,
                    TargetCondition::Tonic => target == tonic,
                    TargetCondition::Other => target != tonic,
                },
            })
            && when
                .target_third
                .is_none_or(|third| self.target_third == Some(third))
            && when
                .diatonic
                .is_none_or(|diatonic| self.analysis.outside.is_none() == diatonic)
    }

    /// The chord `rule` gives, `beats` long, its root on a degree of the key; `None` if it
    /// needs a target the chord doesn't have or the key's chord on a root outside the key.
    fn make(&self, rule: &ChordRule, beats: u16) -> Option<ProgressionChord> {
        let root = match rule.root {
            RootRule::Degree(degree) => self
                .key
                .degree(degree, Accidentals::Sharps)
                .name
                .pitch_class(),
            RootRule::Interval(semitones) => self.sound.root.transpose(i32::from(semitones)),
            RootRule::Target(semitones) => self.target?.transpose(i32::from(semitones)),
        };
        let chord_id = match &rule.chord {
            ChordIdRule::Same => self.chord.chord_id.clone(),
            ChordIdRule::Id { triad, seventh } => match seventh {
                Some(seventh) if self.seventh => seventh.clone(),
                _ => triad.clone(),
            },
            ChordIdRule::Key => {
                let number = self.key.degree_of(root)?;
                self.key_chords[usize::from(number) - 1].chord_id.clone()?
            }
        };
        let degree = match rule.root {
            RootRule::Degree(degree) => degree,
            _ => degree_of_name(self.key, self.key.spell(root, Accidentals::Sharps).name),
        };
        Some(ProgressionChord::new(
            ChordRoot::Place(ChordPlace::Degree(degree)),
            chord_id,
            beats,
        ))
    }

    /// The root of `chord` (one [`Context::make`] made) as a pitch class.
    fn root_of(&self, chord: &ProgressionChord) -> PitchClass {
        chord
            .root_name(self.key, Accidentals::Sharps)
            .name
            .pitch_class()
    }

    /// The chord a substitute is followed by, for its analysis: the next chord, except that a
    /// dominant whose next chord is not its target is followed by the target (the key's triad
    /// there, or one with the target's 3rd).
    fn after(&self) -> Option<ProgressionChord> {
        let next = self.progression.chords.get(self.index + 1);
        let Some(target) = self.target else {
            return next.cloned();
        };
        if let Some(next) = next
            && Sound::of(next, self.key, self.catalog).root == target
        {
            return Some(next.clone());
        }
        let id = match self.target_third {
            Some(Third::Minor) => "minor",
            _ => "major",
        };
        let degree = degree_of_name(self.key, self.key.spell(target, Accidentals::Sharps).name);
        Some(ProgressionChord::new(
            ChordRoot::Place(ChordPlace::Degree(degree)),
            id,
            self.chord.beats,
        ))
    }

    /// The patterns of the progression with `chords` in place of the chord that take in one of
    /// them.
    fn patterns_with(&self, chords: &[ProgressionChord]) -> Vec<PatternKind> {
        let mut replaced = self.progression.clone();
        replaced
            .chords
            .splice(self.index..=self.index, chords.iter().cloned());
        let last = self.index + chords.len() - 1;
        let patterns = analyze(&replaced, self.catalog).patterns;
        kinds(patterns.iter().filter(|pattern| {
            *pattern.chords.start() <= last && *pattern.chords.end() >= self.index
        }))
    }

    /// The patterns that end on `next` when it follows the progression up to the chord.
    fn patterns_after(&self, next: &ProgressionChord) -> Vec<PatternKind> {
        let mut prefix = self.progression.clone();
        prefix.chords.truncate(self.index + 1);
        prefix.chords.push(next.clone());
        let last = self.index + 1;
        let patterns = analyze(&prefix, self.catalog).patterns;
        kinds(
            patterns
                .iter()
                .filter(|pattern| *pattern.chords.end() == last),
        )
    }
}

/// The kinds of `patterns`, each once, in order.
fn kinds<'p>(patterns: impl Iterator<Item = &'p super::Pattern>) -> Vec<PatternKind> {
    let mut kinds = Vec::new();
    for pattern in patterns {
        if !kinds.contains(&pattern.kind) {
            kinds.push(pattern.kind);
        }
    }
    kinds
}
