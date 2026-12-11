//! Voice leading: one shape per chord of a progression, each chosen by how it follows the last
//! (SPEC §4.5, ADR-71, ADR-79).
//!
//! Every chord's **candidates** come from the voicing generator ([`voicings`]) with the user's
//! constraints (ADR-37); `limit` is how many each chord gets. A chord with a **locked** shape
//! has that shape as its only candidate ([`shape_voicing`]), so it stays and the others are
//! chosen around it, in every mode. A lock that is not a voicing of its chord on the neck
//! (other strings, a note outside the chord or a required one missing, frets off the neck or
//! under the capo, beyond the hand) is not kept: the chord is chosen as if it had none.
//!
//! The choice is the sequence of candidates with the lowest **total cost**, found by dynamic
//! programming over the chords (Viterbi): for each chord and candidate, the cheapest way to
//! reach it from any candidate of the chord before. It is exact, not greedy: a lock late in
//! the progression pulls the shapes before it towards it. Ties go to the generator's better
//! ranked candidate. A chord with no candidate (an unknown chord id, or none playable) has no
//! shape, and the chords on either side are not compared.
//!
//! **The cost** is the sum, over the chords, of what a shape costs on its own and, between two
//! chords, what the change costs. A cost is lower for a better choice and may be negative.
//!
//! - **On its own** ([`VoiceLeadingMode::Smoothest`]): [`QUALITY_WEIGHT`] per point the shape
//!   scores below the chord's best candidate (the generator's ranking, ADR-35), so a smooth but
//!   poor shape (three strings where six would do) has to earn its place. A locked shape costs
//!   nothing on its own.
//! - **The change** from shape `a` to shape `b`, on the strings both play: [`MOVE_WEIGHT`] per
//!   fret a string's note moves (`frets_moved`), minus [`HELD_WEIGHT`] per string whose note
//!   stays on the same fret (a common tone held); plus [`STRING_CHANGE_WEIGHT`] per string that
//!   sounds in one shape and not the other, and [`SHIFT_WEIGHT`] per fret the hand moves (the
//!   lowest fretted fret; the capo for a shape of open strings only).
//!
//! The other modes add to the cost on its own:
//!
//! - [`VoiceLeadingMode::StayInPosition`]: [`OUT_OF_WINDOW_WEIGHT`] per fret a fretted note
//!   lies outside one window of [`POSITION_FRETS`] frets (open strings are not fretted). The
//!   window is the options' `window`, or else the one that gives the lowest total cost (ties to
//!   the lower window). A chord with nothing inside it still gets its nearest shape. With a
//!   window given, candidates are generated from its first fret up (as a start fret, ADR-47).
//! - [`VoiceLeadingMode::OpenShapes`]: minus [`OPEN_STRING_WEIGHT`] per open string (the capo
//!   fret, with a capo), plus [`OPEN_POSITION_WEIGHT`] per fret the hand sits above the capo
//!   (or the nut).
//! - [`VoiceLeadingMode::AsChosen`] searches nothing: each chord keeps its locked shape, or the
//!   generator's best one. The changes are still measured.

use std::fmt;

use crate::chords::ChordCatalog;
use crate::fretboard::check_neck;
use crate::notes::{Accidentals, PitchClass};
use crate::tuning::Tuning;
use crate::voicings::{MAX_SPAN, Voicing, VoicingError, VoicingOptions, shape_voicing, voicings};

use super::{Progression, ProgressionChord};

#[cfg(test)]
mod tests;

/// Per point a shape's score is below its chord's best candidate.
pub const QUALITY_WEIGHT: i32 = 2;
/// Per fret a note moves on a string both shapes play.
pub const MOVE_WEIGHT: i32 = 2;
/// Taken off per string whose note stays on the same fret.
pub const HELD_WEIGHT: i32 = 4;
/// Per string that sounds in one shape and not the other.
pub const STRING_CHANGE_WEIGHT: i32 = 2;
/// Per fret the hand moves: the lowest fretted fret (the capo, for open strings only).
pub const SHIFT_WEIGHT: i32 = 3;
/// Stay in position: per fret a fretted note lies outside the window.
pub const OUT_OF_WINDOW_WEIGHT: i32 = 30;
/// Stay in position: the frets of the window, first to last inclusive (four fingers and a
/// stretch).
pub const POSITION_FRETS: u8 = 5;
/// Open shapes: taken off per open string.
pub const OPEN_STRING_WEIGHT: i32 = 8;
/// Open shapes: per fret the hand sits above the capo (or the nut).
pub const OPEN_POSITION_WEIGHT: i32 = 4;

/// How the shapes are chosen.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default)]
pub enum VoiceLeadingMode {
    /// The fewest frets moved and the most notes held (see the module docs).
    #[default]
    Smoothest,
    /// Smoothest, with every shape in one fret window.
    StayInPosition,
    /// Smoothest, preferring open strings low on the neck.
    OpenShapes,
    /// The user's shapes: each chord's locked shape, or the generator's best.
    AsChosen,
}

/// What voice leading may do; [`Default`] is Smoothest with the generator's defaults.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct VoiceLeadingOptions {
    pub mode: VoiceLeadingMode,
    /// The constraints every shape is generated with (ADR-37); `limit` is the candidates per
    /// chord, `start_fret` keeps every candidate's fretted notes on it or higher.
    pub constraints: VoicingOptions,
    /// Stay in position: the window's first fret (absolute, above the capo, at most the neck's
    /// last fret); `None` lets the search choose. Ignored by the other modes.
    pub window: Option<u8>,
}

/// Why a progression could not be voice-led.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub enum VoiceLeadingError {
    /// The neck or the constraints, as the voicing generator rejects them.
    Voicing(VoicingError),
    /// A window that does not start above the capo and on the neck.
    Window(u8),
}

impl fmt::Display for VoiceLeadingError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Voicing(error) => error.fmt(f),
            Self::Window(fret) => write!(
                f,
                "a fret window from fret {fret}; it starts above the capo and on the neck"
            ),
        }
    }
}

impl std::error::Error for VoiceLeadingError {}

impl From<VoicingError> for VoiceLeadingError {
    fn from(error: VoicingError) -> Self {
        Self::Voicing(error)
    }
}

/// The change from one chord's shape to the next.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Transition {
    /// The pitch classes both shapes sound (the notes kept), ascending.
    pub kept: Vec<PitchClass>,
    /// The fretboard strings (1 = highest, ADR-18) whose note stays on the same fret.
    pub held: Vec<u8>,
    /// The frets the notes move, summed over the strings both shapes play.
    pub frets_moved: u32,
    /// What the change costs (see the module docs).
    pub cost: i32,
}

/// One chord of a voice-led progression.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct VoicedChord {
    /// The chosen shape; `None` for an unknown chord or one with no playable shape.
    pub voicing: Option<Voicing>,
    /// Whether the shape is the chord's locked one.
    pub locked: bool,
    /// The change from the chord before; `None` for the first chord and next to a chord with
    /// no shape.
    pub from_previous: Option<Transition>,
}

/// A progression voice-led: one [`VoicedChord`] per chord, in order.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct VoiceLeading {
    pub chords: Vec<VoicedChord>,
    /// The total cost of the choice, shapes and changes (see the module docs).
    pub cost: i32,
    /// Stay in position: the window's first fret; `None` in the other modes.
    pub window: Option<u8>,
}

/// One shape per chord of `progression` on a neck of `frets` frets in `tuning` with a capo on
/// `capo`, chosen as `options` says (the module docs). Chords are looked up in `catalog`; a
/// slash chord's bass is not voiced, as in the voicing generator.
pub fn voice_lead(
    progression: &Progression,
    catalog: &ChordCatalog,
    tuning: &Tuning,
    frets: u8,
    capo: u8,
    options: &VoiceLeadingOptions,
) -> Result<VoiceLeading, VoiceLeadingError> {
    let neck = Neck {
        tuning,
        frets,
        capo,
    };
    let mut constraints = options.constraints;
    let window = match options.mode {
        VoiceLeadingMode::StayInPosition => options.window,
        _ => None,
    };
    if let Some(start) = window {
        if start <= capo || start > frets {
            return Err(VoiceLeadingError::Window(start));
        }
        // Candidates from the window up, so the window has shapes to choose from.
        constraints.start_fret = constraints.start_fret.max(start);
    }
    check_neck(frets, capo).map_err(VoicingError::from)?;
    if !(1..=MAX_SPAN).contains(&constraints.max_span) {
        return Err(VoicingError::Span(constraints.max_span).into());
    }

    if options.mode == VoiceLeadingMode::AsChosen {
        // Only each chord's best shape is used.
        constraints.limit = constraints.limit.min(1);
    }

    let layers = candidates(progression, catalog, &neck, &constraints);
    let changes = || {
        layers
            .windows(2)
            .map(|pair| Changes::between(&pair[0], &pair[1], capo))
            .collect::<Vec<_>>()
    };

    let (picks, chosen_window) = match options.mode {
        VoiceLeadingMode::AsChosen => (layers.iter().map(|layer| layer.first()).collect(), None),
        VoiceLeadingMode::Smoothest => (best_path(&layers, &changes(), |_| 0).1, None),
        VoiceLeadingMode::OpenShapes => (
            best_path(&layers, &changes(), |voicing| open_cost(voicing, capo)).1,
            None,
        ),
        VoiceLeadingMode::StayInPosition => {
            let starts: Vec<u8> = match window {
                Some(start) => vec![start],
                // A window that starts above every candidate's notes can't do better than one
                // that starts on the highest of them: each note is only further outside.
                None => {
                    let highest = layers
                        .iter()
                        .flat_map(|layer| &layer.candidates)
                        .flat_map(|candidate| candidate.voicing.notes())
                        .map(|note| note.fret)
                        .max()
                        .unwrap_or(capo + 1);
                    (capo + 1..=highest.max(capo + 1)).collect()
                }
            };
            let changes = changes();
            let mut best: Option<(i32, Vec<Option<usize>>, u8)> = None;
            for start in starts {
                let (cost, picks) = best_path(&layers, &changes, |voicing| {
                    window_cost(voicing, capo, start)
                });
                if best.as_ref().is_none_or(|(best, ..)| cost < *best) {
                    best = Some((cost, picks, start));
                }
            }
            let (_, picks, start) = best.expect("a window above the capo");
            (picks, Some(start))
        }
    };

    let extra = |voicing: &Voicing| match (options.mode, chosen_window) {
        (VoiceLeadingMode::OpenShapes, _) => open_cost(voicing, capo),
        (VoiceLeadingMode::StayInPosition, Some(start)) => window_cost(voicing, capo, start),
        _ => 0,
    };
    let mut chords = Vec::with_capacity(layers.len());
    let mut cost = 0;
    for (index, (layer, pick)) in layers.iter().zip(&picks).enumerate() {
        let candidate = pick.map(|pick| &layer.candidates[pick]);
        if let Some(candidate) = candidate
            && !layer.locked
        {
            cost += candidate.own + extra(&candidate.voicing);
        }
        let from_previous = match (index.checked_sub(1), candidate) {
            (Some(previous), Some(candidate)) => picks[previous].map(|from| {
                let before = &layers[previous].candidates[from].voicing;
                let change = change_cost(before, &candidate.voicing, capo);
                cost += change;
                transition(before, &candidate.voicing, change)
            }),
            _ => None,
        };
        chords.push(VoicedChord {
            voicing: candidate.map(|candidate| candidate.voicing.clone()),
            locked: layer.locked,
            from_previous,
        });
    }
    Ok(VoiceLeading {
        chords,
        cost,
        window: chosen_window,
    })
}

/// The neck the shapes are on.
struct Neck<'a> {
    tuning: &'a Tuning,
    frets: u8,
    capo: u8,
}

/// A shape a chord may take, with what it costs on its own in every mode.
struct Candidate {
    voicing: Voicing,
    /// [`QUALITY_WEIGHT`] per point below the chord's best candidate; 0 when locked.
    own: i32,
}

/// One chord's candidates, best ranked first.
struct Layer {
    candidates: Vec<Candidate>,
    locked: bool,
}

impl Layer {
    fn first(&self) -> Option<usize> {
        (!self.candidates.is_empty()).then_some(0)
    }
}

/// Every chord's candidates. Chords with the same root and chord share one generator call.
fn candidates(
    progression: &Progression,
    catalog: &ChordCatalog,
    neck: &Neck,
    constraints: &VoicingOptions,
) -> Vec<Layer> {
    let mut generated: Vec<((PitchClass, &str), Vec<Voicing>)> = Vec::new();
    progression
        .chords
        .iter()
        .map(|chord| {
            let Some(found) = catalog.get(&chord.chord_id) else {
                return Layer {
                    candidates: Vec::new(),
                    locked: false,
                };
            };
            let root = root_pitch_class(chord, progression);
            if let Some(voicing) = chord.shape.as_deref().and_then(|shape| {
                shape_voicing(neck.tuning, neck.frets, neck.capo, found, root, shape)
            }) {
                return Layer {
                    candidates: vec![Candidate { voicing, own: 0 }],
                    locked: true,
                };
            }
            let key = (root, chord.chord_id.as_str());
            let index = match generated.iter().position(|(seen, _)| *seen == key) {
                Some(index) => index,
                None => {
                    let shapes =
                        voicings(neck.tuning, neck.frets, neck.capo, found, root, constraints)
                            .unwrap_or_default();
                    generated.push((key, shapes));
                    generated.len() - 1
                }
            };
            let shapes = &generated[index].1;
            let best = shapes.first().map_or(0, |best| best.score);
            Layer {
                candidates: shapes
                    .iter()
                    .map(|voicing| Candidate {
                        voicing: voicing.clone(),
                        own: QUALITY_WEIGHT * (best - voicing.score),
                    })
                    .collect(),
                locked: false,
            }
        })
        .collect()
}

/// The chord's root as a pitch class: spelling doesn't matter here.
fn root_pitch_class(chord: &ProgressionChord, progression: &Progression) -> PitchClass {
    chord
        .root_name(progression.key, Accidentals::Sharps)
        .name
        .pitch_class()
}

/// The cost of every change between two neighbouring chords' candidates, row by the first's.
struct Changes {
    columns: usize,
    costs: Vec<i32>,
}

impl Changes {
    fn between(from: &Layer, to: &Layer, capo: u8) -> Self {
        let costs = from
            .candidates
            .iter()
            .flat_map(|a| {
                to.candidates
                    .iter()
                    .map(move |b| change_cost(&a.voicing, &b.voicing, capo))
            })
            .collect();
        Self {
            columns: to.candidates.len(),
            costs,
        }
    }

    fn cost(&self, from: usize, to: usize) -> i32 {
        self.costs[from * self.columns + to]
    }
}

/// The cheapest sequence of candidates, chords with none splitting the progression into parts
/// that are searched apart, and its cost. `extra` adds a mode's cost to an unlocked candidate.
fn best_path(
    layers: &[Layer],
    changes: &[Changes],
    extra: impl Fn(&Voicing) -> i32,
) -> (i32, Vec<Option<usize>>) {
    let own = |layer: &Layer, candidate: &Candidate| {
        if layer.locked {
            0
        } else {
            candidate.own + extra(&candidate.voicing)
        }
    };
    // For each chord and candidate: the cheapest cost of reaching it, and from which candidate
    // of the chord before (`None` at the start of a part).
    let mut totals: Vec<Vec<i32>> = Vec::with_capacity(layers.len());
    let mut from: Vec<Vec<Option<usize>>> = Vec::with_capacity(layers.len());
    for (index, layer) in layers.iter().enumerate() {
        let previous = index
            .checked_sub(1)
            .map(|previous| &totals[previous])
            .filter(|totals| !totals.is_empty());
        let mut row = Vec::with_capacity(layer.candidates.len());
        let mut back = Vec::with_capacity(layer.candidates.len());
        for (b, candidate) in layer.candidates.iter().enumerate() {
            let here = own(layer, candidate);
            match previous {
                None => {
                    row.push(here);
                    back.push(None);
                }
                Some(previous) => {
                    let change = &changes[index - 1];
                    let (a, total) = previous
                        .iter()
                        .enumerate()
                        .map(|(a, total)| (a, total + change.cost(a, b)))
                        .min_by_key(|&(a, total)| (total, a))
                        .expect("a part's chords have candidates");
                    row.push(total + here);
                    back.push(Some(a));
                }
            }
        }
        totals.push(row);
        from.push(back);
    }
    // Walk back from the end of every part.
    let mut picks = vec![None; layers.len()];
    let mut cost = 0;
    let mut index = layers.len();
    while index > 0 {
        index -= 1;
        let ends_part = index + 1 == layers.len() || totals[index + 1].is_empty();
        if totals[index].is_empty() || !ends_part {
            continue;
        }
        let (mut pick, total) = totals[index]
            .iter()
            .enumerate()
            .min_by_key(|&(b, total)| (*total, b))
            .map(|(b, total)| (b, *total))
            .expect("not empty");
        cost += total;
        let mut at = index;
        loop {
            picks[at] = Some(pick);
            match from[at][pick] {
                Some(previous) => {
                    pick = previous;
                    at -= 1;
                }
                None => break,
            }
        }
    }
    (cost, picks)
}

/// The hand's place: the lowest fretted fret, or the capo for open strings only.
fn position(voicing: &Voicing, capo: u8) -> u8 {
    voicing.lowest_fret.unwrap_or(capo)
}

/// What the change from `a` to `b` costs (the module docs).
fn change_cost(a: &Voicing, b: &Voicing, capo: u8) -> i32 {
    let mut cost = SHIFT_WEIGHT * i32::from(position(a, capo).abs_diff(position(b, capo)));
    for (a, b) in a.strings.iter().zip(&b.strings) {
        cost += match (a, b) {
            (Some(a), Some(b)) if a.fret == b.fret => -HELD_WEIGHT,
            (Some(a), Some(b)) => MOVE_WEIGHT * i32::from(a.fret.abs_diff(b.fret)),
            (Some(_), None) | (None, Some(_)) => STRING_CHANGE_WEIGHT,
            (None, None) => 0,
        };
    }
    cost
}

/// Open shapes: open strings take off, the hand's height above the capo adds.
pub(super) fn open_cost(voicing: &Voicing, capo: u8) -> i32 {
    let open = voicing.notes().filter(|note| note.fret == capo).count();
    let open = i32::try_from(open).expect("at most 9 strings");
    OPEN_POSITION_WEIGHT * i32::from(position(voicing, capo) - capo) - OPEN_STRING_WEIGHT * open
}

/// Stay in position: the frets the fretted notes lie outside the window from `start`.
fn window_cost(voicing: &Voicing, capo: u8, start: u8) -> i32 {
    let end = start + (POSITION_FRETS - 1);
    voicing
        .notes()
        .filter(|note| note.fret > capo)
        .map(|note| {
            let outside = start.saturating_sub(note.fret) + note.fret.saturating_sub(end);
            OUT_OF_WINDOW_WEIGHT * i32::from(outside)
        })
        .sum()
}

/// The change from `a` to `b` as shown.
fn transition(a: &Voicing, b: &Voicing, cost: i32) -> Transition {
    let pitch_classes = |voicing: &Voicing| {
        voicing.notes().fold(0u16, |bits, note| {
            bits | 1 << note.note.pitch_class().value()
        })
    };
    let common = pitch_classes(a) & pitch_classes(b);
    let kept = (0..12)
        .filter(|pc| common & (1 << pc) != 0)
        .filter_map(PitchClass::new)
        .collect();
    let mut held = Vec::new();
    let mut frets_moved = 0;
    for (a, b) in a.strings.iter().zip(&b.strings) {
        if let (Some(a), Some(b)) = (a, b) {
            if a.fret == b.fret {
                held.push(a.string);
            } else {
                frets_moved += u32::from(a.fret.abs_diff(b.fret));
            }
        }
    }
    Transition {
        kept,
        held,
        frets_moved,
        cost,
    }
}
