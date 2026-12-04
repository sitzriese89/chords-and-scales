use crate::notes::{Key, Mode};

/// The number of places on the circle of fifths.
pub const CIRCLE_PLACES: usize = 12;

/// The keys of `mode` round the circle of fifths, clockwise from twelve o'clock: place 0 has no
/// sharps or flats, each place clockwise one sharp more (or one flat fewer). Places 1 … 5 are
/// the sharp keys, 7 … 11 the flat keys, and place 6 has both names, sharps first. Major: C G D
/// A E B F♯/G♭ D♭ A♭ E♭ B♭ F; minor: A E B F♯ C♯ G♯ D♯/E♭ B♭ F C G D; Locrian (the
/// diminished chords' ring): B F♯ C♯ G♯ D♯ A♯ E♯/F C G D A E.
///
/// Reversed (place 0 first, then 11 … 1), it is the circle of fourths.
pub fn circle_of_fifths(mode: Mode) -> Vec<Vec<Key>> {
    let keys = Key::list(mode);
    let by_signature = |fifths: i32| keys[(fifths + 7) as usize];
    (0..CIRCLE_PLACES as i32)
        .map(|place| match place {
            0..=5 => vec![by_signature(place)],
            6 => vec![by_signature(6), by_signature(-6)],
            _ => vec![by_signature(place - 12)],
        })
        .collect()
}

/// The place (0 … 11) of `key` on its mode's circle ([`circle_of_fifths`]): its signature
/// counted round the circle, so a key and its enharmonic partner share a place (C♯ and D♭
/// major are both at 7), and so does any key of the same signature in another mode (C major,
/// A minor and B Locrian at 0).
pub fn circle_place(key: Key) -> usize {
    i32::from(key.signature().fifths()).rem_euclid(CIRCLE_PLACES as i32) as usize
}
