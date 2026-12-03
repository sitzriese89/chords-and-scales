<!--
  @component
  The chosen shape's panel on the Chords page (SPEC §5.6, ADR-68, ADR-73), beside the grid of
  shapes: the shape drawn large with the same `ChordDiagram` as the cards, its text (`x32010`),
  its bass, the tones it leaves out and whether it needs a barre, then **▶ Strum shape** and
  "Add shape to sheet". With no shape chosen it says to choose one, at the same width, so the
  grid doesn't move when one is chosen.

  The voicing browser places it, before the grid in the page's order (heading, neck, strip,
  panel, grid) and keeps it in view (sticky) on a wide window; on a narrow one it stands above
  the grid while a shape is chosen and is hidden while none is. It announces nothing itself: the
  browser says once that a shape was chosen.
-->
<script lang="ts">
  import { getSettings } from '../settings';
  import AddToSheet from '../sheet/AddToSheet.svelte';
  import type { SheetItem } from '../sheet/schema';
  import type { ChordVoicing, VoicedString } from '../theory';
  import ChordDiagram from './ChordDiagram.svelte';
  import { shapeText } from './diagram';

  interface Props {
    /** The chosen shape, or null for the empty panel. */
    voicing: ChordVoicing | null;
    /** The chord the shape is of, in the display style (`G7`). */
    symbol: string;
    /** The text in a dot, as on the cards. */
    label: (note: VoicedString) => string;
    /** Plays the shape. */
    onstrum: (voicing: ChordVoicing) => void;
    /** The shape as an export sheet item, made at the time of the click. */
    make: () => SheetItem | null;
  }

  let { voicing, symbol, label, onstrum, make }: Props = $props();

  const settings = getSettings();
  const id = $props.id();

  /**
   * The panel's diagram is drawn larger than the cards' (ADR-73); the panel's width has the last
   * word, as the card's has in the grid.
   */
  const PANEL_SCALE = 2.5;

  const text = $derived(voicing ? shapeText(voicing) : '');
  const bass = $derived(
    voicing ? (voicing.bass === '1' ? 'root' : `${voicing.bass} (an inversion)`) : '',
  );
  const omitted = $derived(voicing?.omitted.length ? voicing.omitted.join(', ') : 'nothing');
  const barre = $derived(
    voicing?.barre
      ? `fret ${voicing.barre.fret}, strings ${voicing.barre.lowestString}–${voicing.barre.highestString}`
      : 'none',
  );
</script>

<section class="shape-panel" class:empty={!voicing} aria-labelledby="{id}-title">
  <h4 id="{id}-title">Chosen shape</h4>
  {#if voicing}
    <p class="shape">{text}</p>
    <div class="drawing">
      <ChordDiagram
        {voicing}
        capo={settings.current.instrument.capo}
        leftHanded={settings.current.leftHanded}
        {label}
        look={settings.current.neck}
        scale={PANEL_SCALE}
        ariaLabel="Chosen shape of {symbol}: {text}"
      />
    </div>
    <dl class="facts">
      <div>
        <dt>Bass</dt>
        <dd>{bass}</dd>
      </div>
      <div>
        <dt>Left out</dt>
        <dd>{omitted}</dd>
      </div>
      <div>
        <dt>Barre</dt>
        <dd>{barre}</dd>
      </div>
    </dl>
    <div class="actions">
      <button
        type="button"
        class="primary"
        aria-label="Strum shape {text}"
        onclick={() => onstrum(voicing)}
      >
        <span aria-hidden="true">▶</span> Strum shape
      </button>
      <AddToSheet what="shape" {make} />
    </div>
  {:else}
    <p class="hint">
      Choose one of the shapes to see it here large, strum it or add it to the sheet.
    </p>
  {/if}
</section>

<style>
  /* A raised card like the chord's heading card; the browser places and sizes it. */
  .shape-panel {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    box-sizing: border-box;
    min-width: 0;
    padding: 1rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface-raised);
    box-shadow: var(--shadow-card);
  }

  h4 {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.875rem;
    font-weight: 600;
  }

  .shape {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
    line-height: 1.2;
  }

  /*
    The diagram across the panel's width, keeping its proportions, as on the cards; on a low
    window no higher than about half of it, so the actions stay in view (it is centred then).
  */
  .drawing :global(svg) {
    display: block;
    width: 100%;
    height: auto;
    max-height: 45vh;
  }

  .facts {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.25rem 0.75rem;
    margin: 0;
    font-size: 0.875rem;
  }

  .facts div {
    display: contents;
  }

  dt {
    color: var(--text-muted);
  }

  dd {
    margin: 0;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
  }

  .hint {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.875rem;
  }
</style>
