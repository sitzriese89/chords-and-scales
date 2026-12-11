<!--
  @component
  The bars of the Progressions page (SPEC §5.12, ADR-71, ADR-84): the chosen progression as a row
  of chord cards, each as wide as its beats, under a ruler of bar numbers and beat ticks and
  above the cadence and pattern brackets (M12.4). A long progression scrolls sideways in its
  card.

  A card has the chord as the **Show** setting writes it (Roman numeral, symbol or Nashville
  number; the other of numeral and symbol sits under it), its function as T, S or D on the
  degree colours of tonic, subdominant and dominant, and, for a chord outside the key, why. The
  numeral is the model's; the analysis' reading of it (`V7/V` for a D7 typed as a note) goes in
  the note and the card's name, never in the numeral's place.

  The chosen chord is `ProgressionState.chosen`. Everything works from the keyboard: Left and
  Right choose, Ctrl+Left and Ctrl+Right move the chord, Shift+Left and Shift+Right change its
  length by a beat, Delete removes it, Ctrl+D duplicates it, Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y)
  undo and redo; the buttons above the bars do the same. With a mouse a card is dragged to
  move it and its right edge dragged to change its length.

  While the progression plays (ADR-87) the card of the chord playing is tinted and has a bar under
  it (`aria-current="step"`), the beat is marked on the ruler, the bars of a Loop of "Bars" are
  shaded there, and the bars scroll to keep the beat in view.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { loopRange } from '../audio';
  import { getSettings, PROGRESSION_SHOWS, type ProgressionShow } from '../settings';
  import {
    analyzeProgression,
    progressionView,
    type ChordAnalysis,
    type HarmonicFunction,
    type ProgressionPattern,
    type ProgressionPatternKind,
  } from '../theory';
  import { beatsPerBar, getProgressionState } from './state.svelte';

  const settings = getSettings();
  const prog = getProgressionState();
  const uid = $props.id();

  const draft = $derived(prog.draft);
  const view = $derived(
    draft
      ? progressionView(
          $state.snapshot(draft),
          settings.current.accidentals,
          settings.current.chordSymbols,
        )
      : null,
  );
  const analysis = $derived(draft ? analyzeProgression($state.snapshot(draft)) : null);

  const show = $derived(settings.current.progressions.show);
  const perBar = $derived(beatsPerBar(draft?.time ?? '4/4'));
  const totalBeats = $derived(view?.totalBeats ?? 0);

  // Playback (ADR-87): the chord and the beat playing, and the bars a Loop of "Bars" repeats.
  const playingChord = $derived(prog.playingChord);
  const playBeat = $derived(prog.playhead && !prog.playhead.countIn ? prog.playhead.beat : null);
  const loop = $derived(
    settings.current.progressions.loop === 'bars'
      ? loopRange('bars', prog.loopBars, perBar, totalBeats)
      : null,
  );

  // The bars scroll to keep the beat playing in view.
  $effect(() => {
    if (playBeat === null || !root) return;
    const scroller = root.querySelector<HTMLElement>('.scroll');
    const mark = root.querySelector<HTMLElement>('.beat-now');
    if (!scroller || !mark) return;
    const left = mark.offsetLeft;
    if (
      left < scroller.scrollLeft ||
      left + mark.offsetWidth > scroller.scrollLeft + scroller.clientWidth
    ) {
      scroller.scrollLeft = Math.max(0, left - scroller.clientWidth / 4);
    }
  });

  const SHOWS: Record<ProgressionShow, string> = {
    roman: 'Roman',
    symbols: 'Symbols',
    nashville: 'Nashville',
  };
  const FUNCTIONS: Record<HarmonicFunction, { letter: string; name: string; color: string }> = {
    tonic: { letter: 'T', name: 'tonic', color: 'var(--degree-0)' },
    subdominant: { letter: 'S', name: 'subdominant', color: 'var(--degree-5)' },
    dominant: { letter: 'D', name: 'dominant', color: 'var(--degree-7)' },
  };
  const PATTERNS: Record<ProgressionPatternKind, string> = {
    authentic: 'Authentic cadence',
    plagal: 'Plagal cadence',
    'minor-plagal': 'Minor plagal cadence',
    half: 'Half cadence',
    deceptive: 'Deceptive cadence',
    'two-five': 'ii–V',
    'two-five-one': 'ii–V–I',
    'secondary-resolution': 'Secondary resolution',
    backdoor: 'Backdoor',
  };

  /** Why a chord is outside the key, in words; null for one inside it. */
  function why(chord: ChordAnalysis | undefined): string | null {
    const outside = chord?.outside;
    if (!outside) return null;
    switch (outside.kind) {
      case 'secondary': {
        const degree = chord?.place.kind === 'secondary' ? chord.place.degree : '';
        return degree === '5' || degree === '7' ? 'secondary dominant' : 'secondary chord';
      }
      case 'borrowed':
        return `from ${outside.key ?? `the parallel ${outside.mode.replace('-', ' ')} key`}`;
      case 'tritone-substitute':
        return 'tritone substitute';
      case 'chromatic':
        return 'chromatic';
    }
  }

  type Card = {
    index: number;
    bar: number;
    beats: number;
    main: string;
    sub: string;
    symbol: string;
    function: (typeof FUNCTIONS)[HarmonicFunction] | null;
    why: string | null;
    heard: string | null;
    name: string;
  };

  const cards = $derived.by((): Card[] => {
    if (!view) return [];
    return view.chords.map((chord, index) => {
      const symbol = chord.symbol ?? '?';
      const numeral = chord.numeral ?? '?';
      const lead =
        show === 'symbols' ? symbol : show === 'nashville' ? (chord.nashville ?? '?') : numeral;
      const analysed = analysis?.chords[index];
      const fn = analysed?.function ? FUNCTIONS[analysed.function] : null;
      const reason = why(analysed);
      const heard =
        reason && analysed?.numeral && analysed.numeral !== chord.numeral ? analysed.numeral : null;
      const bar = Math.floor(chord.start / perBar) + 1;
      const parts = [
        `Chord ${index + 1}`,
        `bar ${bar}`,
        `${symbol}, ${numeral}`,
        fn ? fn.name : null,
        reason,
        heard ? `heard as ${heard}` : null,
        `${chord.beats} ${chord.beats === 1 ? 'beat' : 'beats'}`,
      ];
      return {
        index,
        bar,
        beats: chord.beats,
        main: lead,
        sub: show === 'symbols' ? numeral : symbol,
        symbol,
        function: fn,
        why: reason,
        heard,
        name: parts.filter(Boolean).join(', '),
      };
    });
  });

  const bars = $derived(Array.from({ length: view?.bars ?? 0 }, (_, i) => i + 1));

  type Bracket = ProgressionPattern & { lane: number; left: number; span: number; label: string };

  /** The patterns as brackets, each on the first row it does not overlap a bracket on. */
  const brackets = $derived.by((): Bracket[] => {
    if (!view || !analysis) return [];
    const ends: number[] = [];
    return analysis.patterns.map((pattern) => {
      const first = view.chords[pattern.firstChord];
      const last = view.chords[pattern.lastChord];
      let lane = ends.findIndex((end) => end <= first.start);
      if (lane === -1) lane = ends.length;
      ends[lane] = last.start + last.beats;
      const label = PATTERNS[pattern.kind];
      return {
        ...pattern,
        lane,
        left: first.start,
        span: last.start + last.beats - first.start,
        label,
      };
    });
  });
  const lanes = $derived(brackets.reduce((n, b) => Math.max(n, b.lane + 1), 0));

  const count = $derived(draft?.chords.length ?? 0);
  const chosen = $derived(prog.chosen);
  const focusable = $derived(chosen ?? 0);

  /** Puts the keyboard focus on chord `index`'s card once the cards are drawn. */
  async function focusCard(index: number | null) {
    await tick();
    if (index === null) return;
    root?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.focus();
  }

  let root = $state<HTMLElement>();

  function choose(index: number) {
    prog.select(index);
    focusCard(prog.chosen);
  }

  function onkey(event: KeyboardEvent) {
    const card = (event.target as HTMLElement).closest<HTMLElement>('[data-index]');
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (mod && !event.altKey && (key === 'z' || key === 'y')) {
      event.preventDefault();
      if (key === 'y' || event.shiftKey ? prog.redo() : prog.undo()) focusCard(prog.chosen);
      return;
    }
    if (!card) return;
    const index = Number(card.dataset.index);
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (step !== 0 && !event.altKey) {
      event.preventDefault();
      if (mod) {
        if (prog.moveChord(index, index + step)) focusCard(prog.chosen);
      } else if (event.shiftKey) {
        const beats = draft?.chords[index]?.beats ?? 1;
        prog.setBeats(index, beats + step);
      } else choose(index + step);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      choose(event.key === 'Home' ? 0 : count - 1);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      if (prog.removeChord(index)) focusCard(prog.chosen);
    } else if (mod && key === 'd') {
      event.preventDefault();
      if (prog.duplicateChord(index)) focusCard(prog.chosen);
    }
  }

  /** Runs a button's edit and puts the focus back on the chosen card, if it has one. */
  function run(edit: () => unknown) {
    edit();
    focusCard(prog.chosen);
  }

  // Dragging a card onto another moves it there.
  let dragging = $state<number | null>(null);
  let over = $state<number | null>(null);

  function drop(index: number) {
    const from = dragging;
    dragging = over = null;
    if (from !== null && prog.moveChord(from, index)) focusCard(prog.chosen);
  }

  // Dragging a card's right edge changes its length: one beat per `unit` of pointer travel.
  const FALLBACK_UNIT = 52;
  let resize: { index: number; x: number; beats: number; unit: number } | null = null;

  function resizeStart(event: PointerEvent, index: number, beats: number) {
    const cell = (event.currentTarget as HTMLElement).parentElement;
    const unit = cell && cell.offsetWidth > 0 ? cell.offsetWidth / beats : FALLBACK_UNIT;
    resize = { index, x: event.clientX, beats, unit };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    prog.select(index);
    event.preventDefault();
  }

  function resizeMove(event: PointerEvent) {
    if (!resize) return;
    const beats = resize.beats + Math.round((event.clientX - resize.x) / resize.unit);
    prog.setBeats(resize.index, beats, true);
  }

  function resizeEnd() {
    if (resize) prog.endDrag();
    resize = null;
  }
</script>

{#if draft && view}
  <!-- The keys come from the buttons and cards inside; the section only listens as they bubble. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <section class="bars" aria-label="Bars" bind:this={root} onkeydown={onkey}>
    <div class="head">
      <h2>Bars</h2>
      <fieldset class="segmented">
        <legend>Show</legend>
        {#each PROGRESSION_SHOWS as value (value)}
          <label>
            <input
              type="radio"
              name="progression-show-{uid}"
              {value}
              checked={show === value}
              onchange={() => settings.update({ progressions: { show: value } }).catch(() => {})}
            />
            <span>{SHOWS[value]}</span>
          </label>
        {/each}
      </fieldset>
      <div class="tools" role="toolbar" aria-label="Edit bars">
        <button type="button" onclick={() => run(() => prog.addBar())}>Add bar</button>
        <button
          type="button"
          disabled={chosen === null}
          onclick={() => run(() => chosen !== null && prog.duplicateChord(chosen))}
          >Duplicate</button
        >
        <button
          type="button"
          disabled={chosen === null}
          onclick={() => run(() => chosen !== null && prog.removeChord(chosen))}>Remove</button
        >
        <button
          type="button"
          aria-label="Move chord earlier"
          title="Move chord earlier (Ctrl+Left)"
          disabled={chosen === null || chosen === 0}
          onclick={() => run(() => chosen !== null && prog.moveChord(chosen, chosen - 1))}
          ><span aria-hidden="true">◀</span></button
        >
        <button
          type="button"
          aria-label="Move chord later"
          title="Move chord later (Ctrl+Right)"
          disabled={chosen === null || chosen === count - 1}
          onclick={() => run(() => chosen !== null && prog.moveChord(chosen, chosen + 1))}
          ><span aria-hidden="true">▶</span></button
        >
        <button
          type="button"
          aria-label="Shorten chord by a beat"
          title="Shorten by a beat (Shift+Left)"
          disabled={chosen === null || (draft.chords[chosen]?.beats ?? 1) <= 1}
          onclick={() =>
            run(() => chosen !== null && prog.setBeats(chosen, draft.chords[chosen].beats - 1))}
          ><span aria-hidden="true">− beat</span></button
        >
        <button
          type="button"
          aria-label="Lengthen chord by a beat"
          title="Lengthen by a beat (Shift+Right)"
          disabled={chosen === null}
          onclick={() =>
            run(() => chosen !== null && prog.setBeats(chosen, draft.chords[chosen].beats + 1))}
          ><span aria-hidden="true">+ beat</span></button
        >
        <button
          type="button"
          title="Undo (Ctrl+Z)"
          disabled={!prog.canUndo}
          onclick={() => run(() => prog.undo())}>Undo</button
        >
        <button
          type="button"
          title="Redo (Ctrl+Shift+Z)"
          disabled={!prog.canRedo}
          onclick={() => run(() => prog.redo())}>Redo</button
        >
      </div>
    </div>

    {#if count === 0}
      <p class="empty">No chords yet. Add bar starts the progression on its tonic chord.</p>
    {:else}
      <div class="scroll">
        <div
          class="canvas"
          style:--beats={totalBeats}
          style:--per-bar={perBar}
          style:--lanes={lanes}
        >
          <div class="ruler" aria-hidden="true">
            {#if loop}
              <span class="loop-range" style:--at={loop.from} style:--span={loop.to - loop.from}
              ></span>
            {/if}
            {#if playBeat !== null}<span class="beat-now" style:--at={playBeat}></span>{/if}
            {#each bars as bar (bar)}
              <span class="bar-number" style:--at={(bar - 1) * perBar}>{bar}</span>
            {/each}
          </div>
          <ol class="track" aria-label="Chords of {draft.name}">
            {#each cards as card (card.index)}
              <li
                class:chosen={chosen === card.index}
                class:playing={playingChord === card.index}
                class:over={over === card.index && dragging !== card.index}
                style:--span={card.beats}
                ondragover={(e) => {
                  if (dragging === null) return;
                  e.preventDefault();
                  over = card.index;
                }}
                ondragleave={() => (over = null)}
                ondrop={(e) => {
                  e.preventDefault();
                  drop(card.index);
                }}
              >
                <button
                  type="button"
                  class="card"
                  data-index={card.index}
                  draggable="true"
                  tabindex={card.index === focusable ? 0 : -1}
                  aria-pressed={chosen === card.index}
                  aria-current={playingChord === card.index ? 'step' : undefined}
                  aria-label={card.name}
                  onclick={() => prog.select(card.index)}
                  ondragstart={() => (dragging = card.index)}
                  ondragend={() => (dragging = over = null)}
                >
                  <span class="lead">
                    {#if card.function}
                      <span
                        class="function"
                        style:background={card.function.color}
                        aria-hidden="true"
                        title={card.function.name}>{card.function.letter}</span
                      >
                    {/if}
                    <span class="main">{card.main}</span>
                  </span>
                  <span class={['sub', show !== 'symbols' && 'symbol']}>{card.sub}</span>
                  {#if card.why}<span
                      class="why"
                      title={card.heard ? `${card.why}, heard as ${card.heard}` : card.why}
                      >{card.why}</span
                    >{/if}
                </button>
                <span
                  class="edge"
                  aria-hidden="true"
                  title="Drag to change the length"
                  onpointerdown={(e) => resizeStart(e, card.index, card.beats)}
                  onpointermove={resizeMove}
                  onpointerup={resizeEnd}
                  onpointercancel={resizeEnd}
                ></span>
              </li>
            {/each}
          </ol>
          {#if brackets.length > 0}
            <ul class="brackets" aria-label="Cadences and patterns">
              {#each brackets as bracket, i (i)}
                <li
                  class:cadence={bracket.cadence}
                  style:--at={bracket.left}
                  style:--span={bracket.span}
                  style:--lane={bracket.lane}
                  aria-label="{bracket.label}, bars {bracket.firstBar + 1} to {bracket.lastBar + 1}"
                >
                  <span aria-hidden="true">{bracket.label}</span>
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      </div>
      <p class="hint">
        Left and Right choose a chord; Ctrl with them moves it, Shift with them changes its length;
        Delete removes, Ctrl+D duplicates, Ctrl+Z undoes. Or drag a card, or its right edge.
      </p>
    {/if}
  </section>
{/if}

<style>
  .bars {
    --unit: 3.5rem;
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
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    margin-left: auto;
  }

  .empty,
  .hint {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.8125rem;
  }

  .scroll {
    overflow-x: auto;
    padding-bottom: 0.25rem;
  }

  .canvas {
    position: relative;
    width: calc(var(--unit) * var(--beats));
    min-width: min-content;
  }

  /* Bar numbers over a ruler whose ticks are the beats and whose taller lines are the bars. */
  .ruler {
    position: relative;
    height: 1.5rem;
    background-image:
      repeating-linear-gradient(to right, var(--border-strong) 0 1px, transparent 1px var(--unit)),
      repeating-linear-gradient(
        to right,
        var(--text-muted) 0 1px,
        transparent 1px calc(var(--unit) * var(--per-bar))
      );
    background-size:
      100% 0.375rem,
      100% 100%;
    background-position:
      0 100%,
      0 0;
    background-repeat: no-repeat;
  }

  .bar-number {
    position: absolute;
    left: calc(var(--unit) * var(--at) + 0.25rem);
    top: 0;
    color: var(--text-muted);
    font-size: 0.75rem;
  }

  .track {
    display: flex;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .track li {
    position: relative;
    flex: none;
    box-sizing: border-box;
    width: calc(var(--unit) * var(--span));
    padding: 0.25rem 2px;
  }

  .track li.over .card {
    outline: 2px dashed var(--accent);
  }

  .card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.125rem;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    min-height: 5.5rem;
    padding: 0.375rem 0.5rem;
    overflow: hidden;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    text-align: left;
    cursor: grab;
  }

  .chosen .card {
    border-color: var(--accent);
    box-shadow: inset 0 0 0 2px var(--accent);
  }

  /* The chord playing: a tint, and a bar under the card, so it shows without colour too. */
  .playing .card {
    background: color-mix(in srgb, var(--accent) 16%, var(--surface));
    border-bottom: 4px solid var(--accent);
  }

  /* The bars a Loop of "Bars" repeats, and the beat playing, on the ruler. */
  .loop-range,
  .beat-now {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(var(--unit) * var(--at));
    pointer-events: none;
  }

  .loop-range {
    width: calc(var(--unit) * var(--span));
    border-bottom: 3px solid var(--accent);
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }

  .beat-now {
    width: var(--unit);
    background: var(--accent);
    opacity: 0.55;
  }

  .lead {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    max-width: 100%;
  }

  .function {
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 999px;
    color: var(--fretboard-dot-text);
    font-size: 0.75rem;
    font-weight: 700;
    line-height: 1.25rem;
    text-align: center;
  }

  .main {
    overflow: hidden;
    font-size: 1.125rem;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sub {
    max-width: 100%;
    overflow: hidden;
    color: var(--text-muted);
    font-size: 0.8125rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .why {
    max-width: 100%;
    overflow: hidden;
    color: var(--text-muted);
    font-size: 0.6875rem;
    font-style: italic;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* The right edge: the handle that changes the length. */
  .edge {
    position: absolute;
    top: 0.25rem;
    right: 0;
    bottom: 0.25rem;
    width: 0.5rem;
    cursor: ew-resize;
    touch-action: none;
  }

  .edge:hover {
    background: var(--accent);
    opacity: 0.4;
  }

  .brackets {
    position: relative;
    height: calc(1.5rem * var(--lanes));
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .brackets li {
    position: absolute;
    top: calc(1.5rem * var(--lane));
    left: calc(var(--unit) * var(--at) + 2px);
    box-sizing: border-box;
    width: calc(var(--unit) * var(--span) - 4px);
    height: 1.25rem;
    overflow: hidden;
    border: 1px dashed var(--text-muted);
    border-top: none;
    border-radius: 0 0 var(--radius) var(--radius);
    color: var(--text-muted);
    font-size: 0.75rem;
    line-height: 1.25rem;
    text-align: center;
    white-space: nowrap;
  }

  .brackets li.cadence {
    border-style: solid;
    border-color: var(--border-strong);
    color: var(--text);
    font-weight: 600;
  }
</style>
