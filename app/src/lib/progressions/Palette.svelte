<!--
  @component
  The chord palette of the Progressions page (SPEC §5.12, ADR-71, ADR-85): **Add a chord** without
  typing. Triads or 7th chords, in rows: **In <key>** (the key's seven chords), **Borrowed from
  <parallel key>** (its chords that are not in the key) and **Secondary dominants**; and a
  "Type a symbol…" field that reads a chord symbol (`Dm7`, `F#m7b5/C`) or a Roman numeral
  (`ii7`, `bVII`, `V7/vi`) through the core's parsers.

  A click puts the chord after the chosen one (in an empty progression, first), a bar long,
  through `ProgressionState.insertAfter`, the path the suggestions use too. Which chords are in
  the key, borrowed or secondary is the core's (`keyChords`, `borrowedChords`,
  `secondaryDominants`); this component only lists them. The chords' names are the symbols as the
  Settings write them, with the numeral under.
-->
<script lang="ts">
  import { getSettings } from '../settings';
  import {
    borrowedChords,
    borrowedFrom,
    formatChordSymbol,
    keyChords,
    parallelKey,
    parseChordSymbol,
    parseNumeral,
    secondaryDominants,
    type KeyChord,
    type ProgressionChordData,
    type Stacking,
  } from '../theory';
  import { beatsPerBar, getProgressionState } from './state.svelte';

  const settings = getSettings();
  const prog = getProgressionState();
  const uid = $props.id();

  const STACKINGS: { value: Stacking; label: string }[] = [
    { value: 'triads', label: 'Triads' },
    { value: 'sevenths', label: '7th chords' },
  ];
  let stacking = $state<Stacking>('triads');

  type Item = { id: string; chord: ProgressionChordData; symbol: string; numeral: string };
  type Row = { id: string; title: string; items: Item[] };

  const key = $derived(prog.key);
  const beats = $derived(beatsPerBar(prog.draft?.time ?? '4/4'));

  /** The chords the core named, as buttons; one the catalog has no chord for is left out. */
  function items(chords: KeyChord[]): Item[] {
    return chords.flatMap((chord, i) => {
      if (!chord.chordId) return [];
      const symbol = formatChordSymbol(
        chord.tones[0].name,
        chord.chordId,
        undefined,
        settings.current.chordSymbols,
      );
      const data = { root: chord.root, chord: chord.chordId, beats };
      return [{ id: `${i}-${chord.numeralText}`, chord: data, symbol, numeral: chord.numeralText }];
    });
  }

  const rows = $derived.by((): Row[] => {
    if (!key) return [];
    const accidentals = settings.current.accidentals;
    const from = borrowedFrom(key.name);
    const parallel = parallelKey(key.name, from);
    const rows: Row[] = [
      { id: 'key', title: `In ${key.name}`, items: items(keyChords(key.name, stacking)) },
    ];
    if (parallel) {
      rows.push({
        id: 'borrowed',
        title: `Borrowed from ${parallel}`,
        items: items(borrowedChords(key.name, from, stacking, accidentals)),
      });
    }
    rows.push({
      id: 'secondary',
      title: 'Secondary dominants',
      items: items(secondaryDominants(key.name, stacking, accidentals)),
    });
    return rows.filter((row) => row.items.length > 0);
  });

  /** What was last added, for a screen reader: the buttons stay where they are. */
  let status = $state('');

  function add(chord: ProgressionChordData, symbol: string) {
    if (!prog.insertAfter(chord)) return;
    status = `Added ${symbol} as chord ${(prog.chosen ?? 0) + 1}.`;
  }

  let typed = $state('');
  let problem = $state<string | null>(null);

  /** Reads the text as a chord symbol, then as a Roman numeral; says why neither if it can't. */
  function addTyped(event: SubmitEvent) {
    event.preventDefault();
    const text = typed.trim();
    if (!text) return;
    const asSymbol = parseChordSymbol(text);
    if (asSymbol.ok) {
      const chord: ProgressionChordData = { root: asSymbol.root, chord: asSymbol.chordId, beats };
      if (asSymbol.bass) chord.bass = asSymbol.bass;
      add(chord, text);
    } else {
      const asNumeral = parseNumeral(text);
      if (asNumeral.ok) {
        add({ root: asNumeral.root, chord: asNumeral.chordId, beats }, text);
      } else {
        // The reading that got further is the one the text was meant as.
        problem = (asNumeral.position > asSymbol.position ? asNumeral : asSymbol).message;
        return;
      }
    }
    typed = '';
    problem = null;
  }
</script>

{#if prog.draft && key}
  <section class="palette" aria-label="Add a chord">
    <div class="head">
      <h2>Add a chord</h2>
      <fieldset class="segmented">
        <legend>Chords</legend>
        {#each STACKINGS as option (option.value)}
          <label>
            <input
              type="radio"
              name="palette-stacking-{uid}"
              value={option.value}
              checked={stacking === option.value}
              onchange={() => (stacking = option.value)}
            />
            <span>{option.label}</span>
          </label>
        {/each}
      </fieldset>
    </div>

    {#each rows as row (row.id)}
      <div class="row" role="group" aria-labelledby="{uid}-{row.id}">
        <h3 id="{uid}-{row.id}">{row.title}</h3>
        <ul>
          {#each row.items as item (item.id)}
            <li>
              <button
                type="button"
                class="chord"
                aria-label="{item.symbol}, {item.numeral}"
                onclick={() => add(item.chord, item.symbol)}
              >
                <span class="symbol">{item.symbol}</span>
                <span class="numeral" aria-hidden="true">{item.numeral}</span>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {/each}

    <form class="type" onsubmit={addTyped} novalidate>
      <label for="{uid}-type">Type a symbol…</label>
      <input
        id="{uid}-type"
        type="text"
        autocomplete="off"
        spellcheck="false"
        placeholder="Dm7, F#m7b5/C, bVII"
        bind:value={typed}
        aria-invalid={problem !== null}
        aria-describedby={problem ? `${uid}-problem` : undefined}
        oninput={() => (problem = null)}
      />
      <button type="submit" disabled={typed.trim() === ''}>Add</button>
      {#if problem}<p id="{uid}-problem" class="problem" role="alert">{problem}</p>{/if}
    </form>

    <p class="status" role="status">{status}</p>
  </section>
{/if}

<style>
  .palette {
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

  h3 {
    margin: 0 0 0.25rem;
    color: var(--text-muted);
    font-size: 0.8125rem;
    font-weight: 600;
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .chord {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 3.5rem;
    padding: 0.25rem 0.5rem;
    line-height: 1.25;
  }

  .symbol {
    font-weight: 600;
  }

  .numeral {
    color: var(--text-muted);
    font-size: 0.75rem;
  }

  .type {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.375rem 0.5rem;
  }

  .type input {
    flex: 1 1 10rem;
    min-width: 0;
  }

  .problem {
    flex-basis: 100%;
    margin: 0;
    color: var(--text-danger);
    font-size: 0.8125rem;
  }

  .status {
    min-height: 1.1em;
    margin: 0;
    color: var(--text-muted);
    font-size: 0.8125rem;
  }
</style>
