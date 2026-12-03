<!--
  @component
  The scale spelled out, one item per note: its name, then its interval ("A 1 · C ♭3 · …"),
  used by the Scales page's summary row (ADR-55) and the export sheet's captions (ADR-64), and
  coloured by degree for a chord's notes in the Chords page's heading card (ADR-68).

  With plain note colours it is one inline line, the root underlined. Coloured by degree
  (ADR-61) the names are chips on their `--degree-<n>` colour, the key to the notes on the neck
  and in the tab; the root's chip is square, the others are round (softly rounded when the neck
  draws tiles). Either way a screen reader reads a list, "A 1", "C ♭3", ….

  The colour is looked up by the note's semitones above the root as the core gives them,
  within the octave: a chord's 9th (14) takes the 2nd's colour, as on the neck. Nothing here
  works out an interval.
-->
<script lang="ts">
  import { CLASSIC_LOOK, type NeckLook } from '../fretboard/look';
  import type { ChordNote, ScaleNote } from '../theory';

  interface Props {
    /** The scale's or the chord's notes, root first, from the core. */
    notes: readonly (ScaleNote | ChordNote)[];
    /** The accessible name of the list. */
    label: string;
    /** How the notes are drawn; only the note colours and the note shape matter here. */
    look?: NeckLook;
  }

  let { notes, label, look = CLASSIC_LOOK }: Props = $props();

  const chips = $derived(look.noteColors === 'degree');

  /** A note's `--degree-<n>` token: the core's semitones above the root, within the octave. */
  const degreeColor = (semitones: number) => `var(--degree-${semitones % 12})`;
</script>

<ul class="legend" class:chips class:tiles={chips && look.notes === 'tiles'} aria-label={label}>
  {#each notes as note (note.semitones)}
    <li class:root={note.semitones === 0}>
      <span class="name" style:background={chips ? degreeColor(note.semitones) : null}
        >{note.name}</span
      >
      <span class="interval">{note.interval}</span>
    </li>
  {/each}
</ul>

<style>
  .legend {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    white-space: nowrap;
  }

  /* " · " between the notes; generated, so screen readers read the list, not the dots. */
  .legend:not(.chips) li + li::before {
    content: '·';
    content: '·' / '';
    padding: 0 0.5em;
    color: var(--text-muted);
  }

  .name {
    font-weight: 700;
    color: var(--text);
  }

  .interval {
    color: var(--text-muted);
  }

  /* The root is underlined, not only coloured (SPEC §5.1: never colour alone). */
  .legend:not(.chips) .root .name {
    text-decoration: underline 2px var(--fretboard-root);
    text-underline-offset: 0.2em;
  }

  .chips {
    gap: 0.375rem 0.875rem;
  }

  .chips li {
    display: inline-flex;
    align-items: baseline;
    gap: 0.375rem;
    font-size: 0.875rem;
  }

  /* Sized by its padding, not centred in a minimum width: an SVG export puts the text at the
     inner left edge (ADR-44). --fretboard-dot-text is readable on every --degree-* colour. */
  .chips .name {
    padding: 0 0.5rem;
    border-radius: 0.8125rem;
    color: var(--fretboard-dot-text);
    font-size: 0.8125rem;
    line-height: 1.625rem;
  }

  .tiles .name {
    border-radius: 0.4375rem;
  }

  /* As on the neck, the root is the square one. */
  .chips .root .name {
    border-radius: 0.125rem;
  }

  .tiles .root .name {
    border-radius: 0;
  }
</style>
