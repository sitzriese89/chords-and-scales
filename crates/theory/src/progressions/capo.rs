//! The capo helper: which capo fret lets a progression be played with open shapes (SPEC §4.5,
//! ADR-71, ADR-82).
//!
//! [`capo_options`] voice-leads the progression in [`VoiceLeadingMode::OpenShapes`] once for
//! every capo fret from 0 (none) to [`MAX_CAPO`], and ranks the capos by how playable the chosen
//! shapes are. Each [`CapoOption`] carries the shapes and their names **as played**: the
//! progression transposed down by the capo ([`Progression::transposed`]), so a progression in
//! E♭ with a capo on 3 is played with the shapes of C major (`C–G–Am–F`). The shapes' key is
//! the one [`Progression::transposed`] chooses: of the names on that tonic, the one with fewer
//! sharps or flats (D♭, not C♯). Names are spelled by the core ([`CapoOption::shape_symbols`]).
//!
//! **The ranking.** The voice-leading cost on its own does not compare capos: it counts each
//! shape's quality from its chord's best shape at that capo, so a chord whose best shape is a
//! barre costs nothing for it. The capo's [`CapoOption::cost`] counts the quality from the
//! voicing generator's score instead (strings played, the stretch on a diagram, a barre,
//! muted strings inside, the height above the capo; ADR-35), so the same shape costs the same
//! at every capo. Lower is better:
//!
//! - per shape: [`QUALITY_WEIGHT`] × −score, minus [`OPEN_STRING_WEIGHT`] per open string (the
//!   capo fret), plus [`OPEN_POSITION_WEIGHT`] per fret the hand sits above the capo;
//! - per change between two chords: the voice-leading change cost (frets moved, notes held,
//!   strings started or stopped, the hand's shift; ADR-79);
//! - once: [`CAPO_WEIGHT`] per capo fret, so that between shapes about as playable the lower
//!   capo wins (G–D–Em–C stays G–D–Em–C rather than C–G–Am–F on 7).
//!
//! The capo's choice of shapes is the Open shapes search's, which differs from this cost only
//! by a constant per chord, so the shapes ranked are the cheapest ones. Everything but the
//! capo's own weight is measured from the capo: the same shapes a fret higher cost the same.
//!
//! Capos are ordered by the chords that get no shape (fewest first), then the cost, then the
//! lower capo. Locked shapes are not used: a lock is for one capo, and the helper compares
//! capos on equal terms. The constraints' start fret is not used either (the helper is about
//! the low neck); the other constraints apply at every capo.

use crate::chords::{ChordCatalog, SymbolStyle};
use crate::notes::{Accidentals, Key};
use crate::tuning::Tuning;
use crate::voicings::{Voicing, VoicingOptions};

use super::Progression;
#[cfg(doc)]
use super::voice_leading::{OPEN_POSITION_WEIGHT, OPEN_STRING_WEIGHT};
use super::voice_leading::{
    QUALITY_WEIGHT, VoiceLeading, VoiceLeadingError, VoiceLeadingMode, VoiceLeadingOptions,
    open_cost, voice_lead,
};

#[cfg(test)]
mod tests;

/// The highest capo fret the helper tries.
pub const MAX_CAPO: u8 = 7;

/// Added per capo fret: a capo higher up leaves less neck and moves the sound further from
/// the open strings', so it has to give better shapes to rank above a lower one.
pub const CAPO_WEIGHT: i32 = 3;

/// One capo fret for a progression: the shapes chosen there and how playable they are.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CapoOption {
    /// The capo fret, 0 for none.
    pub capo: u8,
    /// The progression as played: transposed down by `capo`, in the key the shapes are in
    /// (`C major` for E♭ major with a capo on 3). Its chords name the shapes.
    pub shapes: Progression,
    /// The shapes, voice-led in Open shapes mode at this capo; frets are absolute (ADR-18).
    pub leading: VoiceLeading,
    /// The ranking cost (the module docs): lower is more playable.
    pub cost: i32,
    /// Open strings (the capo fret) over all shapes.
    pub open_strings: usize,
    /// Shapes that need a barre.
    pub barres: usize,
    /// The widest shape's fretted span, in frets (0 with only open strings).
    pub widest: u8,
    /// Chords with no shape at this capo (an unknown chord, or none playable).
    pub missing: usize,
}

impl CapoOption {
    /// The key the shapes are in.
    pub fn shape_key(&self) -> Key {
        self.shapes.key
    }

    /// The shapes' names, one per chord (`G`, `Em`, `C`, `D`), spelled by the shapes' key with
    /// `fallback` where the key has no spelling; `None` for a chord `catalog` lacks.
    pub fn shape_symbols(
        &self,
        catalog: &ChordCatalog,
        fallback: Accidentals,
        style: SymbolStyle,
    ) -> Vec<Option<String>> {
        let key = self.shapes.key;
        self.shapes
            .chords
            .iter()
            .map(|chord| chord.symbol(key, catalog, fallback, style))
            .collect()
    }
}

/// Every capo fret from 0 to [`MAX_CAPO`] for `progression` on a neck of `frets` frets in
/// `tuning`, best first (the module docs). Every shape is generated with `constraints` (ADR-37)
/// but from the capo up: the start fret is ignored. Errors are the voice leading's (a fret count
/// or constraints it rejects).
pub fn capo_options(
    progression: &Progression,
    catalog: &ChordCatalog,
    tuning: &Tuning,
    frets: u8,
    constraints: &VoicingOptions,
) -> Result<Vec<CapoOption>, VoiceLeadingError> {
    let mut free = progression.clone();
    for chord in &mut free.chords {
        chord.shape = None;
    }
    let options = VoiceLeadingOptions {
        mode: VoiceLeadingMode::OpenShapes,
        constraints: VoicingOptions {
            start_fret: 0,
            ..*constraints
        },
        window: None,
    };
    let mut ranked = (0..=MAX_CAPO)
        .map(|capo| {
            let leading = voice_lead(&free, catalog, tuning, frets, capo, &options)?;
            Ok(measure(&free, capo, leading))
        })
        .collect::<Result<Vec<_>, VoiceLeadingError>>()?;
    rank(&mut ranked);
    Ok(ranked)
}

/// Fewest chords without a shape first, then the lowest cost, then the lower capo.
fn rank(options: &mut [CapoOption]) {
    options.sort_by_key(|option| (option.missing, option.cost, option.capo));
}

/// The option for `capo` with its shapes measured.
fn measure(progression: &Progression, capo: u8, leading: VoiceLeading) -> CapoOption {
    let shapes: Vec<&Voicing> = leading
        .chords
        .iter()
        .filter_map(|chord| chord.voicing.as_ref())
        .collect();
    let changes: i32 = leading
        .chords
        .iter()
        .filter_map(|chord| chord.from_previous.as_ref())
        .map(|change| change.cost)
        .sum();
    let cost = CAPO_WEIGHT * i32::from(capo)
        + changes
        + shapes
            .iter()
            .map(|voicing| shape_cost(voicing, capo))
            .sum::<i32>();
    CapoOption {
        capo,
        shapes: progression.transposed(-i32::from(capo)),
        cost,
        open_strings: shapes
            .iter()
            .map(|voicing| voicing.notes().filter(|note| note.fret == capo).count())
            .sum(),
        barres: shapes
            .iter()
            .filter(|voicing| voicing.barre.is_some())
            .count(),
        widest: shapes.iter().map(|voicing| voicing.span).max().unwrap_or(0),
        missing: leading.chords.len() - shapes.len(),
        leading,
    }
}

/// What one shape costs in the ranking, the same at every capo (the module docs).
fn shape_cost(voicing: &Voicing, capo: u8) -> i32 {
    -QUALITY_WEIGHT * voicing.score + open_cost(voicing, capo)
}
