<!--
  @component
  The Chords page's neck (SPEC §5.3, ADR-68), drawn in the chord's heading card between its
  notes and the constraints strip: every note of the chosen chord across the neck of the current
  instrument (tuning, fret count, capo, left-handed), coloured from the chord's root, in the
  look of ⚙ Settings, with no scale behind it (`chordNeckView`).

  A shape chosen in the voicing browser shows in full; the chord's other notes step back in the
  look's `outside` style, and the shape's region is marked in the look's `position`, its label the
  shape and its frets ("353433, frets 3–5"). With *Fingers* the mark carries the core's fingers,
  drawn and said as on the Scales page: badges, tints and "finger 2" (ADR-67, ADR-74). Unchoosing
  brings them all back. Choosing a shape
  scrolls its notes into view when the neck scrolls sideways (a narrow window).

  **Neck** above it collapses and expands it (`aria-expanded`); the choice is saved
  (`[chords] show_neck`). Clicking a note, or Enter on it, plays it. Nothing shows without a chord.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { getAudio } from '../audio';
  import { getChordState } from '../chords/state.svelte';
  import { chordSymbol } from '../chords/display';
  import { Fretboard, MIN_NECK_WIDTH, type FretPosition } from '../fretboard';
  import { getSettings } from '../settings';
  import { getUserCatalogs } from '../user-catalogs.svelte';
  import { shapeText } from './diagram';
  import { chordNeckView, scrollToShow } from './neck';

  const settings = getSettings();
  const catalogs = getUserCatalogs();
  const audio = getAudio();
  const chordState = getChordState();
  const id = $props.id();

  const active = $derived(chordState.active);
  const voicing = $derived(chordState.voicing);
  const open = $derived(settings.current.chords.showNeck);
  const view = $derived.by(() => {
    // Re-read the catalogs when a user chord or tuning was saved or deleted (ADR-24).
    void catalogs.revision;
    return active
      ? chordNeckView(settings.current, { root: active.root, chordId: active.chord.id }, voicing)
      : null;
  });
  const name = $derived(
    active ? chordSymbol(active.root, active.chord, settings.current.chordSymbols) : '',
  );

  function toggle() {
    settings.update({ chords: { showNeck: !open } }).catch(() => {});
  }

  function activate(position: FretPosition) {
    const midi = view?.pitches.get(`${position.string}:${position.fret}`);
    if (midi !== undefined) audio.playNote(midi);
  }

  let scroller = $state<HTMLDivElement>();

  // A chosen shape is brought into view when the neck scrolls sideways.
  $effect(() => {
    const shape = voicing;
    const box = scroller;
    if (!shape || !box || !open) return;
    tick().then(() => {
      if (box.scrollWidth <= box.clientWidth) return;
      const outer = box.getBoundingClientRect();
      // The shape's notes and the label of its mark, which may be wider than they are.
      const cells = [
        ...shape.strings.map(
          (note) => note && box.querySelector(`[data-cell="${note.string}:${note.fret}"]`),
        ),
        box.querySelector('.bracket rect'),
      ].flatMap((cell) => (cell ? [cell.getBoundingClientRect()] : []));
      if (cells.length === 0) return;
      const offset = box.scrollLeft - outer.left;
      box.scrollLeft = scrollToShow(
        { scrollLeft: box.scrollLeft, width: box.clientWidth, scrollWidth: box.scrollWidth },
        {
          left: Math.min(...cells.map((r) => r.left)) + offset,
          right: Math.max(...cells.map((r) => r.right)) + offset,
        },
      );
    });
  });
</script>

{#if active && view}
  <div class="chord-neck">
    <button
      type="button"
      class="toggle"
      aria-expanded={open}
      aria-controls="{id}-neck"
      onclick={toggle}><span class="chevron" aria-hidden="true">▾</span> Neck</button
    >
    <div id="{id}-neck" class="neck" hidden={!open} bind:this={scroller}>
      {#if open}
        <div class="neck-drawing" style:min-width="{MIN_NECK_WIDTH}px">
          <Fretboard
            strings={view.tuning.notes.length}
            frets={view.frets}
            capo={view.capo}
            dots={view.dots}
            leftHanded={settings.current.leftHanded}
            look={settings.current.neck}
            mark={view.mark}
            ariaLabel="Fretboard: {name}, {view.tuning.name} tuning{voicing
              ? `, shape ${shapeText(voicing)}`
              : ''}"
            onactivate={activate}
          />
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .chord-neck {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.5rem;
    min-width: 0;
  }

  /* A quiet disclosure: the chevron points down while the neck is shown. */
  .toggle {
    min-height: 1.75rem;
    padding: 0 0.5rem 0 0.25rem;
    border-color: transparent;
    background: transparent;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .toggle:hover {
    border-color: var(--border);
    color: var(--text);
  }

  .chevron {
    display: inline-block;
    transition: transform 0.15s;
  }

  .toggle[aria-expanded='false'] .chevron {
    transform: rotate(-90deg);
  }

  @media (prefers-reduced-motion: reduce) {
    .chevron {
      transition: none;
    }
  }

  /* On a narrow window the neck keeps its minimum width and scrolls inside the card. */
  .neck {
    align-self: stretch;
    min-width: 0;
    overflow-x: auto;
  }
</style>
