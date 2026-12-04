//! `progressions.toml`, the user's progressions (SPEC §3.2, ADR-23, ADR-76).
//!
//! ```toml
//! version = 1
//!
//! [[progression]]
//! id = "turnaround"
//! name = "Turnaround"
//! key = "C major"
//! time = "4/4"
//!
//! [[progression.chord]]
//! root = "1"          # a degree, "5/2" (the 5 of 2), "sub" or "sub/2", or a note name
//! chord = "maj7"      # a chord id of the catalog
//! beats = 4
//! bass = "3"          # optional: a degree, or a note name
//! shape = "x,3,2,0,1,0"  # optional: a locked shape, lowest string first
//! ```
//!
//! Reading is forgiving, like the other user files: a missing value is its default, a bad one
//! falls back to it with a warning, a progression or chord that can't be used at all is
//! dropped with a warning and the rest load. Only a file that is not TOML, or has no version
//! or a version this app doesn't know, is unusable.

use std::collections::HashMap;
use std::fmt;

use serde::Serialize;

use super::{
    ChordBass, ChordRoot, MAX_CHORD_BEATS, Progression, ProgressionChord, TimeSignature,
    format_shape, parse_shape,
};
use crate::catalog_file::{is_kebab_case, new_id};
use crate::notes::{Key, Mode, NoteName};

/// The version of `progressions.toml` this app writes and reads.
pub const PROGRESSIONS_VERSION: i64 = 1;

/// Why `progressions.toml` can't be used at all.
#[derive(Debug, Clone, PartialEq, Eq)]
#[non_exhaustive]
pub enum ProgressionFileError {
    /// Not TOML; the message says where.
    NotToml(String),
    /// No `version`, or not a whole number.
    NoVersion,
    /// A version this app doesn't read (a newer app wrote it).
    UnsupportedVersion(i64),
}

impl fmt::Display for ProgressionFileError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotToml(message) => write!(f, "not valid TOML: {message}"),
            Self::NoVersion => f.write_str("no version = 1 at the top"),
            Self::UnsupportedVersion(version) => write!(
                f,
                "version {version} is not supported (this app reads version {PROGRESSIONS_VERSION})"
            ),
        }
    }
}

impl std::error::Error for ProgressionFileError {}

/// Something in `progressions.toml` that was dropped or replaced by its default.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProgressionWarning {
    /// The `[[progression]]` (0-based), or `None` for the file as a whole.
    pub progression: Option<usize>,
    /// The progression's `id`, if it has a string one.
    pub id: Option<String>,
    /// The `[[progression.chord]]` (0-based) within it, if the warning is about one.
    pub chord: Option<usize>,
    pub message: String,
}

impl fmt::Display for ProgressionWarning {
    /// `progression 2 ("blues"), chord 3: …`, numbered from 1 as in the file.
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        if let Some(progression) = self.progression {
            write!(f, "progression {}", progression + 1)?;
            if let Some(id) = &self.id {
                write!(f, " ({id:?})")?;
            }
            if let Some(chord) = self.chord {
                write!(f, ", chord {}", chord + 1)?;
            }
            f.write_str(": ")?;
        }
        f.write_str(&self.message)
    }
}

/// What [`parse_progressions`] read.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct ParsedProgressions {
    pub progressions: Vec<Progression>,
    pub warnings: Vec<ProgressionWarning>,
}

/// The key a progression without one is in.
fn default_key() -> Key {
    Key::new(NoteName::from_fifths(0).expect("C"), Mode::Major).expect("C major")
}

/// Reads `progressions.toml` (see the module docs). Chord ids are not checked against a
/// catalog here: a chord the catalog lacks is reported where it is named.
pub fn parse_progressions(toml: &str) -> Result<ParsedProgressions, ProgressionFileError> {
    let mut root = toml.parse::<toml::Table>().map_err(|error| {
        let line = error
            .span()
            .map(|span| toml[..span.start].matches('\n').count() + 1);
        ProgressionFileError::NotToml(match line {
            Some(line) => format!("line {line}: {}", error.message()),
            None => error.message().to_owned(),
        })
    })?;
    match root.remove("version") {
        Some(toml::Value::Integer(PROGRESSIONS_VERSION)) => {}
        Some(toml::Value::Integer(version)) => {
            return Err(ProgressionFileError::UnsupportedVersion(version));
        }
        _ => return Err(ProgressionFileError::NoVersion),
    }

    let mut parsed = ParsedProgressions::default();
    let file_warning = |message: String| ProgressionWarning {
        progression: None,
        id: None,
        chord: None,
        message,
    };
    let items = match root.remove("progression") {
        None => Vec::new(),
        Some(toml::Value::Array(items)) => items,
        Some(_) => {
            parsed.warnings.push(file_warning(
                "\"progression\" must be a list of [[progression]] tables; none were read"
                    .to_owned(),
            ));
            Vec::new()
        }
    };
    for key in root.keys() {
        parsed.warnings.push(file_warning(format!(
            "unknown key {key:?} is ignored (the file holds version and [[progression]] tables)"
        )));
    }

    let mut seen: HashMap<String, usize> = HashMap::new();
    for (index, item) in items.into_iter().enumerate() {
        let mut reader = ItemReader {
            index,
            id: None,
            warnings: &mut parsed.warnings,
        };
        let Some(progression) = reader.progression(item) else {
            continue;
        };
        if let Some(first) = seen.get(&progression.id) {
            let message = format!("duplicate id, already used by progression {}", first + 1);
            reader.warn(None, format!("{message}; skipped"));
            continue;
        }
        seen.insert(progression.id.clone(), index);
        parsed.progressions.push(progression);
    }
    Ok(parsed)
}

/// Reads one `[[progression]]`, collecting warnings.
struct ItemReader<'a> {
    index: usize,
    id: Option<String>,
    warnings: &'a mut Vec<ProgressionWarning>,
}

impl ItemReader<'_> {
    fn warn(&mut self, chord: Option<usize>, message: String) {
        self.warnings.push(ProgressionWarning {
            progression: Some(self.index),
            id: self.id.clone(),
            chord,
            message,
        });
    }

    fn progression(&mut self, item: toml::Value) -> Option<Progression> {
        let toml::Value::Table(mut table) = item else {
            self.warn(None, "not a table; skipped".to_owned());
            return None;
        };
        self.id = table
            .get("id")
            .and_then(toml::Value::as_str)
            .map(str::to_owned);
        let id = match table.remove("id") {
            Some(toml::Value::String(id)) if is_kebab_case(&id) => id,
            Some(_) => {
                self.warn(
                    None,
                    "id must be lowercase kebab-case (e.g. \"my-blues\"); skipped".to_owned(),
                );
                return None;
            }
            None => {
                self.warn(None, "no id; skipped".to_owned());
                return None;
            }
        };
        let name = match table.remove("name") {
            Some(toml::Value::String(name)) if !name.trim().is_empty() => name,
            other => {
                if other.is_some() {
                    self.warn(None, "name must be text; the id is used".to_owned());
                }
                id.clone()
            }
        };
        let key = match table.remove("key") {
            None => default_key(),
            Some(value) => match value.as_str().map(str::parse::<Key>) {
                Some(Ok(key)) => key,
                Some(Err(error)) => {
                    self.warn(None, format!("{error}; C major is used"));
                    default_key()
                }
                None => {
                    self.warn(
                        None,
                        "key must be text such as \"C major\"; C major is used".to_owned(),
                    );
                    default_key()
                }
            },
        };
        let time = match table.remove("time") {
            None => TimeSignature::COMMON,
            Some(value) => match value.as_str().map(str::parse::<TimeSignature>) {
                Some(Ok(time)) => time,
                Some(Err(error)) => {
                    self.warn(None, format!("{error}; 4/4 is used"));
                    TimeSignature::COMMON
                }
                None => {
                    self.warn(
                        None,
                        "time must be text such as \"4/4\"; 4/4 is used".to_owned(),
                    );
                    TimeSignature::COMMON
                }
            },
        };
        let chords = match table.remove("chord") {
            None => Vec::new(),
            Some(toml::Value::Array(chords)) => chords
                .into_iter()
                .enumerate()
                .filter_map(|(index, chord)| self.chord(index, chord, time))
                .collect(),
            Some(_) => {
                self.warn(
                    None,
                    "\"chord\" must be a list of [[progression.chord]] tables; no chords were read"
                        .to_owned(),
                );
                Vec::new()
            }
        };
        for key in table.keys() {
            self.warn(None, format!("unknown key {key:?} is ignored"));
        }
        Some(Progression {
            id,
            name,
            key,
            time,
            chords,
        })
    }

    fn chord(
        &mut self,
        index: usize,
        chord: toml::Value,
        time: TimeSignature,
    ) -> Option<ProgressionChord> {
        let toml::Value::Table(mut table) = chord else {
            self.warn(Some(index), "not a table; skipped".to_owned());
            return None;
        };
        let root = match table.remove("root") {
            Some(toml::Value::String(root)) => match root.parse::<ChordRoot>() {
                Ok(root) => root,
                Err(error) => {
                    self.warn(Some(index), format!("{error}; skipped"));
                    return None;
                }
            },
            Some(_) => {
                self.warn(Some(index), "root must be text; skipped".to_owned());
                return None;
            }
            None => {
                self.warn(Some(index), "no root; skipped".to_owned());
                return None;
            }
        };
        let chord_id = match table.remove("chord") {
            Some(toml::Value::String(id)) if is_kebab_case(&id) => id,
            Some(_) => {
                self.warn(
                    Some(index),
                    "chord must be a chord id (lowercase kebab-case, e.g. \"maj7\"); skipped"
                        .to_owned(),
                );
                return None;
            }
            None => {
                self.warn(Some(index), "no chord; skipped".to_owned());
                return None;
            }
        };
        let bar = u16::from(time.beats());
        let beats = match table.remove("beats") {
            None => bar,
            Some(toml::Value::Integer(beats))
                if (1..=i64::from(MAX_CHORD_BEATS)).contains(&beats) =>
            {
                beats as u16
            }
            Some(_) => {
                self.warn(
                    Some(index),
                    format!("beats must be a whole number from 1 to {MAX_CHORD_BEATS}; one bar ({bar}) is used"),
                );
                bar
            }
        };
        let bass = match table.remove("bass") {
            None => None,
            Some(value) => match value.as_str().map(str::parse::<ChordBass>) {
                Some(Ok(bass)) => Some(bass),
                Some(Err(error)) => {
                    self.warn(Some(index), format!("{error}; no bass is used"));
                    None
                }
                None => {
                    self.warn(Some(index), "bass must be text; no bass is used".to_owned());
                    None
                }
            },
        };
        let shape = match table.remove("shape") {
            None => None,
            Some(value) => match value.as_str().map(parse_shape) {
                Some(Ok(shape)) => Some(shape),
                Some(Err(error)) => {
                    self.warn(Some(index), format!("{error}; the shape is not locked"));
                    None
                }
                None => {
                    self.warn(
                        Some(index),
                        "shape must be text such as \"x,3,2,0,1,0\"; the shape is not locked"
                            .to_owned(),
                    );
                    None
                }
            },
        };
        for key in table.keys() {
            self.warn(Some(index), format!("unknown key {key:?} is ignored"));
        }
        Some(ProgressionChord {
            root,
            chord_id,
            beats,
            bass,
            shape,
        })
    }
}

const WRITTEN_HEADER: &str = "\
# Your progressions, written by Chords & Scales.
# You can edit this file while the app is closed; the app doesn't keep comments when it saves.
";

#[derive(Serialize)]
struct WrittenFile<'a> {
    version: i64,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    progression: Vec<WrittenProgression<'a>>,
}

#[derive(Serialize)]
struct WrittenProgression<'a> {
    id: &'a str,
    name: &'a str,
    key: String,
    time: String,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    chord: Vec<WrittenChord<'a>>,
}

#[derive(Serialize)]
struct WrittenChord<'a> {
    root: String,
    chord: &'a str,
    beats: u16,
    #[serde(skip_serializing_if = "Option::is_none")]
    bass: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    shape: Option<String>,
}

/// Why [`write_progressions`] refused a list: it would not read back as it is.
#[derive(Debug, Clone, PartialEq, Eq)]
#[non_exhaustive]
pub enum ProgressionWriteError {
    /// An id that is not lowercase kebab-case.
    Id(String),
    /// Two progressions with this id.
    DuplicateId(String),
    /// The progression with this id has a blank name.
    BlankName(String),
    /// Chord `chord` (0-based) of the progression with this id lasts no beats or more than
    /// [`MAX_CHORD_BEATS`].
    Beats { id: String, chord: usize },
    /// Chord `chord` (0-based) of the progression with this id has a shape of the wrong length
    /// or past [`MAX_SHAPE_FRET`](super::MAX_SHAPE_FRET).
    Shape { id: String, chord: usize },
    /// Chord `chord` (0-based) of the progression with this id has a chord id that is not
    /// lowercase kebab-case.
    ChordId { id: String, chord: usize },
}

impl fmt::Display for ProgressionWriteError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Id(id) => write!(
                f,
                "{id:?} is not an id (lowercase kebab-case, e.g. my-blues)"
            ),
            Self::DuplicateId(id) => write!(f, "two progressions have the id {id:?}"),
            Self::BlankName(id) => write!(f, "progression {id:?} has no name"),
            Self::Beats { id, chord } => write!(
                f,
                "chord {} of progression {id:?} must last 1 to {MAX_CHORD_BEATS} beats",
                chord + 1
            ),
            Self::Shape { id, chord } => write!(
                f,
                "chord {} of progression {id:?} has a shape that is not 4 to 9 frets of 0 to {}",
                chord + 1,
                super::MAX_SHAPE_FRET
            ),
            Self::ChordId { id, chord } => write!(
                f,
                "chord {} of progression {id:?} has no chord id (lowercase kebab-case)",
                chord + 1
            ),
        }
    }
}

impl std::error::Error for ProgressionWriteError {}

/// Checks that `progressions` would read back as they are.
fn check(progressions: &[Progression]) -> Result<(), ProgressionWriteError> {
    let mut ids = std::collections::HashSet::new();
    for progression in progressions {
        let id = &progression.id;
        if !is_kebab_case(id) {
            return Err(ProgressionWriteError::Id(id.clone()));
        }
        if !ids.insert(id.as_str()) {
            return Err(ProgressionWriteError::DuplicateId(id.clone()));
        }
        if progression.name.trim().is_empty() {
            return Err(ProgressionWriteError::BlankName(id.clone()));
        }
        for (chord, item) in progression.chords.iter().enumerate() {
            let id = id.clone();
            if !is_kebab_case(&item.chord_id) {
                return Err(ProgressionWriteError::ChordId { id, chord });
            }
            if !(1..=MAX_CHORD_BEATS).contains(&item.beats) {
                return Err(ProgressionWriteError::Beats { id, chord });
            }
            if let Some(shape) = &item.shape
                && parse_shape(&format_shape(shape)).as_ref() != Ok(shape)
            {
                return Err(ProgressionWriteError::Shape { id, chord });
            }
        }
    }
    Ok(())
}

/// The text of `progressions.toml` for `progressions`, in order (see the module docs). Values
/// are ASCII (`Eb major`, `b6`), as typed in a file. Refuses what would not read back as it
/// is: a bad or duplicate id, a blank name, a chord of no beats or too many, a bad shape.
pub fn write_progressions(progressions: &[Progression]) -> Result<String, ProgressionWriteError> {
    check(progressions)?;
    let file = WrittenFile {
        version: PROGRESSIONS_VERSION,
        progression: progressions
            .iter()
            .map(|progression| WrittenProgression {
                id: &progression.id,
                name: &progression.name,
                key: progression.key.to_string(),
                time: progression.time.to_string(),
                chord: progression
                    .chords
                    .iter()
                    .map(|chord| WrittenChord {
                        root: chord.root.to_string(),
                        chord: &chord.chord_id,
                        beats: chord.beats,
                        bass: chord.bass.map(|bass| bass.to_string()),
                        shape: chord.shape.as_deref().map(format_shape),
                    })
                    .collect(),
            })
            .collect(),
    };
    let body = toml::to_string(&file).expect("progressions are valid TOML");
    Ok(format!("{WRITTEN_HEADER}\n{body}"))
}

/// The id for a new progression called `name`: its kebab-case slug (`"My Blues"` →
/// `my-blues`), with `-2`, `-3`, … while one of `progressions` has it.
pub fn new_progression_id(name: &str, progressions: &[Progression]) -> String {
    new_id(name, |id| {
        progressions.iter().any(|progression| progression.id == id)
    })
}
