<!--
  @component
  The playback row of the Progressions page (SPEC §5.12, ADR-71, ADR-85), docked under the
  heading card: **Play**/**Stop**, **Loop** (Off, All, or the bars From to To), **Tempo** (40 to
  240 BPM, − and + and **Tap**), **Play as** (Block, Strum, Arpeggio, or a built-in Pattern),
  **Count-in** (Off or 1 bar) and **Click** (Off or On). All of them are saved settings
  (`[progressions]`) and apply to a run in progress, Loop from the next pass.

  The chords sound as the shape the core picks for each (`playback.ts`) through the synth
  (ADR-28); the timing is the transport's (`audio/transport.ts`). The playing bar and beat go to
  `ProgressionState.playhead`, which the bars mark and the shapes and neck follow. With sound
  muted it still runs, silently, so the bars can be followed.

  Playback stops when another progression is chosen, the progression is cleared or another page
  is shown.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { getAudio, PATTERNS, silentSink, tapTempo, Transport } from '../audio';
  import {
    getSettings,
    LOOPS,
    MAX_TEMPO,
    MIN_TEMPO,
    PLAY_AS,
    PLAY_PATTERNS,
    type Loop,
    type PlayAs,
  } from '../settings';
  import { playbackPitches, playbackPlan } from './playback';
  import { beatsPerBar, getProgressionState } from './state.svelte';

  const settings = getSettings();
  const audio = getAudio();
  const prog = getProgressionState();
  const uid = $props.id();

  const draft = $derived(prog.draft);
  const pb = $derived(settings.current.progressions);
  const silent = $derived(settings.current.audio.muted || settings.current.audio.volume === 0);

  const LOOP_LABELS: Record<Loop, string> = { off: 'Off', all: 'All', bars: 'Bars' };
  const PLAY_AS_LABELS: Record<PlayAs, string> = {
    block: 'Block',
    strum: 'Strum',
    arpeggio: 'Arpeggio',
    pattern: 'Pattern',
  };

  const perBar = $derived(beatsPerBar(draft?.time ?? '4/4'));
  const barCount = $derived(
    Math.max(1, Math.ceil((draft?.chords.reduce((n, c) => n + c.beats, 0) ?? 0) / perBar)),
  );
  const empty = $derived((draft?.chords.length ?? 0) === 0);

  // The shapes to play, worked out when playback asks for them, and again when they change.
  const pitches = $derived(draft ? playbackPitches($state.snapshot(draft), settings.current) : []);

  let transport: Transport | null = null;

  function play() {
    if (!prog.draft) return;
    transport?.stop();
    const run: Transport = new Transport({
      // A sound the browser won't make (muted, no gesture yet) still moves the bars.
      sink: audio.transportSink() ?? silentSink(),
      plan: () =>
        playbackPlan(
          prog.draft
            ? $state.snapshot(prog.draft)
            : { id: '', name: '', key: '', time: '4/4', chords: [] },
          pitches,
        ),
      settings: () => ({ ...settings.current.progressions, bars: prog.loopBars }),
      onplayhead: (head) => {
        if (transport === run) prog.playhead = head;
      },
      onend: () => {
        if (transport === run) finish();
      },
    });
    transport = run;
    prog.playing = run.start();
    if (!prog.playing) transport = null;
  }

  function finish() {
    transport = null;
    prog.playing = false;
    prog.playhead = null;
  }

  function stop() {
    transport?.stop();
    finish();
  }

  // Playback belongs to the progression it was started on and to this page: choosing another,
  // clearing it, saving it under a new id or leaving the page stops it. Edits do not.
  const cleared = $derived(prog.draft === null);
  const place = $derived(`${prog.source?.builtIn}:${prog.source?.id}`);
  const here = $derived(settings.current.page === 'progressions');
  $effect(() => {
    void [cleared, place, here];
    untrack(() => {
      if (prog.playing) stop();
    });
  });
  $effect(() => () => transport?.stop());

  const set = (change: Partial<typeof pb>) =>
    settings.update({ progressions: change }).catch(() => {});

  function setTempo(value: number) {
    if (!Number.isFinite(value)) return;
    set({ tempo: Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, Math.round(value))) });
  }

  let taps: number[] = [];
  function tap() {
    const result = tapTempo(taps, performance.now() / 1000);
    taps = result.taps;
    if (result.bpm !== null) setTempo(result.bpm);
  }

  function setBars(which: 'from' | 'to', value: number) {
    if (!Number.isFinite(value)) return;
    prog.loopBars = {
      ...prog.loopBars,
      [which]: Math.min(barCount, Math.max(1, Math.round(value))),
    };
  }

  const status = $derived.by(() => {
    const head = prog.playhead;
    if (!head) return '';
    if (head.countIn) return `Count-in ${head.beat + 1}`;
    return `Bar ${Math.floor(head.beat / perBar) + 1}, beat ${(head.beat % perBar) + 1}`;
  });
</script>

{#if draft}
  <section class="playback" aria-label="Playback">
    <button
      type="button"
      class="play primary"
      disabled={empty}
      aria-pressed={prog.playing}
      title={prog.playing ? 'Stop' : 'Play'}
      onclick={() => (prog.playing ? stop() : play())}
    >
      <span aria-hidden="true">{prog.playing ? '■' : '▶'}</span>
      {prog.playing ? 'Stop' : 'Play'}
    </button>

    <fieldset class="segmented">
      <legend>Loop</legend>
      {#each LOOPS as value (value)}
        <label>
          <input
            type="radio"
            name="playback-loop-{uid}"
            {value}
            checked={pb.loop === value}
            onchange={() => set({ loop: value })}
          />
          <span>{LOOP_LABELS[value]}</span>
        </label>
      {/each}
    </fieldset>
    {#if pb.loop === 'bars'}
      <div class="range" role="group" aria-label="Bars to loop">
        <label for="playback-from-{uid}">From bar</label>
        <input
          id="playback-from-{uid}"
          class="num"
          type="number"
          min="1"
          max={barCount}
          step="1"
          value={Math.min(prog.loopBars.from, barCount)}
          onchange={(e) => setBars('from', e.currentTarget.valueAsNumber)}
        />
        <label for="playback-to-{uid}">to</label>
        <input
          id="playback-to-{uid}"
          class="num"
          type="number"
          min="1"
          max={barCount}
          step="1"
          value={Math.min(prog.loopBars.to, barCount)}
          onchange={(e) => setBars('to', e.currentTarget.valueAsNumber)}
        />
      </div>
    {/if}

    <div class="tempo" role="group" aria-label="Tempo">
      <label for="playback-tempo-{uid}" class="caption">Tempo</label>
      <button
        type="button"
        class="step"
        aria-label="Slower"
        title="Slower"
        disabled={pb.tempo <= MIN_TEMPO}
        onclick={() => setTempo(pb.tempo - 1)}><span aria-hidden="true">−</span></button
      >
      <input
        id="playback-tempo-{uid}"
        class="num"
        type="number"
        min={MIN_TEMPO}
        max={MAX_TEMPO}
        step="1"
        value={pb.tempo}
        aria-label="Tempo in beats per minute"
        onchange={(e) => {
          setTempo(e.currentTarget.valueAsNumber);
          // An empty or out-of-range entry goes back to what is saved.
          e.currentTarget.value = String(
            Number.isFinite(e.currentTarget.valueAsNumber)
              ? Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, Math.round(e.currentTarget.valueAsNumber)))
              : pb.tempo,
          );
        }}
      />
      <button
        type="button"
        class="step"
        aria-label="Faster"
        title="Faster"
        disabled={pb.tempo >= MAX_TEMPO}
        onclick={() => setTempo(pb.tempo + 1)}><span aria-hidden="true">+</span></button
      >
      <span class="unit" aria-hidden="true">BPM</span>
      <button type="button" title="Tap the beat to set the tempo" onclick={tap}>Tap</button>
    </div>

    <fieldset class="segmented">
      <legend>Play as</legend>
      {#each PLAY_AS as value (value)}
        <label>
          <input
            type="radio"
            name="playback-as-{uid}"
            {value}
            checked={pb.playAs === value}
            onchange={() => set({ playAs: value })}
          />
          <span>{PLAY_AS_LABELS[value]}</span>
        </label>
      {/each}
    </fieldset>
    {#if pb.playAs === 'pattern'}
      <div class="range">
        <label for="playback-pattern-{uid}">Pattern</label>
        <select
          id="playback-pattern-{uid}"
          value={pb.pattern}
          onchange={(e) => set({ pattern: e.currentTarget.value as typeof pb.pattern })}
        >
          {#each PLAY_PATTERNS as id (id)}
            <option value={id}>{PATTERNS[id].name}</option>
          {/each}
        </select>
      </div>
    {/if}

    <fieldset class="segmented">
      <legend>Count-in</legend>
      {#each [false, true] as value (value)}
        <label>
          <input
            type="radio"
            name="playback-count-in-{uid}"
            value={String(value)}
            checked={pb.countIn === value}
            onchange={() => set({ countIn: value })}
          />
          <span>{value ? '1 bar' : 'Off'}</span>
        </label>
      {/each}
    </fieldset>

    <fieldset class="segmented">
      <legend>Click</legend>
      {#each [false, true] as value (value)}
        <label>
          <input
            type="radio"
            name="playback-click-{uid}"
            value={String(value)}
            checked={pb.click === value}
            onchange={() => set({ click: value })}
          />
          <span>{value ? 'On' : 'Off'}</span>
        </label>
      {/each}
    </fieldset>

    <p class="status">
      {#if prog.playing && status}<span class="position">{status}</span>{/if}
      {#if silent}<span class="muted">Sound is muted; the bars still follow.</span>{/if}
    </p>
  </section>
{/if}

<style>
  .playback {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.625rem 1.25rem;
    min-width: 0;
    padding: 0.75rem 1.25rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface-raised);
    box-shadow: var(--shadow-card);
  }

  .play {
    min-width: 5.5rem;
  }

  /* A group's label stays on one line; on a phone the buttons wrap under it instead. */
  .playback :global(fieldset.segmented) {
    flex-wrap: wrap;
    row-gap: 0.25rem;
  }

  .playback :global(fieldset.segmented > legend) {
    white-space: nowrap;
  }

  .tempo,
  .range {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.375rem;
  }

  .caption,
  .range label {
    color: var(--text-muted);
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .caption {
    margin-right: 0.25rem;
  }

  .num {
    width: 4.25rem;
    text-align: center;
  }

  .range .num {
    width: 3.5rem;
  }

  .step {
    width: var(--control-h);
    padding: 0;
  }

  .unit {
    color: var(--text-muted);
    font-size: 0.8125rem;
  }

  .status {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin: 0 0 0 auto;
    color: var(--text-muted);
    font-size: 0.8125rem;
  }

  .position {
    color: var(--text);
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }

  .status:empty {
    display: none;
  }
</style>
