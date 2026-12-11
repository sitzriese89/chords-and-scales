/**
 * What the Progressions page's playback plays (SPEC §5.12, ADR-85): for each chord of the
 * progression the notes of the shape to sound, lowest string first, and the progression as the
 * transport (`audio/transport.ts`) takes it.
 *
 * `playbackPitches` is the one place that answers "which frets to play for chord i". It asks the
 * core for each chord's locked shape, or its best-ranked one (`voiceLead` in `as-chosen` mode),
 * on the current instrument; M13.5's shapes strip changes the mode to the one the user picked
 * there, so playback and strip show the same shapes. No theory here: the core picks the shapes
 * and says which notes they sound.
 */
import { shapePitches } from '../chords/strum';
import { instrumentTuning } from '../instrument/tuning';
import type { Settings } from '../settings';
import { voiceLead, type ProgressionData } from '../theory';
import type { TransportChord, TransportPlan } from '../audio';
import { beatsPerBar } from './state.svelte';

type PlaybackSettings = Pick<Settings, 'instrument' | 'voicings'>;

/**
 * The notes of each chord's shape, lowest string first, as MIDI numbers; null for a chord the
 * core has no playable shape for (it is silent). Empty if the core refuses the progression.
 */
export function playbackPitches(
  progression: ProgressionData,
  { instrument, voicings }: PlaybackSettings,
): (number[] | null)[] {
  try {
    const led = voiceLead(
      progression,
      instrumentTuning(instrument),
      instrument.frets,
      instrument.capo,
      {
        mode: 'as-chosen',
        maxSpan: voicings.maxSpan,
        openStrings: voicings.openStrings,
        mutedStrings: voicings.mutedStrings,
        inversions: voicings.inversions,
        startFret: voicings.startFret,
      },
    );
    return led.chords.map((chord) => (chord.voicing ? shapePitches(chord.voicing) : null));
  } catch {
    return [];
  }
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
