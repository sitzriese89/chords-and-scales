<!--
  @component
  The progression picker (SPEC §5.12, ADR-71, ADR-83), shown in the drawer behind "☰ Choose
  progression" on the Progressions page. A list of the user's progressions first, then the
  built-ins by group, each with its numerals; it can be searched by name, numerals or chords
  (as the page shows them: `ii V I`, `Dm7`, in the key the progression is listed in), and the
  built-ins filtered by mood tag with the chips (ADR-41); the user's carry no tags, so a chip
  hides them. **New** starts an empty progression, **Random** chooses one from what the list
  shows (`random` is the number source, tests pass a seeded one), **Import** adds the
  progressions of a `progressions.toml` to the user's and **Export** saves the user's as one;
  `files` is the pair of dialogs (ADR-44). A chosen progression with changes not yet saved
  asks before another replaces it.
-->
<script lang="ts">
  import { getSettings } from '../settings';
  import type { UserFiles } from '../storage';
  import { getTagFilters, TagChips, tagList, withTags } from '../tags';
  import { progressionView, type ProgressionData } from '../theory';
  import { getUserCatalogs } from '../user-catalogs.svelte';
  import type { Random } from '../random';
  import { getProgressionState } from './state.svelte';

  const { random = Math.random, files }: { random?: Random; files: UserFiles } = $props();

  const settings = getSettings();
  const catalogs = getUserCatalogs();
  const prog = getProgressionState();
  const tagFilter = getTagFilters().progressions;

  let query = $state('');
  /** What waits for the answer to "discard the changes?". */
  let pending = $state<(() => void) | null>(null);
  let confirmingDelete = $state(false);

  const USER = 'user:';
  const BUILT_IN = 'builtin:';
  const valueOf = (id: string, builtIn: boolean) => `${builtIn ? BUILT_IN : USER}${id}`;
  const current = $derived(prog.source ? valueOf(prog.source.id, prog.source.builtIn) : '');

  /** What the search looks in: the name, the numerals and the chord symbols, in one text. */
  const normalize = (text: string) => text.toLowerCase().replaceAll('♭', 'b').replaceAll('♯', '#');
  function searchText(progression: ProgressionData): string {
    const view = progressionView(
      $state.snapshot(progression),
      settings.current.accidentals,
      settings.current.chordSymbols,
    );
    const parts = view.chords.flatMap((c) => [c.numeral ?? '', c.symbol ?? '']);
    return normalize([progression.name, ...parts].join(' '));
  }
  const matches = $derived.by(() => {
    const q = normalize(query.trim());
    return (progression: ProgressionData) => !q || searchText(progression).includes(q);
  });
  const numerals = (progression: ProgressionData) =>
    progressionView(
      $state.snapshot(progression),
      settings.current.accidentals,
      settings.current.chordSymbols,
    )
      .chords.map((c) => c.numeral ?? '?')
      .join(' ');
  const label = (progression: ProgressionData) => `${progression.name} · ${numerals(progression)}`;

  const activeTags = $derived(tagFilter.active);
  /** The user's progressions the search matches; the chips hide them, as they carry no tags. */
  const mine = $derived(activeTags.length > 0 ? [] : catalogs.userProgressions.filter(matches));
  /** The built-ins the chips let through, then those the search matches. */
  const groups = $derived(
    tagFilter.families
      .map((family) => ({
        ...family,
        items: family.items.filter(({ item }) => matches(item)),
      }))
      .filter((family) => family.items.length > 0),
  );
  const shownCount = $derived(mine.length + groups.reduce((n, g) => n + g.items.length, 0));
  const emptyMessage = $derived.by(() => {
    if (activeTags.length === 0) return `No progression matches “${query}”.`;
    const tags = tagList(activeTags);
    const tagged = activeTags.length === 1 ? `the tag ${tags}` : `all of the tags ${tags}`;
    return query.trim()
      ? `No progression with ${tagged} matches “${query}”.`
      : `No progression has ${tagged}.`;
  });

  /** Runs `action` now, or once the user agrees to lose the changes not yet saved. */
  function guard(action: () => void) {
    confirmingDelete = false;
    if (prog.dirty) pending = action;
    else action();
  }

  function choose(event: Event & { currentTarget: HTMLSelectElement }) {
    const value = event.currentTarget.value;
    // The list shows what is chosen until the choice goes through.
    event.currentTarget.value = current;
    const builtIn = value.startsWith(BUILT_IN);
    guard(() => prog.choose(value.slice(builtIn ? BUILT_IN.length : USER.length), builtIn));
  }

  /** Every progression the list shows, but not the one shown now while there is another. */
  const randomSet = $derived([
    ...mine.map((p) => ({ id: p.id, builtIn: false })),
    ...groups.flatMap((g) => g.items.map(({ item }) => ({ id: item.id, builtIn: true }))),
  ]);
  function pickRandom() {
    const others = randomSet.filter((p) => valueOf(p.id, p.builtIn) !== current);
    const pool = others.length > 0 ? others : randomSet;
    const picked = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
    if (picked) guard(() => prog.choose(picked.id, picked.builtIn));
  }

  const confirmed = (yes: boolean) => {
    const action = pending;
    pending = null;
    if (yes) action?.();
  };

  async function deleteCurrent() {
    confirmingDelete = false;
    await prog.remove();
  }
</script>

<div class="picker">
  <div class="field">
    <label for="progression-search">Search progressions</label>
    <input
      id="progression-search"
      type="search"
      autocomplete="off"
      placeholder="Name, numerals or chords"
      bind:value={query}
    />
  </div>

  <div class="field">
    <span class="label">Filter by tag</span>
    <TagChips filter={tagFilter} label="Filter progressions by tag" />
  </div>

  <div class="buttons">
    <button
      type="button"
      disabled={randomSet.length === 0}
      aria-describedby={randomSet.length === 0 ? 'progression-empty' : undefined}
      onclick={pickRandom}>Random progression</button
    >
    <button type="button" onclick={() => guard(() => prog.startNew())}>New progression</button>
  </div>

  {#if pending}
    <div class="confirm" role="group" aria-label="Discard the changes?">
      <p>Discard the changes to “{prog.draft?.name}”?</p>
      <div class="buttons">
        <button type="button" class="danger" onclick={() => confirmed(true)}>Discard</button>
        <button type="button" onclick={() => confirmed(false)}>Keep</button>
      </div>
    </div>
  {/if}

  <div class="field grow">
    <label for="progression-list">Progression</label>
    <select id="progression-list" size="14" value={current} onchange={choose}>
      {#if mine.length > 0}
        <optgroup label="Your progressions">
          {#each mine as progression (progression.id)}
            <option value={valueOf(progression.id, false)}>{label(progression)}</option>
          {/each}
        </optgroup>
      {/if}
      {#each groups as family (family.name)}
        <optgroup label={family.name}>
          {#each family.items as { item: progression, tags } (progression.id)}
            <option value={valueOf(progression.id, true)} title={withTags(progression.name, tags)}
              >{label(progression)}</option
            >
          {/each}
        </optgroup>
      {/each}
    </select>
    {#if shownCount === 0}
      <p id="progression-empty" class="hint" role="status">{emptyMessage}</p>
    {/if}
  </div>

  <div class="own">
    <div class="buttons">
      <button type="button" onclick={() => prog.importFile(files)}>Import progressions</button>
      <button
        type="button"
        disabled={catalogs.userProgressions.length === 0}
        onclick={() => prog.exportFile(files)}>Export progressions</button
      >
      {#if prog.isMine}
        <button type="button" onclick={() => (confirmingDelete = true)}>Delete progression</button>
      {/if}
    </div>
    {#if confirmingDelete && prog.isMine && prog.draft}
      <div class="confirm" role="group" aria-label="Delete {prog.draft.name}?">
        <p>Delete “{prog.draft.name}” from your progressions?</p>
        <div class="buttons">
          <button type="button" class="danger" onclick={deleteCurrent}>Delete</button>
          <button type="button" onclick={() => (confirmingDelete = false)}>Keep</button>
        </div>
      </div>
    {/if}
    {#if prog.notice}
      <p class="hint" role="status">{prog.notice}</p>
    {/if}
    {#if prog.problem}
      <p class="error" role="alert">{prog.problem}</p>
    {/if}
  </div>
</div>

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  /* The list is a list box, not a drop-down. */
  select {
    min-height: 16rem;
    padding: 0.25rem;
  }

  optgroup {
    color: var(--text-muted);
    font-style: normal;
  }

  option {
    color: var(--text);
  }

  .hint,
  .error {
    margin: 0;
    font-size: 0.8125rem;
  }

  .hint {
    color: var(--text-muted);
  }

  .error {
    color: var(--text-danger);
  }

  .own {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }

  .confirm p {
    margin: 0 0 0.375rem;
    font-size: 0.875rem;
  }
</style>
