<!--
  @component
  The heading card of the Progressions page (SPEC §5.12, ADR-71, ADR-83), top to bottom:

  1. the progression's name, editable, with ✕ (Clear progression) beside it; under it its length
     (bars, from the core's view) with the time signature, and its tags as read-only chips (a
     built-in's; the user's progressions have none); at the row's right end a note where the
     Sharps/Flats toggle is on the other pages: this page spells by key (ADR-72);
  2. the key (the 15 names of its mode, both spellings where they differ) and the mode, and
     Transpose − + by a semitone: the numerals stay, the key and the notes move (the core does
     all three; a mode change keeps the tonic and the degrees);
  3. the chords, as a plain list of numeral and symbol until the bars (M13.2) replace it;
  4. Save, which writes `progressions.toml`: a user's progression is replaced, a built-in or a
     new one is added under its name.

  While no progression is chosen it shows the empty state (ADR-56), whose **☰ Choose
  progression** calls `onchoose` (the app opens the drawer). Add to sheet and the Capo helper
  join the card with M13.8 and M13.7.
-->
<script lang="ts">
  import { EmptyState } from '../panels';
  import { getSettings } from '../settings';
  import { listKeys, progressionView, type KeyMode } from '../theory';
  import { getProgressionState, KEY_MODES, TIME_SIGNATURES } from './state.svelte';

  const { onchoose }: { onchoose: () => void } = $props();

  const settings = getSettings();
  const prog = getProgressionState();

  const draft = $derived(prog.draft);
  const key = $derived(prog.key);
  const view = $derived(
    draft
      ? progressionView(
          $state.snapshot(draft),
          settings.current.accidentals,
          settings.current.chordSymbols,
        )
      : null,
  );

  /** `Dorian` from `D Dorian`: the mode's name as the core writes a key of it. */
  const modeLabel = (mode: KeyMode) => {
    const name = listKeys(mode)[0].split(' ').slice(1).join(' ');
    return name.charAt(0).toUpperCase() + name.slice(1);
  };
  const modes = KEY_MODES.map((mode) => ({ mode, label: modeLabel(mode) }));
  /** The keys of the mode; a key outside the 15 names (a typed tonic) is listed too. */
  const keys = $derived.by(() => {
    if (!key) return [];
    const names = listKeys(key.mode);
    return names.includes(key.name) ? names : [...names, key.name];
  });

  const bars = $derived(view?.bars ?? 0);
  const length = $derived(
    view?.chords.length === 0 ? 'No chords yet' : `${bars} ${bars === 1 ? 'bar' : 'bars'}`,
  );
  const saveLabel = $derived(prog.isMine ? 'Save' : 'Save to my progressions');
</script>

<section class="progression-summary" aria-label="Chosen progression">
  {#if draft && view && key}
    <div class="panel">
      <div class="heading">
        <div class="title">
          <div class="name-row">
            <input
              class="name"
              type="text"
              aria-label="Progression name"
              autocomplete="off"
              spellcheck="false"
              value={draft.name}
              oninput={(e) => prog.rename(e.currentTarget.value)}
            />
            <button
              type="button"
              class="clear"
              aria-label="Clear progression"
              title="Clear progression"
              onclick={() => prog.clear()}><span aria-hidden="true">✕</span></button
            >
          </div>
          <p class="length">
            {length} in {draft.time}{prog.dirty ? ' · unsaved changes' : ''}
          </p>
          {#if prog.tags.length > 0}
            <ul class="tags" aria-label="Tags of {draft.name}">
              {#each prog.tags as tag (tag)}
                <li>{tag}</li>
              {/each}
            </ul>
          {/if}
        </div>
        <p class="spelling">
          Notes are spelled by the key here, so the Sharps/Flats setting does not apply.
        </p>
      </div>

      <div class="controls">
        <div class="field">
          <label for="progression-key">Key</label>
          <select
            id="progression-key"
            value={key.name}
            onchange={(e) => prog.setKey(e.currentTarget.value)}
          >
            {#each keys as name (name)}
              <option value={name}>{name}</option>
            {/each}
          </select>
        </div>
        <div class="field">
          <label for="progression-mode">Mode</label>
          <select
            id="progression-mode"
            value={key.mode}
            onchange={(e) => prog.setMode(e.currentTarget.value as KeyMode)}
          >
            {#each modes as { mode, label } (mode)}
              <option value={mode}>{label}</option>
            {/each}
          </select>
        </div>
        <div class="field">
          <label for="progression-time">Time signature</label>
          <select
            id="progression-time"
            value={draft.time}
            onchange={(e) => prog.setTime(e.currentTarget.value)}
          >
            {#each TIME_SIGNATURES as time (time)}
              <option value={time}>{time}</option>
            {/each}
          </select>
        </div>
        <div class="field">
          <span class="label" id="progression-transpose">Transpose</span>
          <div class="buttons" role="group" aria-labelledby="progression-transpose">
            <button
              type="button"
              aria-label="Transpose down a semitone"
              title="Transpose down a semitone"
              onclick={() => prog.transpose(-1)}><span aria-hidden="true">−</span></button
            >
            <button
              type="button"
              aria-label="Transpose up a semitone"
              title="Transpose up a semitone"
              onclick={() => prog.transpose(1)}><span aria-hidden="true">+</span></button
            >
          </div>
        </div>
      </div>

      {#if view.chords.length > 0}
        <ol class="chords" aria-label="Chords of {draft.name}">
          {#each view.chords as chord, index (index)}
            <li>
              <span class="numeral">{chord.numeral ?? '?'}</span>
              <span class="symbol">{chord.symbol ?? '?'}</span>
            </li>
          {/each}
        </ol>
      {/if}

      <div class="actions">
        <button
          type="button"
          class="primary"
          disabled={prog.isMine && !prog.dirty}
          onclick={() => prog.save()}>{saveLabel}</button
        >
        {#if prog.problem}
          <p class="error" role="alert">{prog.problem}</p>
        {/if}
      </div>
    </div>
  {:else}
    <EmptyState
      title="No progression chosen yet"
      icon="☰"
      action="Choose progression"
      onaction={onchoose}
    >
      Pick one of the well-known progressions, or start your own with New in the same drawer.
    </EmptyState>
  {/if}
</section>

<style>
  .progression-summary {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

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

  .heading {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.75rem 2rem;
  }

  .title {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
    flex: 1 1 18rem;
  }

  .name-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  /* The name is the page's headline: a text field that reads as one until it is focused. */
  .name {
    flex: 1;
    min-width: 0;
    padding: 0.125rem 0.375rem;
    border-color: transparent;
    background: transparent;
    font-size: 1.75rem;
    font-weight: 700;
    line-height: 1.2;
  }

  .name:hover,
  .name:focus {
    border-color: var(--border);
  }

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

  .length,
  .spelling {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .spelling {
    max-width: 18rem;
    margin-left: auto;
    font-size: 0.8125rem;
  }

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

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 0.75rem 1.25rem;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .field label,
  .field .label {
    color: var(--text-muted);
    font-size: 0.8125rem;
  }

  .buttons {
    display: flex;
    gap: 0.375rem;
  }

  .chords {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .chords li {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 3rem;
    padding: 0.25rem 0.625rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .numeral {
    color: var(--text-muted);
    font-size: 0.75rem;
  }

  .symbol {
    font-size: 1.125rem;
    font-weight: 600;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 0.75rem;
  }

  .error {
    margin: 0;
    color: var(--text-danger);
    font-size: 0.875rem;
  }
</style>
