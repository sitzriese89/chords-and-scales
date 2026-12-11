/**
 * What the Progressions page's playback plays (SPEC §5.12, ADR-87): for each chord of the
 * progression the notes of the shape to sound, lowest string first, and the progression as the
 * transport (`audio/transport.ts`) takes it.
 *
 * The shapes are the strip's: `ProgressionState.led` is the one place they are chosen (the core's
 * voice leading in the mode the user picked, with the window and the locks), so playback and the
 * strip always agree. This file only turns them into pitches. No theory here.
 */
import { shapePitches } from '../chords/strum';
import type { TransportChord, TransportPlan } from '../audio';
import type { ProgressionData, VoiceLeading } from '../theory';
import { beatsPerBar } from './state.svelte';

/**
 * The notes of each chord's shape, lowest string first, as MIDI numbers; null for a chord the
 * core has no playable shape for (it is silent). Empty while there is no result (`led` null).
 */
export function playbackPitches(led: VoiceLeading | null): (number[] | null)[] {
  return led?.chords.map((chord) => (chord.voicing ? shapePitches(chord.voicing) : null)) ?? [];
}

/** The progression's chords placed in beats, each with the pitches to play for it. */
export function playbackPlan(
  progression: ProgressionData,
  pitches: readonly (readonly number[] | null)[],
): TransportPlan {
  let start = 0;
  const chords: TransportChord[] = progression.chords.map((chord, i) => {
    const placed = { start, beats: chord.beats, pitches: pitches[i] ?? null };
    start += chord.beats;
    return placed;
  });
  return { beatsPerBar: beatsPerBar(progression.time), totalBeats: start, chords };
}
