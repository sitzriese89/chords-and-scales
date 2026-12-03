<!--
  @component
  The heading card of the Chords page (SPEC §5.3, ADR-54, ADR-68), top to bottom:

  1. the chosen chord's symbol in the display style (ADR-33) with **✕** (Clear chord) beside
     it, and under it its name (with a slash chord's bass, the Roman numeral and the degree it
     was chosen on) and its tags as chips (ADR-41); at the row's right end the view toggles
     (`ViewControls`: labels, accidentals, the same settings as on the Scales page), which wrap
     below on a narrow window;
  2. its notes: with the neck's note colours by degree, chips on their degree colours with the
     interval beside them, the root's square (`ScaleLegend`, as the Scales page draws its
     notes); with plain colours, boxes with the interval over the name, the root filled in the
     root colour; then **▶ Strum** and "Add chord to sheet";
  3. `neck`, when the app passes one: the app puts the Chords page's neck there (`ChordNeck`,
     with the chosen shape marked);
  4. `dock`, docked as the card's footer strip: the app puts the voicing constraints there,
     as the Scales page's tool row closes its neck panel (ADR-56).

  Strum always plays the chord, stacked up from its lowest root (lowest string first, ADR-28,
  ADR-32); a shape chosen in the voicing browser has its own Strum shape (ADR-68). The card is
  a live region for the chord; the neck is left out of it, so choosing a shape, which the voicing
  browser says once, isn't said again by the neck's mark. "Add chord to sheet"
  puts the chord on the export sheet as a neck diagram: alone, or over the scale for a chord on
  a degree (ADR-43). While no chord is chosen it shows the empty state (ADR-56), whose **☰
  Choose chord** calls `onchoose` (the app opens the chord drawer); with the symbol mode it says
  where to type one, and for a degree without a chord why. The card and its snippets show only
  with a chord.

  The chord's shapes follow under the card, in the voicing browser, which the app places: so
  `chords/` imports nothing from `voicings/` (ADR-54).
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { getAudio } from '../audio';
  import ScaleLegend from '../explorer/ScaleLegend.svelte';
  import ViewControls from '../explorer/ViewControls.svelte';
  import { EmptyState } from '../panels';
  import { getSettings } from '../settings';
  import AddToSheet from '../sheet/AddToSheet.svelte';
  import { chordItem } from '../sheet/capture';
  import { getTagFilters } from '../tags';
  import { getChordState } from './state.svelte';
  import { chordView } from './view';

  const {
    onchoose,
    neck,
    dock,
  }: {
    /** Opens the chord picker: the empty state's action. */
    onchoose: () => void;
    /** Drawn in the card between the chord's heading and the strip (the neck, M11.4). */
    neck?: Snippet;
    /** The card's footer strip (the voicing constraints). */
    dock?: Snippet;
  } = $props();

  const settings = getSettings();
  const audio = getAudio();
  const chordState = getChordState();
  const tagFilter = getTagFilters().chords;

  const active = $derived(chordState.active);
  const activeChordTags = $derived(active ? tagFilter.tagsOf(active.chord.id) : []);
  const view = $derived(active ? chordView(settings.current, active) : null);
  const byDegree = $derived(settings.current.neck.noteColors === 'degree');

  /** The chord for the export sheet: alone, or over the scale it was chosen on. */
  function addChord() {
    const shown = chordState.active;
    if (!shown) return null;
    return chordItem(settings.current, {
      root: shown.root,
      chordId: shown.chord.id,
      fromScale: shown.fromScale,
      bass: shown.bass,
    });
  }
</script>

<section class="chord-summary" aria-live="polite" aria-label="Chosen chord">
  {#if active && view}
    <div class="card">
      <div class="panel" class:docked={dock !== undefined}>
        <div class="heading">
          <div class="title">
            <div class="symbol">
              <h2>{view.symbol}</h2>
              <button
                type="button"
                class="clear"
                aria-label="Clear chord"
                title="Clear chord"
                onclick={() => chordState.clear()}><span aria-hidden="true">✕</span></button
              >
            </div>
            <p class="name">
              {view.name}{active.bass ? `, bass ${active.bass}` : ''}{active.numeral
                ? ` (${active.numeral})`
                : ''}{active.fromScale
                ? ` on degree ${(chordState.degree ?? 0) + 1} of ${chordState.scale.root} ${chordState.scale.info.name}`
                : ''}
            </p>
            {#if activeChordTags.length > 0}
              <ul class="tags" aria-label="Tags of {view.symbol}">
                {#each activeChordTags as tag (tag)}
                  <li>{tag}</li>
                {/each}
              </ul>
            {/if}
          </div>
          <div class="view-controls">
            <ViewControls />
          </div>
        </div>

        <div class="body">
          {#if byDegree}
            <!-- The degree's colour is looked up by the core's semitones, within the octave. -->
            <ScaleLegend
              notes={view.notes}
              label="Notes of {view.symbol}"
              look={settings.current.neck}
            />
          {:else}
            <dl class="notes" aria-label="Notes of {view.symbol}">
              {#each view.notes as note (note.semitones)}
                <div class="note" class:root={note.semitones === 0}>
                  <dt>{note.interval}</dt>
                  <dd>{note.name}</dd>
                </div>
              {/each}
            </dl>
          {/if}
          <div class="actions">
            <button
              type="button"
              class="strum primary"
              disabled={view.strum.length === 0}
              aria-label="Strum {view.symbol}"
              onclick={() => audio.strum(view.strum)}
            >
              <span aria-hidden="true">▶</span> Strum
            </button>
            <AddToSheet what="chord" make={addChord} />
            {#if settings.current.audio.muted}
              <span class="muted">Sound is muted.</span>
            {/if}
          </div>
        </div>

        {#if neck}
          <!-- The neck changes with the chosen shape: not part of the chord's live region. -->
          <div class="neck-slot" aria-live="off">{@render neck()}</div>
        {/if}
      </div>
      {@render dock?.()}
    </div>
  {:else if chordState.problem}
    <p class="muted">{chordState.problem}</p>
  {:else if chordState.mode === 'symbol'}
    <p class="muted">Type a chord symbol under ☰ Choose chord to see its notes and shapes.</p>
  {:else}
    <EmptyState title="No chord chosen yet" icon="☰" action="Choose chord" onaction={onchoose}>
      Pick a chord to see its notes and all its shapes, or choose a degree chord in Harmonize on the
      Scales page.
    </EmptyState>
  {/if}
</section>

<style>
  .chord-summary {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    min-width: 0;
  }

  .card {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  /* A raised panel, like the Scales page's neck panel; open at the bottom when the strip
     (the dock) closes it. */
  .panel {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
    padding: 1rem 1.25rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface-raised);
    box-shadow: var(--shadow-card);
  }

  .neck-slot {
    min-width: 0;
  }

  .panel.docked {
    border-bottom: 0;
    border-radius: var(--radius) var(--radius) 0 0;
  }

  /* The chord on the left, the view toggles at the right end; they wrap under it. */
  .heading {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.75rem 2rem;
  }

  .view-controls {
    margin-left: auto;
  }

  /* The symbol is the page's headline; its name and tags sit under it. */
  .title {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
  }

  .symbol {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  h2 {
    margin: 0;
    font-size: 2.25rem;
    line-height: 1.1;
  }

  /* Clear chord: a quiet icon beside the symbol, not one of the chord's actions. */
  .clear {
    width: 1.75rem;
    min-height: 1.75rem;
    padding: 0;
    border-color: transparent;
    background: transparent;
    color: var(--text-muted);
  }

  .clear:hover {
    border-color: var(--border);
    color: var(--text);
  }

  .name {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  /* The tags drawn like the picker's chips, but read-only. */
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .tags li {
    padding: 0 0.5rem;
    border: 1px solid var(--border);
    border-radius: 999px;
    color: var(--text-muted);
    font-size: 0.75rem;
    line-height: 1.375rem;
  }

  /* The notes, then the actions; they wrap under each other in a narrow window. */
  .body {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem 2rem;
  }

  .notes {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    margin: 0;
  }

  .note {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 2.5rem;
    padding: 0.25rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }

  dt {
    color: var(--text-muted);
    font-size: 0.75rem;
  }

  dd {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 600;
  }

  /* The root as the diagrams draw it: in the root colour, with its text token for contrast. */
  .note.root {
    border-color: var(--fretboard-root);
    background: var(--fretboard-root);
  }

  .note.root dt,
  .note.root dd {
    color: var(--fretboard-root-text);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
  }

  .muted {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.875rem;
  }
</style>
