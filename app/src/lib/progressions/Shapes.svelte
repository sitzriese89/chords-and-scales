<!--
  @component
  The shapes strip of the Progressions page (SPEC §5.12, ADR-71, ADR-86): one chord diagram per
  chord, in the neck's look (ADR-61, ADR-70), chosen by **voice leading** in the core (ADR-79)
  and drawn in a row that scrolls sideways. The chosen chord (`ProgressionState.chosen`) is
  marked with an accent ring, a tick and `aria-pressed`; a locked shape says "Locked". Between
  two diagrams the change is written: the notes both shapes sound and the frets the notes move.

  **Voice leading** is a setting (`progressions.voiceLeading`, so the capo helper can switch
  it): Smoothest, Stay in position (with the first fret of its five-fret window, or Auto),
  Open shapes and As chosen. **Lock** keeps the chosen chord's shape and the others are chosen
  around it; **Browse shapes** lists the chord's other shapes (the voicing browser's list, on the
  same constraints), and picking one locks it. **Strum shapes** plays the shapes in order, one
  chord after another at a steady pace (tempo and the playhead are the playback row's, M13.3).

  Presentational for the music: the shapes, the locks' fit and the changes are the core's;
  this chooses what to ask and draws the answer.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { getAudio } from '../audio';
  import { shapePitches } from '../chords/strum';
  import { getSettings, VOICE_LEADING_MODES, type VoiceLeadingMode } from '../settings';
  import { progressionView, type ChordVoicing, type VoicedString } from '../theory';
  import { getUserCatalogs } from '../user-catalogs.svelte';
  import { ChordDiagram, dotLabeller, shapeKey, shapeText, voicingList } from '../voicings';
  import { getProgressionState } from './state.svelte';

  const settings = getSettings();
  const catalogs = getUserCatalogs();
  const audio = getAudio();
  const prog = getProgressionState();
  const uid = $props.id();

  /** The diagrams are drawn at this size and to their card's width (ADR-59). */
  const DIAGRAM_SCALE = 1.25;
  /** Strum shapes: the pause between one chord's strum and the next. */
  const STRUM_GAP_MS = 1100;
  /** The window of Stay in position is this many frets wide (ADR-79). */
  const WINDOW_FRETS = 5;

  const MODES: Record<VoiceLeadingMode, { name: string; hint: string }> = {
    smoothest: { name: 'Smoothest', hint: 'Fewest frets moved, most notes held.' },
    'stay-in-position': { name: 'Stay in position', hint: 'Every shape in one five-fret window.' },
    'open-shapes': { name: 'Open shapes', hint: 'Open strings, low on the neck.' },
    'as-chosen': { name: 'As chosen', hint: 'Each chord’s locked shape, else its best one.' },
  };

  const draft = $derived(prog.draft);
  const instrument = $derived(settings.current.instrument);
  const mode = $derived(settings.current.progressions.voiceLeading);
  const windowSetting = $derived(settings.current.progressions.window);
  const view = $derived(
    draft
      ? progressionView(
          $state.snapshot(draft),
          settings.current.accidentals,
          settings.current.chordSymbols,
        )
      : null,
  );
  const chosen = $derived(prog.chosen);

  const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

  type Item = {
    index: number;
    symbol: string;
    voicing: ChordVoicing | null;
    text: string;
    locked: boolean;
    /** A stored lock the core dropped: it doesn't fit the chord or this neck. */
    stale: boolean;
    kept: string | null;
    moved: string | null;
    label: (note: VoicedString) => string;
    name: string;
  };

  const items = $derived.by((): Item[] => {
    const led = prog.led;
    if (!draft || !view || !led) return [];
    return draft.chords.map((chord, index) => {
      const symbol = view.chords[index]?.symbol ?? '?';
      const result = led.chords[index];
      const voicing = result?.voicing ?? null;
      const step = result?.fromPrevious ?? null;
      const root = view.chords[index]?.root.name ?? 'C';
      const text = voicing ? shapeText(voicing) : '';
      const kept = step ? `${plural(step.kept.length, 'note')} kept` : null;
      const moved = step ? `${plural(step.fretsMoved, 'fret')} moved` : null;
      const parts = [
        `Chord ${index + 1}`,
        symbol,
        voicing ? `shape ${text}` : 'no playable shape',
        result?.locked ? 'locked' : null,
        kept && moved ? `from the chord before: ${kept}, ${moved}` : null,
      ];
      return {
        index,
        symbol,
        voicing,
        text,
        locked: result?.locked ?? false,
        stale: !!chord.shape && !(result?.locked ?? false),
        kept,
        moved,
        label: dotLabeller(
          settings.current.labels,
          { root, chordId: chord.chord },
          settings.current.accidentals,
        ),
        name: parts.filter(Boolean).join(', '),
      };
    });
  });

  const current = $derived(chosen === null ? null : (items[chosen] ?? null));

  /** A shape's frets as the progression stores them. */
  const fretsOf = (voicing: ChordVoicing) => voicing.strings.map((string) => string?.fret ?? null);

  // What was done, said once for a screen reader.
  let status = $state('');

  let root = $state<HTMLElement>();

  /** Puts the keyboard focus on chord `index`'s diagram once the strip is drawn. */
  async function focusCard(index: number | null) {
    await tick();
    if (index === null) return;
    root?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.focus();
  }

  function choose(index: number) {
    prog.select(index);
    focusCard(prog.chosen);
  }

  function onkey(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const card = (event.target as HTMLElement).closest<HTMLElement>('[data-index]');
    if (!card) return;
    const index = Number(card.dataset.index);
    if (event.key === 'ArrowLeft') choose(index - 1);
    else if (event.key === 'ArrowRight') choose(index + 1);
    else if (event.key === 'Home') choose(0);
    else if (event.key === 'End') choose(items.length - 1);
    else return;
    event.preventDefault();
  }

  function setMode(next: VoiceLeadingMode) {
    settings.update({ progressions: { voiceLeading: next } }).catch(() => {});
  }

  function setWindow(fret: number) {
    const clamped = Math.max(instrument.capo + 1, Math.min(instrument.frets, Math.round(fret)));
    if (Number.isFinite(clamped)) {
      settings.update({ progressions: { window: clamped } }).catch(() => {});
    }
  }

  /** The window Stay in position uses: the user's, or the one the search chose. */
  const windowStart = $derived(prog.led?.window ?? null);

  function toggleLock() {
    if (!current || chosen === null) return;
    if (current.locked) {
      prog.unlockShape(chosen);
      status = `Shape of ${current.symbol} unlocked.`;
    } else if (current.voicing) {
      prog.lockShape(chosen, fretsOf(current.voicing));
      status = `Shape ${current.text} of ${current.symbol} locked.`;
    }
  }

  // Browsing the chosen chord's other shapes.
  let browsing = $state(false);

  const candidates = $derived.by((): ChordVoicing[] => {
    if (!browsing || !draft || !view || chosen === null) return [];
    // Re-read the catalogs when the user's chords or tunings changed (ADR-24).
    void catalogs.revision;
    const chord = draft.chords[chosen];
    const spelled = view.chords[chosen];
    if (!chord || !spelled) return [];
    return voicingList(settings.current, { root: spelled.root.name, chordId: chord.chord });
  });

  /** Locks the shape picked from the list and plays it. */
  function pick(voicing: ChordVoicing) {
    if (chosen === null || !current) return;
    prog.lockShape(chosen, fretsOf(voicing));
    status = `Shape ${shapeText(voicing)} of ${current.symbol} locked.`;
    audio.strum(shapePitches(voicing));
  }

  // Strum shapes: every chord's shape in order, at a steady pace.
  let strumming = $state<number | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function stopStrum() {
    clearTimeout(timer);
    timer = undefined;
    if (strumming !== null) audio.stop();
    strumming = null;
  }

  function strumFrom(index: number) {
    if (index >= items.length) {
      strumming = null;
      return;
    }
    strumming = index;
    const voicing = items[index].voicing;
    if (voicing) audio.strum(shapePitches(voicing));
    timer = setTimeout(() => strumFrom(index + 1), STRUM_GAP_MS);
  }

  const toggleStrum = () => (strumming === null ? strumFrom(0) : stopStrum());

  // The strip scrolls to keep the chord playing back (M13.3, ADR-87) in view.
  $effect(() => {
    const playing = prog.playingChord;
    if (playing === null || !root) return;
    const scroller = root.querySelector<HTMLElement>('.scroll');
    const card = root
      .querySelector<HTMLElement>(`[data-index="${playing}"]`)
      ?.closest<HTMLElement>('li');
    if (!scroller || !card) return;
    const left = card.offsetLeft - scroller.offsetLeft;
    if (
      left < scroller.scrollLeft ||
      left + card.offsetWidth > scroller.scrollLeft + scroller.clientWidth
    ) {
      scroller.scrollLeft = Math.max(0, left - scroller.clientWidth / 4);
    }
  });

  // The strip changed under the strum (another progression, an edit): stop it.
  $effect(() => {
    void draft;
    return stopStrum;
  });
</script>

{#if draft && view && items.length > 0}
  <!-- The keys come from the cards inside; the section only listens as they bubble. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <section class="shapes" aria-label="Shapes" bind:this={root} onkeydown={onkey}>
    <div class="head">
      <h2>Shapes</h2>
      <fieldset class="segmented">
        <legend>Voice leading</legend>
        {#each VOICE_LEADING_MODES as value (value)}
          <label>
            <input
              type="radio"
              name="voice-leading-{uid}"
              {value}
              checked={mode === value}
              onchange={() => setMode(value)}
            />
            <span>{MODES[value].name}</span>
          </label>
        {/each}
      </fieldset>
      {#if mode === 'stay-in-position'}
        <div class="window">
          <label>
            Window from fret
            <input
              type="number"
              min={instrument.capo + 1}
              max={instrument.frets}
              value={windowSetting > 0 ? windowSetting : (windowStart ?? '')}
              onchange={(event) => setWindow(event.currentTarget.valueAsNumber)}
            />
          </label>
          <button
            type="button"
            aria-pressed={windowSetting === 0}
            onclick={() => settings.update({ progressions: { window: 0 } }).catch(() => {})}
            >{#if windowSetting === 0}<span class="check" aria-hidden="true">✓</span
              >{/if}Auto</button
          >
          {#if windowStart !== null}
            <span class="muted">frets {windowStart}–{windowStart + WINDOW_FRETS - 1}</span>
          {/if}
        </div>
      {/if}
      <div class="tools">
        <button type="button" onclick={toggleStrum}>
          <span aria-hidden="true">{strumming === null ? '▶' : '■'}</span>
          {strumming === null ? 'Strum shapes' : 'Stop strumming'}
        </button>
      </div>
    </div>
    <p class="muted">{MODES[mode].hint}</p>
    {#if prog.shapesProblem}
      <p class="error" role="alert">The shapes could not be chosen: {prog.shapesProblem}</p>
    {/if}

    <div class="scroll">
      <ol class="strip" aria-label="Shapes of {draft.name}">
        {#each items as item (item.index)}
          <li
            class:chosen={chosen === item.index}
            class:playing={strumming === item.index || prog.playingChord === item.index}
          >
            {#if item.index > 0}
              <span class="step" aria-hidden="true">
                {#if item.kept && item.moved}
                  <span class="arrow">→</span>
                  <span>{item.kept}</span>
                  <span>{item.moved}</span>
                {/if}
              </span>
            {/if}
            <button
              type="button"
              class="card"
              data-index={item.index}
              aria-pressed={chosen === item.index}
              aria-current={prog.playingChord === item.index ? 'step' : undefined}
              aria-label={item.name}
              tabindex={chosen === item.index || (chosen === null && item.index === 0) ? 0 : -1}
              onclick={() => choose(item.index)}
            >
              {#if item.voicing}
                <ChordDiagram
                  voicing={item.voicing}
                  capo={instrument.capo}
                  leftHanded={settings.current.leftHanded}
                  label={item.label}
                  look={settings.current.neck}
                  scale={DIAGRAM_SCALE}
                  ariaLabel="{item.symbol}: {item.text}"
                />
              {:else}
                <span class="none">No shape</span>
              {/if}
              <!-- The footer repeats the accessible name, so screen readers skip it. -->
              <span class="footer" aria-hidden="true">
                {#if chosen === item.index}<span class="tick">✓</span>{/if}
                <span class="symbol">{item.symbol}</span>
                {#if item.voicing}<span class="shape">{item.text}</span>{/if}
                {#if item.locked}<span class="locked">Locked</span>{/if}
              </span>
            </button>
          </li>
        {/each}
      </ol>
    </div>

    <p class="visually-hidden" role="status">{status}</p>

    {#if current}
      <div class="chosen-tools" role="group" aria-label="Shape of {current.symbol}">
        <button
          type="button"
          aria-pressed={current.locked}
          disabled={!current.voicing}
          onclick={toggleLock}
          title="Keep this shape; the others are chosen around it"
          >{#if current.locked}<span class="check" aria-hidden="true">✓</span>{/if}Lock shape</button
        >
        <button
          type="button"
          aria-expanded={browsing}
          aria-controls="browse-{uid}"
          onclick={() => (browsing = !browsing)}>Browse shapes</button
        >
        {#if current.stale}
          <span class="muted"
            >Its locked shape doesn’t fit this chord or neck, so it isn’t used.</span
          >
        {/if}
      </div>
      {#if browsing}
        <div id="browse-{uid}" class="browse">
          {#if candidates.length === 0}
            <p class="muted">
              No playable shape of {current.symbol} fits these constraints on this neck.
            </p>
          {:else}
            <ul class="candidates" aria-label="Shapes of {current.symbol}">
              {#each candidates as voicing, index (shapeKey(voicing))}
                {@const pressed =
                  !!current.voicing && shapeKey(current.voicing) === shapeKey(voicing)}
                <li>
                  <button
                    type="button"
                    class="candidate"
                    aria-pressed={pressed}
                    aria-label="{index + 1}. {shapeText(voicing)}"
                    onclick={() => pick(voicing)}
                  >
                    <ChordDiagram
                      {voicing}
                      capo={instrument.capo}
                      leftHanded={settings.current.leftHanded}
                      label={current.label}
                      look={settings.current.neck}
                      scale={DIAGRAM_SCALE}
                      ariaLabel="{current.symbol}: {shapeText(voicing)}"
                    />
                    <span class="footer" aria-hidden="true">
                      {#if pressed}<span class="tick">✓</span>{/if}
                      <span class="shape">{shapeText(voicing)}</span>
                    </span>
                  </button>
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      {/if}
    {/if}
    <p class="muted">
      Lock a shape to keep it; the other chords’ shapes are chosen around it. Left and Right choose
      a chord.
    </p>
  </section>
{/if}

<style>
  .shapes {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
    padding: 1rem 1.25rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface-raised);
    box-shadow: var(--shadow-card);
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1.25rem;
  }

  h2 {
    margin: 0;
    font-size: 1.125rem;
  }

  .tools {
    margin-left: auto;
  }

  .check {
    margin-right: 0.25em;
  }

  /* A button that is on: tinted and ringed in the accent, and its text says so (the tick). */
  .window button[aria-pressed='true'],
  .chosen-tools button[aria-pressed='true'],
  .chosen-tools button[aria-expanded='true'] {
    background: color-mix(in srgb, var(--accent) 16%, var(--surface-raised));
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }

  .window {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.375rem 0.5rem;
  }

  .window input[type='number'] {
    width: 4.5rem;
  }

  .muted {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.8125rem;
  }

  .error {
    margin: 0;
    color: var(--text-danger);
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

  .scroll {
    overflow-x: auto;
    padding-bottom: 0.5rem;
  }

  .strip {
    display: flex;
    align-items: stretch;
    gap: 0;
    margin: 0;
    padding: 0.25rem 0;
    list-style: none;
    width: max-content;
    min-width: 100%;
  }

  .strip li {
    display: flex;
    flex: none;
    align-items: stretch;
  }

  /* The change from the chord before: an arrow and what the hand keeps and moves. */
  .step {
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    box-sizing: border-box;
    width: 4.75rem;
    padding: 0 0.25rem;
    color: var(--text-muted);
    font-size: 0.6875rem;
    line-height: 1.25;
    text-align: center;
  }

  .arrow {
    font-size: 1rem;
  }

  .card,
  .candidate {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.25rem;
    box-sizing: border-box;
    padding: 0.25rem 0.25rem 0.375rem;
  }

  .card {
    width: 10rem;
    height: 100%;
  }

  .card :global(svg),
  .candidate :global(svg) {
    display: block;
    width: 100%;
    height: auto;
  }

  .none {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    min-height: 5rem;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  /* The chosen chord: an accent-tinted card, a 2px accent ring and a tick (ADR-59). */
  .card[aria-pressed='true'],
  .candidate[aria-pressed='true'] {
    background: color-mix(in srgb, var(--accent) 16%, var(--surface-raised));
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }

  .playing .card {
    outline: 2px dashed var(--accent);
    outline-offset: 2px;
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

  .symbol {
    font-weight: 700;
  }

  .shape {
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
  }

  .locked {
    padding: 0 0.375rem;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    font-size: 0.6875rem;
  }

  .tick {
    width: 1.125rem;
    height: 1.125rem;
    border-radius: 50%;
    background: var(--accent);
    color: var(--accent-text);
    font-size: 0.75rem;
    line-height: 1.125rem;
    text-align: center;
  }

  .chosen-tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  .browse {
    max-height: 24rem;
    overflow-y: auto;
    padding: 0.25rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .candidates {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .candidates li {
    min-width: 0;
  }

  .candidate {
    width: 100%;
    height: 100%;
  }
</style>
