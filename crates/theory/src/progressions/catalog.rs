//! The built-in progressions (`crates/theory/data/progressions.toml`, ADR-5, ADR-71, ADR-78)
//! and the catalog the Choose progression drawer lists: the user's `progressions.toml` beside
//! them.
//!
//! The built-in file writes chords as Roman numerals with their lengths in beats, read by the
//! numeral parser against the built-in chord catalog, so a built-in progression is a
//! [`Progression`] like the user's, with a group and mood tags beside it. The file's format is
//! described at its top. It is checked whole: every numeral parses and is written as the app
//! writes it, the beats fill the bars, ids are unique and tags are known
//! ([`builtin_progressions`] panics otherwise, and the `builtin_progressions_are_valid` test
//! fails first).

use std::collections::{BTreeMap, HashSet};
use std::fmt;
use std::sync::OnceLock;

use serde::Deserialize;

use super::{
    ChordBass, ChordRoot, MAX_CHORD_BEATS, ParsedProgressions, Progression, ProgressionChord,
    ProgressionFileError, ProgressionWarning, TimeSignature, parse_progressions,
};
use crate::catalog_file::is_kebab_case;
use crate::chords::ChordCatalog;
use crate::notes::{Degree, Glyphs, Key};
use crate::numerals::Numeral;
use crate::tags::TagRules;

/// The built-in progressions, embedded at build time.
const BUILTIN_TOML: &str = include_str!("../../data/progressions.toml");

/// A built-in progression: the progression, the group it is listed under and its mood tags.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BuiltinProgression {
    pub progression: Progression,
    /// `Pop`, `Jazz`, `Blues`, …: the group in the Choose progression drawer.
    pub group: String,
    /// Mood tag names of the tag rules (SPEC §5.7).
    pub tags: Vec<String>,
}

/// A group of built-in progressions as listed: its name and its progressions in file order.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProgressionGroup<'a> {
    pub name: &'a str,
    pub progressions: Vec<&'a BuiltinProgression>,
}

/// Why an entry of the built-in progressions file is not valid.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct BuiltinProgressionError {
    /// The `[[progression]]` (0-based), or `None` for the file as a whole.
    pub item: Option<usize>,
    /// The entry's `id`, if it has a string one.
    pub id: Option<String>,
    pub message: String,
}

impl fmt::Display for BuiltinProgressionError {
    /// `progression 3 ("jazz-2-5-1"): …`, numbered from 1 as in the file.
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        if let Some(item) = self.item {
            write!(f, "progression {}", item + 1)?;
            if let Some(id) = &self.id {
                write!(f, " ({id:?})")?;
            }
            f.write_str(": ")?;
        }
        f.write_str(&self.message)
    }
}

impl std::error::Error for BuiltinProgressionError {}

/// An entry as written in the file, before it is checked.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Entry {
    id: String,
    name: String,
    group: String,
    key: String,
    time: Option<String>,
    bars: u32,
    numerals: Vec<String>,
    beats: Vec<u32>,
    #[serde(default)]
    bass: BTreeMap<String, String>,
    #[serde(default)]
    tags: Vec<String>,
}

impl Entry {
    /// The progression, or every way the entry is wrong.
    fn build(
        self,
        chords: &ChordCatalog,
        tags: &TagRules,
    ) -> Result<BuiltinProgression, Vec<String>> {
        let mut errors = Vec::new();
        if !is_kebab_case(&self.id) {
            errors.push("id must be lowercase kebab-case".to_owned());
        }
        if self.name.trim().is_empty() {
            errors.push("name is blank".to_owned());
        }
        if self.group.trim().is_empty() {
            errors.push("group is blank".to_owned());
        }
        let key = self
            .key
            .parse::<Key>()
            .map_err(|error| errors.push(format!("key: {error}")))
            .ok();
        let time = match &self.time {
            None => Some(TimeSignature::COMMON),
            Some(text) => text
                .parse::<TimeSignature>()
                .map_err(|error| errors.push(format!("time: {error}")))
                .ok(),
        };

        if self.numerals.is_empty() {
            errors.push("no numerals".to_owned());
        }
        if self.numerals.len() != self.beats.len() {
            errors.push(format!(
                "{} numerals but {} beats: give each chord its length",
                self.numerals.len(),
                self.beats.len()
            ));
        }
        for (index, &beats) in self.beats.iter().enumerate() {
            if !(1..=u32::from(MAX_CHORD_BEATS)).contains(&beats) {
                errors.push(format!(
                    "chord {} lasts {beats} beats, not 1 to {MAX_CHORD_BEATS}",
                    index + 1
                ));
            }
        }
        if let Some(time) = time {
            let total: u32 = self.beats.iter().sum();
            let bar = u32::from(time.beats());
            if self.bars == 0 || total != self.bars * bar {
                errors.push(format!(
                    "the beats add up to {total}, but {} bars of {time} are {}",
                    self.bars,
                    self.bars * bar
                ));
            }
        }

        let mut numerals = Vec::new();
        for (index, text) in self.numerals.iter().enumerate() {
            match Numeral::parse(text, chords) {
                Ok(numeral) => {
                    // Written as the app writes it, so the file reads as the app shows it.
                    if let Some(key) = key {
                        let written = numeral.format(key.mode(), chords, Glyphs::Ascii);
                        if written.as_deref() != Some(text.as_str()) {
                            errors.push(format!(
                                "numeral {} {text:?} is written {:?} by the app; write that",
                                index + 1,
                                written.unwrap_or_default()
                            ));
                        }
                    }
                    numerals.push(numeral);
                }
                Err(error) => errors.push(format!("numeral {} {text:?}: {error}", index + 1)),
            }
        }

        let mut basses = BTreeMap::new();
        for (chord, degree) in &self.bass {
            let number = chord
                .parse::<usize>()
                .ok()
                .filter(|number| (1..=self.numerals.len()).contains(number));
            let Some(number) = number else {
                errors.push(format!(
                    "bass {chord:?} is not a chord number from 1 to {}",
                    self.numerals.len()
                ));
                continue;
            };
            match degree.parse::<Degree>() {
                Ok(degree) => {
                    basses.insert(number - 1, ChordBass::Degree(degree));
                }
                Err(_) => errors.push(format!(
                    "bass of chord {number}: {degree:?} is not a degree such as 3 or b7"
                )),
            }
        }

        let mut seen = HashSet::new();
        for tag in &self.tags {
            if tags.get(tag).is_none() {
                errors.push(format!("tag {tag:?} is not a mood tag of the tag rules"));
            } else if !seen.insert(tag.as_str()) {
                errors.push(format!("tag {tag:?} is given twice"));
            }
        }

        let (Some(key), Some(time), true) = (key, time, errors.is_empty()) else {
            return Err(errors);
        };
        let chords = numerals
            .into_iter()
            .zip(&self.beats)
            .enumerate()
            .map(|(index, (numeral, &beats))| ProgressionChord {
                root: ChordRoot::Place(numeral.place),
                chord_id: numeral.chord_id,
                beats: beats as u16,
                bass: basses.get(&index).copied(),
                shape: None,
            })
            .collect();
        Ok(BuiltinProgression {
            progression: Progression {
                id: self.id,
                name: self.name,
                key,
                time,
                chords,
            },
            group: self.group,
            tags: self.tags,
        })
    }
}

/// Reads a file in the built-in format against `chords` and `tags`: the valid entries, and an
/// error for each way an entry, or the file, is wrong.
fn parse_builtin(
    toml: &str,
    chords: &ChordCatalog,
    tags: &TagRules,
) -> (Vec<BuiltinProgression>, Vec<BuiltinProgressionError>) {
    let mut progressions: Vec<BuiltinProgression> = Vec::new();
    let mut errors = Vec::new();
    let file_error = |message: String| BuiltinProgressionError {
        item: None,
        id: None,
        message,
    };
    let mut root = match toml.parse::<toml::Table>() {
        Ok(root) => root,
        Err(error) => {
            errors.push(file_error(format!("not valid TOML: {}", error.message())));
            return (progressions, errors);
        }
    };
    let items = match root.remove("progression") {
        None => Vec::new(),
        Some(toml::Value::Array(items)) => items,
        Some(_) => {
            errors.push(file_error(
                "\"progression\" must be a list of [[progression]] tables".to_owned(),
            ));
            Vec::new()
        }
    };
    for key in root.keys() {
        errors.push(file_error(format!("unknown key {key:?}")));
    }

    for (index, item) in items.into_iter().enumerate() {
        let id = item
            .get("id")
            .and_then(toml::Value::as_str)
            .map(str::to_owned);
        let mut error = |message: String| {
            errors.push(BuiltinProgressionError {
                item: Some(index),
                id: id.clone(),
                message,
            });
        };
        let entry = match Entry::deserialize(item) {
            Ok(entry) => entry,
            Err(serde_error) => {
                error(serde_error.message().to_owned());
                continue;
            }
        };
        match entry.build(chords, tags) {
            Ok(built) => {
                if let Some(first) = progressions
                    .iter()
                    .position(|other| other.progression.id == built.progression.id)
                {
                    error(format!(
                        "duplicate id, already used by progression {}",
                        first + 1
                    ));
                } else {
                    progressions.push(built);
                }
            }
            Err(messages) => messages.into_iter().for_each(&mut error),
        }
    }
    (progressions, errors)
}

/// The built-in progressions in file order, read against the built-in chords and tag rules.
/// Their validity is checked by the `builtin_progressions_are_valid` test.
pub fn builtin_progressions() -> &'static [BuiltinProgression] {
    static BUILTIN: OnceLock<Vec<BuiltinProgression>> = OnceLock::new();
    BUILTIN.get_or_init(|| {
        let (progressions, errors) =
            parse_builtin(BUILTIN_TOML, ChordCatalog::builtin(), TagRules::builtin());
        if let Some(error) = errors.first() {
            panic!("invalid built-in progressions: {error}");
        }
        progressions
    })
}

/// The progressions the Choose progression drawer lists: the user's, from `progressions.toml`,
/// beside the built-ins. The two are apart: a user progression may have a built-in's id.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct ProgressionCatalog {
    user: Vec<Progression>,
}

/// What [`ProgressionCatalog::with_user_file`] read.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LoadedProgressions {
    pub catalog: ProgressionCatalog,
    /// User progressions and chords that were skipped, and values replaced by their default.
    pub warnings: Vec<ProgressionWarning>,
    /// Why the user's file can't be used at all; the catalog then has the built-ins only.
    pub error: Option<ProgressionFileError>,
}

impl ProgressionCatalog {
    /// The built-ins only.
    pub fn builtin() -> Self {
        Self::default()
    }

    /// The built-ins with the user's `progressions.toml` (its text) beside them. Broken items
    /// are skipped and listed in `warnings`, the rest load (ADR-23); a file that can't be used
    /// at all is `error`, and blank text is no file.
    pub fn with_user_file(toml: &str) -> LoadedProgressions {
        if toml.trim().is_empty() {
            return LoadedProgressions {
                catalog: Self::builtin(),
                warnings: Vec::new(),
                error: None,
            };
        }
        match parse_progressions(toml) {
            Ok(ParsedProgressions {
                progressions,
                warnings,
            }) => LoadedProgressions {
                catalog: Self { user: progressions },
                warnings,
                error: None,
            },
            Err(error) => LoadedProgressions {
                catalog: Self::builtin(),
                warnings: Vec::new(),
                error: Some(error),
            },
        }
    }

    /// The built-in progressions in file order.
    pub fn builtins(&self) -> &'static [BuiltinProgression] {
        builtin_progressions()
    }

    /// The user's progressions, in their file's order.
    pub fn user(&self) -> &[Progression] {
        &self.user
    }

    /// The built-in progression with `id`, if any.
    pub fn builtin_progression(&self, id: &str) -> Option<&'static BuiltinProgression> {
        self.builtins()
            .iter()
            .find(|builtin| builtin.progression.id == id)
    }

    /// The built-ins grouped; groups in the order they first appear in the file.
    pub fn groups(&self) -> Vec<ProgressionGroup<'static>> {
        let mut groups: Vec<ProgressionGroup<'static>> = Vec::new();
        for builtin in self.builtins() {
            match groups.iter_mut().find(|group| group.name == builtin.group) {
                Some(group) => group.progressions.push(builtin),
                None => groups.push(ProgressionGroup {
                    name: &builtin.group,
                    progressions: vec![builtin],
                }),
            }
        }
        groups
    }
}

#[cfg(test)]
mod tests;
