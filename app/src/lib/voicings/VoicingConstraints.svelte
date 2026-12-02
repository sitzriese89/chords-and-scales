<!--
  @component
  The voicing constraints (SPEC §5.6, ADR-37, ADR-47) as one strip: max fret span, start fret,
  and open strings, muted strings and inversions as toggle chips. They are settings, saved on
  change, and the voicing browser's list follows them at once.

  The app docks it at the bottom of the Chords page's heading card (ADR-68), as the Scales
  page's tool row closes its neck panel (ADR-56): the card leaves its panel open at the bottom
  and this strip closes it. A start fret off the neck is refused and put back, with the reason
  as an alert under the controls.
-->
<script lang="ts">
  import { getSettings, MAX_VOICING_SPAN, type Settings } from '../settings';

  const settings = getSettings();

  const SPANS = Array.from({ length: MAX_VOICING_SPAN }, (_, i) => i + 1);
  const constraints = $derived(settings.current.voicings);

  function ignore() {
    // The values are always valid settings; a failed save is shown by the store's warning.
  }

  function constrain(change: Partial<Settings['voicings']>) {
    settings.update({ voicings: change }).catch(ignore);
  }

  /** The highest start fret: the neck's last fret (frets are absolute, ADR-18). */
  const lastFret = $derived(settings.current.instrument.frets);
  let startProblem = $state<string | null>(null);

  /** Saves a typed start fret, 0 to the last fret; anything else is refused and put back. */
  function setStartFret(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const value = input.valueAsNumber;
    if (!Number.isInteger(value) || value < 0 || value > lastFret) {
      startProblem = `The start fret is a fret from 0 to ${lastFret}.`;
      input.value = String(constraints.startFret);
      return;
    }
    startProblem = null;
    constrain({ startFret: value });
  }
</script>

<div class="strip">
  <fieldset class="constraints">
    <legend>Constraints</legend>
    <label>
      Max fret span
      <select
        value={String(constraints.maxSpan)}
        onchange={(e) => constrain({ maxSpan: Number(e.currentTarget.value) })}
      >
        {#each SPANS as span (span)}
          <option value={String(span)}>{span}</option>
        {/each}
      </select>
    </label>
    <label>
      Start fret
      <input
        type="number"
        min="0"
        max={lastFret}
        step="1"
        value={constraints.startFret}
        onchange={setStartFret}
      />
    </label>
    <span class="divider" aria-hidden="true"></span>
    <!-- Toggle chips: the native checkbox lies invisibly over its chip, so focus, Space and
         screen readers work as for any checkbox. -->
    <label class="toggle">
      <input
        type="checkbox"
        checked={constraints.openStrings}
        onchange={(e) => constrain({ openStrings: e.currentTarget.checked })}
      />
      <span>Open strings</span>
    </label>
    <label class="toggle">
      <input
        type="checkbox"
        checked={constraints.mutedStrings}
        onchange={(e) => constrain({ mutedStrings: e.currentTarget.checked })}
      />
      <span>Muted strings</span>
    </label>
    <label class="toggle">
      <input
        type="checkbox"
        checked={constraints.inversions}
        onchange={(e) => constrain({ inversions: e.currentTarget.checked })}
      />
      <span>Inversions</span>
    </label>
  </fieldset>
  {#if startProblem}
    <p class="problem" role="alert">{startProblem}</p>
  {/if}
</div>

<style>
  /* The card's footer strip, like the Scales page's tool row (ADR-56): sunken, the card's
     bottom corners. */
  .strip {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    min-width: 0;
    padding: 0.625rem 1rem;
    border: 1px solid var(--border);
    border-radius: 0 0 var(--radius) var(--radius);
    background: var(--surface-sunken);
  }

  fieldset {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1rem;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    float: left;
    padding: 0;
    color: var(--text-muted);
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.875rem;
  }

  .divider {
    align-self: stretch;
    width: 1px;
    background: var(--border);
  }

  .toggle {
    position: relative;
  }

  .toggle input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .toggle span {
    display: block;
    box-sizing: border-box;
    min-height: 1.75rem;
    padding: 0 0.75rem;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    background: var(--surface);
    line-height: calc(1.75rem - 2px);
    transition:
      background-color 120ms ease,
      border-color 120ms ease,
      color 120ms ease;
  }

  .toggle:hover span {
    border-color: var(--text-muted);
  }

  .toggle input:checked + span {
    color: var(--accent-text);
    background: var(--accent);
    border-color: var(--accent);
  }

  .toggle input:focus-visible + span {
    outline: 2px solid var(--focus-ring);
    outline-offset: 2px;
  }

  input[type='number'] {
    width: 4rem;
  }

  .problem {
    margin: 0;
    color: var(--text-danger);
    font-size: 0.875rem;
  }
</style>
