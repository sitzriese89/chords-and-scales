<!--
  @component
  The voicing browser on the Chords page (SPEC §5.6, ADR-37, ADR-54), under the chord's heading
  card (ADR-68), whose footer strip holds the constraints (`VoicingConstraints`): the core's
  ranked shapes of the chosen chord on the current instrument, tuning, fret count, capo and
  constraints, best first, as a grid of cards (ADR-59): each a chord diagram (ADR-49) drawn to
  its card's width, over a footer with the shape (`x32010`) and, where they apply, its bass and
  left-out tones. The footer is visual: the shape is the button's and the diagram's accessible
  name. Choosing a shape marks it (`aria-pressed`, an accent-tinted card, a 2px ring and a tick)
  and strums it; choosing it again unchooses it. Focus stays on the card, and one status line
  says what was chosen. The card's neck (`ChordNeck`) marks it. Nothing is shown while no chord
  is chosen.

  The chosen shape is drawn large in `ShapePanel` beside the grid (ADR-68, ADR-73), with
  **▶ Strum shape** and "Add shape to sheet" (ADR-43). The panel comes before the grid in the
  page's order but stands at its right, sticky under the toolbar (`--toolbar-height`, set by
  the app), with its own scrolling when the window is too low. On a narrow window there is one
  column: the panel above the grid, not sticky, and only while a shape is chosen.

  The shapes are the chord's own: a slash chord's bass (`Am7/G`) is not voiced, so the list is
  headed by the chord without it and says so.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { getAudio } from '../audio';
  import { chordSymbol } from '../chords/display';
  import { getChordState } from '../chords/state.svelte';
  import { shapePitches } from '../chords/strum';
  import { getSettings } from '../settings';
  import { voicingItem } from '../sheet/capture';
  import type { ChordVoicing } from '../theory';
  import { getUserCatalogs } from '../user-catalogs.svelte';
  import ChordDiagram from './ChordDiagram.svelte';
  import { shapeText } from './diagram';
  import { dotLabeller, shapeKey, voicingList } from './list';
  import ShapePanel from './ShapePanel.svelte';

  const settings = getSettings();
  const catalogs = getUserCatalogs();
  const audio = getAudio();
  const chordState = getChordState();

  /**
   * The grid's diagrams are drawn larger than the sheet's (ADR-54). This is their natural
   * size; the card has the last word: the diagram is drawn to its width (ADR-59), about 200 px
   * on a laptop-wide window.
   */
  const DIAGRAM_SCALE = 1.75;

  const active = $derived(chordState.active);
  const chord = $derived(active ? { root: active.root, chordId: active.chord.id } : null);
  const list = $derived.by(() => {
    // Re-read the catalogs when the user's chords or tunings changed (ADR-24).
    void catalogs.revision;
    return chord ? voicingList(settings.current, chord) : [];
  });
  /** The chord the shapes are of: without a slash chord's bass, which they don't voice. */
  const symbol = $derived(
    active ? chordSymbol(active.root, active.chord, settings.current.chordSymbols) : '',
  );
  const label = $derived(
    chord ? dotLabeller(settings.current.labels, chord, settings.current.accidentals) : () => '',
  );
  const chosen = $derived(chordState.voicing ? shapeKey(chordState.voicing) : null);

  /**
   * What the status line said about the last choice, and the shape it named. It is said once:
   * when the shape goes another way (a new chord, a constraint) the line is emptied silently,
   * so choosing the same shape again is said again.
   */
  let announcement = $state<{ key: string | null; text: string }>({ key: null, text: '' });
  $effect.pre(() => {
    if (announcement.key !== null && chosen !== announcement.key) {
      announcement = { key: null, text: '' };
    }
  });

  /** Plays a shape, lowest string first (ADR-37). */
  const strum = (voicing: ChordVoicing) => audio.strum(shapePitches(voicing));

  /**
   * Chooses the shape and strums it; choosing the chosen one again unchooses it. Focus stays on
   * the card; on a narrow window, where the panel above the grid comes or goes, the card is
   * kept in view.
   */
  function choose(voicing: ChordVoicing, card: HTMLElement) {
    const key = shapeKey(voicing);
    if (chosen === key) {
      chordState.voicing = null;
      announcement = { key: null, text: `${shapeText(voicing)} no longer chosen.` };
    } else {
      chordState.voicing = voicing;
      announcement = { key, text: `Chosen: ${describe(voicing)}.` };
      strum(voicing);
    }
    tick().then(() => card.scrollIntoView?.({ block: 'nearest' }));
  }

  /** The chosen shape as a chord diagram on the export sheet (ADR-43). */
  function addShape() {
    const voicing = chordState.voicing;
    if (!voicing || !chord) return null;
    return voicingItem(settings.current, chord, shapeKey(voicing));
  }

  /** A shape's bass when it is an inversion and the tones it leaves out: `bass 3`, `no 5`. */
  function notes(voicing: ChordVoicing): string[] {
    const parts: string[] = [];
    if (voicing.bass !== '1') parts.push(`bass ${voicing.bass}`);
    if (voicing.omitted.length > 0) parts.push(`no ${voicing.omitted.join(', ')}`);
    return parts;
  }

  /** What a shape is called: `x32010`, with its bass and left-out tones. */
  function describe(voicing: ChordVoicing): string {
    return [shapeText(voicing), ...notes(voicing)].join(', ');
  }
</script>

{#if active}
  <section class="voicings" aria-labelledby="voicings-title">
    <div class="heading">
      <h3 id="voicings-title">Voicings of {symbol}</h3>
      <span class="muted" aria-live="polite">
        {list.length === 0
          ? 'No shapes'
          : list.length === 1
            ? '1 shape'
            : `${list.length} shapes, best first`}
      </span>
    </div>
    {#if active.bass}
      <p class="muted">Shapes of {symbol}; the {active.bass} bass isn't voiced.</p>
    {/if}
    <!-- Said once per choice; the panel and the neck change silently. -->
    <p class="visually-hidden" role="status">{announcement.text}</p>

    <!-- The panel first, for the order of reading and of Tab; the grid's styles put it at the
         grid's right on a wide window (ADR-73). -->
    <div class="layout">
      <ShapePanel voicing={chordState.voicing} {symbol} {label} onstrum={strum} make={addShape} />
      {#if list.length === 0}
        <p class="muted shapes">
          No playable shape of {symbol} fits these constraints on this neck.
        </p>
      {:else}
        <ol class="list shapes" aria-label="Voicings of {symbol}">
          {#each list as voicing, index (shapeKey(voicing))}
            {@const text = describe(voicing)}
            {@const extra = notes(voicing)}
            {@const pressed = chosen === shapeKey(voicing)}
            <li>
              <button
                type="button"
                class="voicing"
                aria-pressed={pressed}
                aria-label="{index + 1}. {text}"
                onclick={(event) => choose(voicing, event.currentTarget)}
              >
                <ChordDiagram
                  {voicing}
                  capo={settings.current.instrument.capo}
                  leftHanded={settings.current.leftHanded}
                  {label}
                  look={settings.current.neck}
                  scale={DIAGRAM_SCALE}
                  ariaLabel="{symbol}: {text}"
                />
                <!-- The footer repeats the accessible name, so screen readers skip it. -->
                <span class="footer" aria-hidden="true">
                  {#if pressed}<span class="tick">✓</span>{/if}
                  <span class="shape">{shapeText(voicing)}</span>
                  {#if extra.length > 0}<span class="note">{extra.join(' · ')}</span>{/if}
                </span>
              </button>
            </li>
          {/each}
        </ol>
      {/if}
    </div>
  </section>
{/if}

<style>
  /* A section of its own under the chord's heading card (ADR-68), which sets it off. */
  .voicings {
    flex: 1 1 100%;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
    margin-top: 0.25rem;
  }

  .heading {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.75rem;
  }

  h3 {
    margin: 0;
    font-size: 1.125rem;
  }

  .muted {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }

  /*
    The shapes, and the chosen one's panel at their right (ADR-73): about 20rem wide whether a
    shape is chosen or not, so the grid doesn't move. The panel stays in view under the toolbar
    while the shapes scroll, and scrolls itself when the window is too low for it.
  */
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 20rem;
    align-items: start;
    gap: 1rem;
  }

  .layout > .shapes {
    grid-row: 1;
    grid-column: 1;
  }

  .layout > :global(.shape-panel) {
    position: sticky;
    top: calc(var(--toolbar-height, 0px) + 0.75rem);
    grid-row: 1;
    grid-column: 2;
    max-height: calc(100vh - var(--toolbar-height, 0px) - 1.5rem);
    overflow-y: auto;
  }

  /* The shapes fill their column (ADR-56): as many columns as fit, the cards stretched. */
  .list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
    gap: 0.75rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .list li {
    min-width: 0;
  }

  /* A voicing card (ADR-59): the diagram across its width, the footer at the bottom. */
  .voicing {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.25rem;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    padding: 0.25rem 0.25rem 0.375rem;
    transition:
      background-color 120ms ease,
      border-color 120ms ease,
      box-shadow 120ms ease,
      transform 120ms ease;
  }

  .voicing:hover {
    transform: translateY(-1px);
  }

  /*
    The diagram fills the card's width, keeping its proportions: a wide shape (five or six
    frets) shrinks to that width instead of spilling.
  */
  .voicing :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }

  /* The chosen shape: an accent-tinted card, a 2px accent ring and a tick. Hover is a border. */
  .voicing[aria-pressed='true'] {
    background: color-mix(in srgb, var(--accent) 16%, var(--surface-raised));
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }

  .footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 0 0.5rem;
    margin-top: auto;
    font-size: 0.8125rem;
    line-height: 1.25rem;
  }

  .shape {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
  }

  .note {
    color: var(--text-muted);
  }

  .tick {
    width: 1.125rem;
    height: 1.125rem;
    border-radius: 50%;
    background: var(--accent);
    color: var(--accent-text);
    font-size: 0.75rem;
    font-weight: 700;
    line-height: 1.125rem;
    text-align: center;
  }

  /* On the tint the note takes the full text colour, so it stays readable in every theme. */
  .voicing[aria-pressed='true'] .note {
    color: var(--text);
  }

  /*
    A narrow window: one column, the panel above the grid, not sticky, and only while a shape
    is chosen (ADR-73). Below 50rem the grid beside a 20rem panel would hold one shape a row.
  */
  @media (max-width: 50rem) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
    }

    .layout > .shapes,
    .layout > :global(.shape-panel) {
      grid-row: auto;
      grid-column: 1;
    }

    .layout > :global(.shape-panel) {
      position: static;
      max-height: none;
      overflow-y: visible;
    }

    .layout > :global(.shape-panel.empty) {
      display: none;
    }
  }

  /* A phone-wide window: two shapes in a row. */
  @media (max-width: 40rem) {
    .list {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.5rem;
    }
  }
</style>
