<!--
  @component
  The suggestions for the chosen chord on the Progressions page (SPEC §5.12, ADR-71, ADR-85),
  in two lists: **Next**, the chords that tend to follow it, and **Replace**, the chords that can
  stand in its place (a tritone substitute, a same-function chord, a split into ii–V, …). Each
  has its chord or chords with their numerals, the reason the rules give and, where a rule has
  one, a mood tag. **Use** adds the chord after the chosen one (through the same insert as the
  palette) or replaces the chosen chord, and chooses it, so the suggestions follow.

  What fits is the core's (`nextChords`, `chordSubstitutes`, ADR-81), read in the chord's place in
  the progression; the names are the symbols as the Settings write them, from `progressionView`.
-->
<script lang="ts">
  import { getSettings } from '../settings';
  import { chordSubstitutes, nextChords, progressionView, type SuggestedChord } from '../theory';
  import { getProgressionState } from './state.svelte';

  const settings = getSettings();
  const prog = getProgressionState();
  const uid = $props.id();

  const draft = $derived(prog.draft);
  const chosen = $derived(prog.chosen);
  const current = $derived(chosen === null ? null : (draft?.chords[chosen] ?? null));

  /** The suggested chords as the page writes chords: symbols and numerals, joined by `–`. */
  function describe(chords: SuggestedChord[]) {
    const view = progressionView(
      { ...$state.snapshot(draft!), chords: chords.map((c) => structuredClone(c.chord)) },
      settings.current.accidentals,
      settings.current.chordSymbols,
    );
    return {
      symbols: view.chords.map((c) => c.symbol ?? '?').join(' – '),
      numerals: chords.map((c) => c.numeral ?? '?').join(' – '),
    };
  }

  type Suggestion = {
    id: string;
    chords: SuggestedChord[];
    symbols: string;
    numerals: string;
    reason: string;
    tag: string | null;
  };

  const suggestions = $derived.by(() => {
    if (!draft || chosen === null || !current) return null;
    const data = $state.snapshot(draft);
    const next: Suggestion[] = nextChords(data, chosen).map((s, i) => ({
      id: `next-${i}`,
      chords: [s.chord],
      ...describe([s.chord]),
      reason: s.reason,
      tag: s.tag,
    }));
    const replace: Suggestion[] = chordSubstitutes(data, chosen).map((s, i) => ({
      id: `replace-${i}`,
      chords: s.chords,
      ...describe(s.chords),
      reason: s.reason,
      tag: s.tag,
    }));
    return { next, replace };
  });

  let status = $state('');

  function useNext(s: Suggestion) {
    if (prog.insertAfter(s.chords[0].chord)) {
      status = `Added ${s.symbols} as chord ${(prog.chosen ?? 0) + 1}.`;
    }
  }

  function useReplace(s: Suggestion) {
    if (
      chosen !== null &&
      prog.replaceChord(
        chosen,
        s.chords.map((c) => c.chord),
      )
    ) {
      status = `Replaced chord ${chosen + 1} with ${s.symbols}.`;
    }
  }
</script>

{#if draft}
  <section class="suggestions" aria-label="Suggestions">
    <h2>Suggestions</h2>
    {#if !suggestions}
      <p class="empty">Choose a chord in the bars to see what can follow it or replace it.</p>
    {:else}
      {#each [{ id: 'next', title: 'Next', list: suggestions.next, use: useNext }, { id: 'replace', title: 'Replace', list: suggestions.replace, use: useReplace }] as group (group.id)}
        <div class="group" role="group" aria-labelledby="{uid}-{group.id}">
          <h3 id="{uid}-{group.id}">{group.title}</h3>
          {#if group.list.length === 0}
            <p class="empty">Nothing to suggest here.</p>
          {:else}
            <ul>
              {#each group.list as s (s.id)}
                <li>
                  <div class="what">
                    <span class="chords">
                      <span class="symbol">{s.symbols}</span>
                      <span class="numeral">{s.numerals}</span>
                      {#if s.tag}<span class="tag">{s.tag}</span>{/if}
                    </span>
                    <span class="reason">{s.reason}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Use {s.symbols} ({group.id === 'next' ? 'next' : 'replace'})"
                    onclick={() => group.use(s)}>Use</button
                  >
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      {/each}
    {/if}
    <p class="status" role="status">{status}</p>
  </section>
{/if}

<style>
  .suggestions {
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

  h2 {
    margin: 0;
    font-size: 1.125rem;
  }

  h3 {
    margin: 0 0 0.25rem;
    color: var(--text-muted);
    font-size: 0.8125rem;
    font-weight: 600;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.375rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
  }

  .what {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
  }

  .chords {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.25rem 0.5rem;
  }

  .symbol {
    font-weight: 600;
  }

  .numeral,
  .reason {
    color: var(--text-muted);
    font-size: 0.8125rem;
  }

  .tag {
    padding: 0 0.5rem;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    font-size: 0.75rem;
  }

  .empty,
  .status {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.8125rem;
  }

  .status {
    min-height: 1.1em;
  }
</style>
