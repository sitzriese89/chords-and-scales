<!--
  @component
  The **Fretboard** section of the Settings dialog (ADR-61): one segmented control per part of
  the neck's look, each a setting saved at once, and a small live preview, because the dialog
  covers the page. The preview is the first frets of the current neck with the current scale. It
  always marks the position (even with "Highlight on the neck" off), so every choice shows; if
  the position is further up the neck, nothing is dimmed or marked.
-->
<script lang="ts">
  import { explorerView } from '../explorer/view';
  import { Fretboard, type NeckLook } from '../fretboard';
  import { getSettings } from '../settings';
  import { getUserCatalogs } from '../user-catalogs.svelte';

  interface Props {
    /** Draw the preview; off while the dialog is closed. */
    preview?: boolean;
  }

  let { preview = true }: Props = $props();

  const settings = getSettings();
  const catalogs = getUserCatalogs();

  type Choice = {
    [K in keyof NeckLook]: {
      key: K;
      legend: string;
      options: { value: NeckLook[K]; text: string }[];
    };
  }[keyof NeckLook];

  const choices: Choice[] = [
    {
      key: 'noteColors',
      legend: 'Note colours',
      options: [
        { value: 'degree', text: 'By degree' },
        { value: 'plain', text: 'Plain' },
      ],
    },
    {
      key: 'notes',
      legend: 'Notes',
      options: [
        { value: 'dots', text: 'Dots' },
        { value: 'tiles', text: 'Tiles' },
      ],
    },
    {
      key: 'outside',
      legend: 'Outside the position',
      options: [
        { value: 'rings', text: 'Rings' },
        { value: 'points', text: 'Points' },
        { value: 'labels', text: 'Labels' },
        { value: 'grey', text: 'Grey' },
      ],
    },
    {
      key: 'board',
      legend: 'Board',
      options: [
        { value: 'polished', text: 'Polished' },
        { value: 'clean', text: 'Clean' },
        { value: 'classic', text: 'Classic' },
      ],
    },
    {
      key: 'position',
      legend: 'Position',
      options: [
        { value: 'shape', text: 'Shape' },
        { value: 'ribbons', text: 'Ribbons' },
        { value: 'bracket', text: 'Bracket' },
        { value: 'spotlight', text: 'Spotlight' },
        { value: 'fingers', text: 'Fingers' },
        { value: 'none', text: 'None' },
      ],
    },
  ];

  /** Frets of the preview, and more if the capo would leave few of them. */
  const PREVIEW_FRETS = 12;
  const PREVIEW_PLAYABLE = 5;
  /** Drawing units: about as wide as twelve frets are on a 24-fret neck. */
  const PREVIEW_NECK_WIDTH = 700;

  const shown = $derived.by(() => {
    if (!preview) return null;
    void catalogs.revision;
    const { tab } = settings.current;
    const neck = (highlight: boolean) => {
      const view = explorerView({ ...settings.current, tab: { ...tab, highlight } });
      const frets = Math.min(view.frets, Math.max(PREVIEW_FRETS, view.capo + PREVIEW_PLAYABLE));
      return { ...view, frets, dots: view.dots.filter((dot) => dot.fret <= frets) };
    };
    const marked = neck(true);
    return marked.dots.some((dot) => dot.role !== 'dim') ? marked : neck(false);
  });

  function ignore() {
    // These values are always valid settings; a failed save is shown by the store's warning.
  }
</script>

<div class="look">
  {#if shown}
    <div class="preview" role="img" aria-label="Preview of the fretboard">
      <div inert aria-hidden="true">
        <Fretboard
          strings={shown.tuning.notes.length}
          frets={shown.frets}
          capo={shown.capo}
          dots={shown.dots}
          leftHanded={settings.current.leftHanded}
          look={settings.current.neck}
          mark={shown.mark}
          neckWidth={PREVIEW_NECK_WIDTH}
          ariaLabel="Preview"
        />
      </div>
    </div>
  {/if}

  {#each choices as choice (choice.key)}
    <fieldset class="segmented">
      <legend>{choice.legend}</legend>
      {#each choice.options as option (option.value)}
        <label>
          <input
            type="radio"
            name="neck-{choice.key}"
            value={option.value}
            checked={settings.current.neck[choice.key] === option.value}
            onchange={() => settings.update({ neck: { [choice.key]: option.value } }).catch(ignore)}
          />
          <span>{option.text}</span>
        </label>
      {/each}
    </fieldset>
  {/each}
</div>

<style>
  .look {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
  }

  .preview {
    min-width: 0;
  }

  /* One label column, so the controls line up; the legend goes above on a narrow window. */
  fieldset.segmented {
    flex-wrap: wrap;
  }

  fieldset.segmented > legend {
    width: 11rem;
    margin-right: 0;
  }

  /* Where the marks don't fit in one row, they wrap as separate buttons. */
  @media (max-width: 32rem) {
    .look fieldset.segmented {
      gap: 0.25rem;
    }

    .look fieldset.segmented > label > span {
      margin-left: 0;
      border-radius: var(--radius);
    }
  }

  @media (max-width: 44rem) {
    fieldset.segmented > legend {
      float: none;
      width: auto;
      margin-bottom: 0.25rem;
    }
  }
</style>
