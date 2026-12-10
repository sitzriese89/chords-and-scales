//! The suggestion rules (`crates/theory/data/progression-rules.toml`, ADR-5, ADR-81): read and
//! checked whole, as the built-in progressions are. The file's format is described at its top.

use std::fmt;
use std::sync::OnceLock;

use serde::Deserialize;

use super::SubstituteKind;
use crate::chords::ChordCatalog;
use crate::notes::{Degree, Interval};
use crate::progressions::HarmonicFunction;
use crate::scales::ScaleCatalog;
use crate::tags::TagRules;

/// The built-in rules, embedded at build time.
const BUILTIN_TOML: &str = include_str!("../../../data/progression-rules.toml");

/// A chord's quality, by its 3rd, 5th and 7th (the `quality` condition).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Quality {
    Major,
    Minor,
    MajorSeventh,
    MinorSeventh,
    Dominant,
    HalfDiminished,
    Diminished,
}

impl Quality {
    const ALL: [Quality; 7] = [
        Self::Major,
        Self::Minor,
        Self::MajorSeventh,
        Self::MinorSeventh,
        Self::Dominant,
        Self::HalfDiminished,
        Self::Diminished,
    ];

    fn id(self) -> &'static str {
        match self {
            Self::Major => "major",
            Self::Minor => "minor",
            Self::MajorSeventh => "major-seventh",
            Self::MinorSeventh => "minor-seventh",
            Self::Dominant => "dominant",
            Self::HalfDiminished => "half-diminished",
            Self::Diminished => "diminished",
        }
    }

    /// The quality of a chord with these intervals (bit `n` for `n` semitones above the
    /// root), or `None` (suspended, power, augmented, minor-major 7th chords).
    pub(crate) fn of(intervals: u16) -> Option<Self> {
        let has = |semitones: u8| intervals & 1 << semitones != 0;
        let major = has(4);
        let minor = has(3) && !major;
        let seventh = if has(11) {
            Some(11)
        } else if has(10) {
            Some(10)
        } else {
            None
        };
        match (major, minor, has(7), has(6), seventh) {
            (true, _, _, _, Some(10)) => Some(Self::Dominant),
            (true, _, _, _, Some(_)) => Some(Self::MajorSeventh),
            (true, _, true, _, None) => Some(Self::Major),
            (_, true, true, _, Some(10)) => Some(Self::MinorSeventh),
            (_, true, true, _, None) => Some(Self::Minor),
            (_, true, false, true, Some(10)) => Some(Self::HalfDiminished),
            (_, true, false, true, None) => Some(Self::Diminished),
            _ => None,
        }
    }
}

/// Where the analysis puts a chord (the `place` condition).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum PlaceKind {
    Degree,
    Secondary,
    TritoneSubstitute,
}

/// Which resolutions the `target` condition accepts.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum TargetCondition {
    Any,
    Tonic,
    Other,
}

/// A 3rd: the `target-third` condition.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Third {
    Major,
    Minor,
}

/// The conditions of a rule's `when`; an empty list or `None` holds for every chord.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct Conditions {
    pub quality: Vec<Quality>,
    pub function: Vec<HarmonicFunction>,
    pub degree: Vec<Degree>,
    /// Semitones of the root above the tonic, 0 … 11.
    pub root: Vec<u8>,
    pub place: Vec<PlaceKind>,
    pub target: Option<TargetCondition>,
    pub target_third: Option<Third>,
    pub diatonic: Option<bool>,
}

/// Where a suggested chord's root is.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum RootRule {
    /// A degree of the key (its own degrees).
    Degree(Degree),
    /// Semitones above the chord's root.
    Interval(u8),
    /// Semitones above the root of the chord it resolves to.
    Target(u8),
}

/// Which chord a suggested chord is.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum ChordIdRule {
    /// The original chord's id.
    Same,
    /// This id, or `seventh` when the original has a 7th.
    Id {
        triad: String,
        seventh: Option<String>,
    },
    /// The key's own chord on the root, triad or seventh as the original is.
    Key,
}

/// A suggested chord: a root and a chord.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ChordRule {
    pub root: RootRule,
    pub chord: ChordIdRule,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct SubstituteRule {
    pub kind: SubstituteKind,
    pub reason: String,
    pub tag: Option<String>,
    pub when: Conditions,
    pub chords: Vec<ChordRule>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct NextRule {
    pub reason: String,
    pub tag: Option<String>,
    pub when: Conditions,
    pub chord: ChordRule,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ScaleRule {
    pub when: Conditions,
    pub scales: Vec<String>,
}

/// The rules of a `progression-rules.toml`, in file order.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct ProgressionRules {
    pub substitutes: Vec<SubstituteRule>,
    pub next: Vec<NextRule>,
    pub scales: Vec<ScaleRule>,
}

/// Why an entry of the rules file is not valid.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct RuleError {
    /// `substitute 3`, `next 1`, `chord-scale 2` (numbered from 1), or `None` for the file.
    pub item: Option<String>,
    pub message: String,
}

impl fmt::Display for RuleError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        if let Some(item) = &self.item {
            write!(f, "{item}: ")?;
        }
        f.write_str(&self.message)
    }
}

#[derive(Deserialize, Default)]
#[serde(deny_unknown_fields, rename_all = "kebab-case")]
struct WhenEntry {
    #[serde(default)]
    quality: Vec<String>,
    #[serde(default)]
    function: Vec<String>,
    #[serde(default)]
    degree: Vec<String>,
    #[serde(default)]
    root: Vec<String>,
    #[serde(default)]
    place: Vec<String>,
    target: Option<String>,
    target_third: Option<String>,
    diatonic: Option<bool>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ChordEntry {
    degree: Option<String>,
    interval: Option<String>,
    target: Option<String>,
    chord: Option<String>,
    seventh: Option<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct SubstituteEntry {
    kind: String,
    reason: String,
    tag: Option<String>,
    #[serde(default)]
    when: WhenEntry,
    chords: Vec<ChordEntry>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct NextEntry {
    reason: String,
    tag: Option<String>,
    #[serde(default)]
    when: WhenEntry,
    chord: ChordEntry,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ScaleEntry {
    #[serde(default)]
    when: WhenEntry,
    scales: Vec<String>,
}

/// What the entries are checked against.
struct Known<'a> {
    chords: &'a ChordCatalog,
    scales: &'a ScaleCatalog,
    tags: &'a TagRules,
}

/// Collects one entry's errors.
#[derive(Default)]
struct Errors(Vec<String>);

impl Errors {
    fn push(&mut self, message: String) {
        self.0.push(message);
    }

    /// Each of `texts` read by `read`, or an error naming `field`.
    fn each<T>(
        &mut self,
        field: &str,
        texts: &[String],
        read: impl Fn(&str) -> Option<T>,
    ) -> Vec<T> {
        texts
            .iter()
            .filter_map(|text| {
                let value = read(text);
                if value.is_none() {
                    self.push(format!("{field}: {text:?} is not one"));
                }
                value
            })
            .collect()
    }
}

fn function_of(id: &str) -> Option<HarmonicFunction> {
    [
        HarmonicFunction::Tonic,
        HarmonicFunction::Subdominant,
        HarmonicFunction::Dominant,
    ]
    .into_iter()
    .find(|function| function.id() == id)
}

fn semitones(text: &str) -> Option<u8> {
    text.parse::<Interval>()
        .ok()
        .map(|interval| interval.semitones() % 12)
}

impl WhenEntry {
    fn build(&self, errors: &mut Errors) -> Conditions {
        let quality = errors.each("quality", &self.quality, |text| {
            Quality::ALL.into_iter().find(|q| q.id() == text)
        });
        let function = errors.each("function", &self.function, function_of);
        let degree = errors.each("degree", &self.degree, |text| text.parse().ok());
        let root = errors.each("root", &self.root, semitones);
        let place = errors.each("place", &self.place, |text| match text {
            "degree" => Some(PlaceKind::Degree),
            "secondary" => Some(PlaceKind::Secondary),
            "tritone-substitute" => Some(PlaceKind::TritoneSubstitute),
            _ => None,
        });
        let target = self.target.as_deref().and_then(|text| {
            let target = match text {
                "any" => Some(TargetCondition::Any),
                "tonic" => Some(TargetCondition::Tonic),
                "other" => Some(TargetCondition::Other),
                _ => None,
            };
            if target.is_none() {
                errors.push(format!(
                    "target: {text:?} is not \"any\", \"tonic\" or \"other\""
                ));
            }
            target
        });
        let target_third = self.target_third.as_deref().and_then(|text| {
            let third = match text {
                "major" => Some(Third::Major),
                "minor" => Some(Third::Minor),
                _ => None,
            };
            if third.is_none() {
                errors.push(format!(
                    "target-third: {text:?} is not \"major\" or \"minor\""
                ));
            }
            third
        });
        if target_third.is_some() && target.is_none() {
            errors.push("target-third needs a target condition".to_owned());
        }
        Conditions {
            quality,
            function,
            degree,
            root,
            place,
            target,
            target_third,
            diatonic: self.diatonic,
        }
    }
}

impl ChordEntry {
    fn build(&self, when: &Conditions, known: &Known, errors: &mut Errors) -> Option<ChordRule> {
        let root = match (&self.degree, &self.interval, &self.target) {
            (Some(text), None, None) => match text.parse::<Degree>() {
                Ok(degree) => Some(RootRule::Degree(degree)),
                Err(_) => {
                    errors.push(format!("degree: {text:?} is not a degree such as 4 or b6"));
                    None
                }
            },
            (None, Some(text), None) => semitones(text).map(RootRule::Interval).or_else(|| {
                errors.push(format!("interval: {text:?} is not an interval such as b5"));
                None
            }),
            (None, None, Some(text)) => {
                if when.target.is_none() {
                    errors.push("a root from the target needs a target condition".to_owned());
                }
                semitones(text).map(RootRule::Target).or_else(|| {
                    errors.push(format!("target: {text:?} is not an interval such as 2"));
                    None
                })
            }
            _ => {
                errors.push("a chord needs one of degree, interval or target".to_owned());
                None
            }
        };
        let mut known_chord = |id: &str| {
            if known.chords.get(id).is_none() {
                errors.push(format!("chord {id:?} is not a built-in chord"));
            }
        };
        let chord = match (self.chord.as_deref(), &self.seventh) {
            (Some("same"), None) => ChordIdRule::Same,
            (Some("same"), Some(_)) => {
                errors.push("seventh goes with a chord id, not \"same\"".to_owned());
                ChordIdRule::Same
            }
            (Some(id), seventh) => {
                known_chord(id);
                if let Some(seventh) = seventh {
                    known_chord(seventh);
                }
                ChordIdRule::Id {
                    triad: id.to_owned(),
                    seventh: seventh.clone(),
                }
            }
            (None, Some(_)) => {
                errors.push("seventh needs a chord id".to_owned());
                ChordIdRule::Key
            }
            (None, None) => ChordIdRule::Key,
        };
        root.map(|root| ChordRule { root, chord })
    }
}

fn check_reason(reason: &str, errors: &mut Errors) {
    if reason.trim().is_empty() {
        errors.push("reason is blank".to_owned());
    }
}

fn check_tag(tag: Option<&str>, known: &Known, errors: &mut Errors) {
    if let Some(tag) = tag
        && known.tags.get(tag).is_none()
    {
        errors.push(format!("tag {tag:?} is not a mood tag of the tag rules"));
    }
}

impl SubstituteEntry {
    fn build(self, known: &Known) -> Result<SubstituteRule, Vec<String>> {
        let mut errors = Errors::default();
        let kind = SubstituteKind::from_id(&self.kind);
        if kind.is_none() {
            errors.push(format!("kind {:?} is not a substitute kind", self.kind));
        }
        check_reason(&self.reason, &mut errors);
        check_tag(self.tag.as_deref(), known, &mut errors);
        let when = self.when.build(&mut errors);
        if self.chords.is_empty() {
            errors.push("no chords".to_owned());
        }
        let chords: Vec<ChordRule> = self
            .chords
            .iter()
            .filter_map(|chord| chord.build(&when, known, &mut errors))
            .collect();
        match kind {
            Some(kind) if errors.0.is_empty() => Ok(SubstituteRule {
                kind,
                reason: self.reason,
                tag: self.tag,
                when,
                chords,
            }),
            _ => Err(errors.0),
        }
    }
}

impl NextEntry {
    fn build(self, known: &Known) -> Result<NextRule, Vec<String>> {
        let mut errors = Errors::default();
        check_reason(&self.reason, &mut errors);
        check_tag(self.tag.as_deref(), known, &mut errors);
        let when = self.when.build(&mut errors);
        let chord = self.chord.build(&when, known, &mut errors);
        match chord {
            Some(chord) if errors.0.is_empty() => Ok(NextRule {
                reason: self.reason,
                tag: self.tag,
                when,
                chord,
            }),
            _ => Err(errors.0),
        }
    }
}

impl ScaleEntry {
    fn build(self, known: &Known) -> Result<ScaleRule, Vec<String>> {
        let mut errors = Errors::default();
        let when = self.when.build(&mut errors);
        if self.scales.is_empty() {
            errors.push("no scales".to_owned());
        }
        for id in &self.scales {
            if known.scales.get(id).is_none() {
                errors.push(format!("scale {id:?} is not a built-in scale"));
            }
        }
        if errors.0.is_empty() {
            Ok(ScaleRule {
                when,
                scales: self.scales,
            })
        } else {
            Err(errors.0)
        }
    }
}

/// Reads a rules file against `chords`, `scales` and `tags`: the valid rules, and an error for
/// each way an entry, or the file, is wrong.
pub(crate) fn parse_rules(
    toml: &str,
    chords: &ChordCatalog,
    scales: &ScaleCatalog,
    tags: &TagRules,
) -> (ProgressionRules, Vec<RuleError>) {
    let known = Known {
        chords,
        scales,
        tags,
    };
    let mut rules = ProgressionRules::default();
    let mut errors = Vec::new();
    let mut root = match toml.parse::<toml::Table>() {
        Ok(root) => root,
        Err(error) => {
            errors.push(RuleError {
                item: None,
                message: format!("not valid TOML: {}", error.message()),
            });
            return (rules, errors);
        }
    };
    let mut list = |name: &str| match root.remove(name) {
        None => Vec::new(),
        Some(toml::Value::Array(items)) => items,
        Some(_) => {
            errors.push(RuleError {
                item: None,
                message: format!("{name:?} must be a list of [[{name}]] tables"),
            });
            Vec::new()
        }
    };
    let substitutes = list("substitute");
    let next = list("next");
    let scales_list = list("chord-scale");
    for key in root.keys() {
        errors.push(RuleError {
            item: None,
            message: format!("unknown key {key:?}"),
        });
    }

    /// Reads each item of a list as `E` and builds it, collecting errors under `name n`.
    fn read<E: for<'de> Deserialize<'de>, R>(
        name: &str,
        items: Vec<toml::Value>,
        build: impl Fn(E) -> Result<R, Vec<String>>,
        errors: &mut Vec<RuleError>,
    ) -> Vec<R> {
        let mut built = Vec::new();
        for (index, item) in items.into_iter().enumerate() {
            let item_name = Some(format!("{name} {}", index + 1));
            let result = E::deserialize(item)
                .map_err(|error| vec![error.message().to_owned()])
                .and_then(&build);
            match result {
                Ok(rule) => built.push(rule),
                Err(messages) => errors.extend(messages.into_iter().map(|message| RuleError {
                    item: item_name.clone(),
                    message,
                })),
            }
        }
        built
    }

    rules.substitutes = read(
        "substitute",
        substitutes,
        |entry: SubstituteEntry| entry.build(&known),
        &mut errors,
    );
    rules.next = read(
        "next",
        next,
        |entry: NextEntry| entry.build(&known),
        &mut errors,
    );
    rules.scales = read(
        "chord-scale",
        scales_list,
        |entry: ScaleEntry| entry.build(&known),
        &mut errors,
    );
    (rules, errors)
}

/// The built-in rules, read against the built-in chords, scales and tag rules. Their validity
/// is checked by the `builtin_progression_rules_are_valid` test.
pub(crate) fn builtin_rules() -> &'static ProgressionRules {
    static BUILTIN: OnceLock<ProgressionRules> = OnceLock::new();
    BUILTIN.get_or_init(|| {
        let (rules, errors) = builtin_parse();
        if let Some(error) = errors.first() {
            panic!("invalid built-in progression rules: {error}");
        }
        rules
    })
}

/// The built-in file read against the built-ins, errors included.
pub(crate) fn builtin_parse() -> (ProgressionRules, Vec<RuleError>) {
    parse_rules(
        BUILTIN_TOML,
        ChordCatalog::builtin(),
        ScaleCatalog::builtin(),
        TagRules::builtin(),
    )
}
