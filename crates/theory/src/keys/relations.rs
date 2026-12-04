use crate::notes::{Interval, Key, Mode};

/// How a key relates to another ([`related_keys`]).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Relation {
    /// The same signature, major or minor: C major ↔ A minor.
    Relative,
    /// The key on the dominant, in the same mode: one sharp more (G major for C major, E minor
    /// for A minor).
    Dominant,
    /// The dominant key's relative: E minor for C major.
    DominantRelative,
    /// The key on the subdominant, in the same mode: one flat more (F major for C major).
    Subdominant,
    /// The subdominant key's relative: D minor for C major.
    SubdominantRelative,
    /// The same tonic, major or minor, with another signature: C minor for C major.
    Parallel,
}

impl Relation {
    /// The id for the WASM boundary: `relative`, `dominant`, `dominant-relative`,
    /// `subdominant`, `subdominant-relative`, `parallel`.
    pub fn id(self) -> &'static str {
        match self {
            Self::Relative => "relative",
            Self::Dominant => "dominant",
            Self::DominantRelative => "dominant-relative",
            Self::Subdominant => "subdominant",
            Self::SubdominantRelative => "subdominant-relative",
            Self::Parallel => "parallel",
        }
    }

    /// Whether keys this related are closely related: all but the parallel key, so their
    /// signatures differ by at most one sharp or flat.
    pub fn is_close(self) -> bool {
        self != Self::Parallel
    }
}

/// A key and how it relates to the key it was found for.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct RelatedKey {
    pub relation: Relation,
    pub key: Key,
}

/// The keys related to `key`, in this order: relative, dominant, its relative, subdominant,
/// its relative, parallel. All but the parallel keys are the **closely related keys**, whose
/// signatures are within one of `key`'s ([`Relation::is_close`]). For C major: A minor, G
/// major, E minor, F major, D minor, C minor.
///
/// Relatives and parallels are major and minor keys: a mode has two of each (D Dorian: C major
/// and A minor; D major and D minor), harmonic and melodic minor have the natural minor's
/// relative and the parallel major. Each related key is named with at most seven sharps or
/// flats, as the key lists are ([`Key::list`]): C♯ major's dominant is A♭ major, not G♯ major.
/// A relation that can't be spelled is left out.
pub fn related_keys(key: Key) -> Vec<RelatedKey> {
    let related = |relation, keys: Vec<Key>| {
        keys.into_iter()
            .map(move |key| RelatedKey { relation, key })
    };
    let dominant = moved(key, "5");
    let subdominant = moved(key, "4");
    let mut keys: Vec<RelatedKey> = related(Relation::Relative, relatives(key)).collect();
    if let Some(dominant) = dominant {
        keys.push(RelatedKey {
            relation: Relation::Dominant,
            key: listed(dominant),
        });
        keys.extend(related(Relation::DominantRelative, relatives(dominant)));
    }
    if let Some(subdominant) = subdominant {
        keys.push(RelatedKey {
            relation: Relation::Subdominant,
            key: listed(subdominant),
        });
        keys.extend(related(
            Relation::SubdominantRelative,
            relatives(subdominant),
        ));
    }
    keys.extend(related(Relation::Parallel, parallels(key)));
    keys
}

/// The major key with `key`'s signature, whose scale `key`'s mode is a mode of: B♭ major for C
/// Dorian, C major for B Locrian (the major key itself for a major key). It keeps `key`'s
/// letters, so a key past seven sharps or flats has a parent past them too (C♯ Lydian: G♯
/// major). Harmonic and melodic minor give their relative major. `None` if the parent would
/// need more than a double sharp or flat.
pub fn parent_key(key: Key) -> Option<Key> {
    key.relative(Mode::Major)
}

/// The key of the same mode a fifth (`"5"`) or fourth (`"4"`) above `key`'s tonic.
fn moved(key: Key, interval: &str) -> Option<Key> {
    let interval: Interval = interval.parse().expect("a valid interval label");
    Key::new(key.tonic().up(interval)?, key.mode())
}

/// `key`, or its enharmonic partner if `key` has more than seven sharps or flats.
fn listed(key: Key) -> Key {
    if key.signature().fifths().abs() <= 7 {
        key
    } else {
        key.enharmonic().unwrap_or(key)
    }
}

/// The major and minor keys with `key`'s signature on another tonic.
fn relatives(key: Key) -> Vec<Key> {
    [Mode::Major, Mode::Minor]
        .into_iter()
        .filter(|&mode| mode != key.mode())
        .filter_map(|mode| key.relative(mode))
        .filter(|other| other.tonic() != key.tonic())
        .map(listed)
        .collect()
}

/// The major and minor keys on `key`'s tonic with another signature.
fn parallels(key: Key) -> Vec<Key> {
    [Mode::Major, Mode::Minor]
        .into_iter()
        .filter(|&mode| mode != key.mode())
        .filter_map(|mode| key.parallel(mode))
        .filter(|other| other.signature() != key.signature())
        .map(listed)
        .collect()
}
