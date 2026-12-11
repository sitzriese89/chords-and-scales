<script lang="ts">
  import { AudioEngine, setAudio } from './lib/audio';
  import {
    ChordEditorDialog,
    ChordPicker,
    ChordState,
    ChordSummary,
    harmonizer as coreHarmonizer,
    setChordState,
    type Harmonizer,
  } from './lib/chords';
  import {
    ScaleEditorDialog,
    ScaleEditorState,
    ScaleExplorer,
    ScalePicker,
    setScaleEditor,
  } from './lib/explorer';
  import { createPrinter, svgToPng, type Printer, type Rasterize } from './lib/export';
  import { InstrumentButton } from './lib/instrument';
  import { Drawer, EmptyState } from './lib/panels';
  import {
    ProgressionPicker,
    ProgressionState,
    Bars,
    ChordTools,
    ProgressionSummary,
    setProgressionState,
    Shapes,
    Transport,
  } from './lib/progressions';
  import { SettingsStore, setSettings, type Page } from './lib/settings';
  import type { Random } from './lib/random';
  import { setSheet, SheetStore, SheetView } from './lib/sheet';
  import { SettingsDialog } from './lib/shell';
  import { createStorage, createUserFiles, type Storage, type UserFiles } from './lib/storage';
  import { setTagFilters, TagFilters } from './lib/tags';
  import { applyTheme, setThemes, ThemeLibrary } from './lib/themes';
  import { version } from './lib/theory';
  import { setUserCatalogs, UserCatalogs } from './lib/user-catalogs.svelte';
  import { ChordNeck, VoicingBrowser, VoicingConstraints } from './lib/voicings';

  // Tests pass their own storage, audio engine, harmonizer, random numbers, user files, PNG
  // rasterizer and printer; the app picks Tauri files or localStorage (ADR-4), the Web Audio
  // engine (ADR-28), the core's harmonize (ADR-32), `Math.random` for the random pick
  // (ADR-42), save dialogs or downloads for exports (ADR-17, ADR-44), a canvas for PNGs and
  // the webview's print dialog (ADR-45).
  const {
    storage = createStorage(),
    audio: injectedAudio,
    harmonizer = coreHarmonizer,
    random = Math.random,
    files = createUserFiles(),
    rasterize = (svg: string, scale: number) => svgToPng(svg, scale),
    printer = createPrinter(),
  }: {
    storage?: Storage;
    audio?: AudioEngine;
    harmonizer?: Harmonizer | null;
    random?: Random;
    files?: UserFiles;
    rasterize?: Rasterize;
    printer?: Printer;
  } = $props();

  const coreVersion = version();

  // Settings load once at start and save on every change (ADR-17). The storage is fixed for
  // the app's lifetime, so taking the prop's initial value is intended.
  // svelte-ignore state_referenced_locally
  const settings = new SettingsStore(storage);
  setSettings(settings);
  // The user's scales, chords and tunings; editors save through it and it tells the views
  // (ADR-24).
  // svelte-ignore state_referenced_locally
  const catalogs = new UserCatalogs(storage);
  setUserCatalogs(catalogs);
  // The tag chips of the scale and chord pickers, and what they let through (ADR-41).
  setTagFilters(new TagFilters(catalogs));
  // The built-in themes and the user's theme files (ADR-40).
  // svelte-ignore state_referenced_locally
  const themes = new ThemeLibrary(storage);
  setThemes(themes);
  // The export sheet: the items the "Add … to sheet" buttons collect, saved as `sheet.toml`
  // (ADR-43).
  // svelte-ignore state_referenced_locally
  const sheet = new SheetStore(storage);
  setSheet(sheet);
  // The chosen chord: the chord picker, Harmonize and reverse lookup choose it, the Chords page
  // shows it with its shapes (ADR-32, ADR-54).
  // svelte-ignore state_referenced_locally
  setChordState(new ChordState(settings, harmonizer, catalogs));
  // The progression the Progressions page shows and edits (ADR-71, ADR-83).
  const progression = new ProgressionState(settings, catalogs);
  setProgressionState(progression);
  // Whether the scale editor is open: the picker opens it, reverse lookup too (ADR-38).
  setScaleEditor(new ScaleEditorState());

  // The sound: no AudioContext exists until the first click or key press (ADR-28). Volume and
  // mute follow the settings. The engine is closed when the app goes, unless a test owns it.
  // svelte-ignore state_referenced_locally
  const audio = injectedAudio ?? new AudioEngine();
  setAudio(audio);
  $effect(() => audio.configure(settings.current.audio));
  $effect(() => () => {
    if (!injectedAudio) audio.dispose();
  });

  // The views wait for the settings and the user's scales and tunings, so the last view
  // appears at once instead of after a flash of the defaults.
  let ready = $state(false);
  Promise.all([settings.load(), catalogs.load(), themes.load(), sheet.load()]).then(() => {
    progression.restore();
    ready = true;
  });
  const fileProblems = $derived(catalogs.problems);

  // The chosen theme in the chosen scheme; with "System" it follows the OS until either
  // changes (ADR-40).
  $effect(() => applyTheme(themes.get(settings.current.themeId), settings.current.theme));

  // The page under the toolbar is a setting, so the app opens where it was left (ADR-51). A
  // failed save is shown by the store's warning.
  const page = $derived(settings.current.page);
  const pages: { id: Page; label: () => string }[] = [
    { id: 'scales', label: () => 'Scales' },
    { id: 'chords', label: () => 'Chords' },
    { id: 'progressions', label: () => 'Progressions' },
    { id: 'circle', label: () => 'Circle' },
    { id: 'sheet', label: () => `Sheet (${sheet.items.length})` },
  ];
  function show(next: Page) {
    if (next !== page) settings.update({ page: next }).catch(() => {});
  }

  // The page's picker in a drawer: the scale picker on Scales, the chord picker on Chords, the
  // progression picker on Progressions.
  // Closed at start and on every page switch, also one made by Harmonize; not saved (ADR-51).
  const pickers: Partial<Record<Page, { id: string; title: string }>> = {
    scales: { id: 'scale-drawer', title: 'Choose scale' },
    chords: { id: 'chord-drawer', title: 'Choose chord' },
    progressions: { id: 'progression-drawer', title: 'Choose progression' },
  };
  const picker = $derived(pickers[page]);
  let openPicker = $state<Page | null>(null);
  let pickerButton = $state<HTMLButtonElement>();
  $effect.pre(() => {
    void page;
    openPicker = null;
  });
  function togglePicker() {
    openPicker = openPicker === page ? null : page;
  }
  const closePicker = () => (openPicker = null);
  // The Chords page's empty state opens the same drawer as the toolbar button, and closing it
  // returns focus to that button, as after the button opened it (ADR-53).
  const openChordPicker = () => (openPicker = 'chords');
  // The same for the Progressions page's empty state.
  const openProgressionPicker = () => (openPicker = 'progressions');
  // The sticky toolbar's height, which wraps on a narrow window: what stays in view under it
  // (the chosen shape's panel, ADR-73) is placed below it.
  // jsdom has no ResizeObserver: there the height stays 0.
  let top = $state<HTMLDivElement>();
  let topHeight = $state(0);
  $effect(() => {
    const element = top;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => (topHeight = element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  });
</script>

<!--
  The app shell (ADR-51, ADR-53): one toolbar, sticky at the top, and the page under it at the
  full width.
  - Toolbar, left to right: the title; the page tabs (Scales, Chords, Progressions, Circle,
    Sheet with its item count); the page's picker button, "Choose scale" on Scales, "Choose
    chord" on Chords and "Choose progression" on Progressions, which opens that picker in a
    drawer from the left; a gap; the instrument
    button, a summary of the neck that opens the instrument settings (ADR-24) in a popover;
    ⚙ Settings, a dialog with Sound (ADR-28) and Appearance (ADR-40). On a narrow window it
    wraps.
  - Scales: the view toggles and the scale explorer (ADR-23); its neck shows the scale only.
  - Chords: the chosen chord's heading card (SPEC §5.3) with its neck, the chosen shape marked
    on it (ADR-68), and the constraints docked under it; then the voicing browser (ADR-37): the
    shapes, with the chosen one in a panel beside them that stays in view under the toolbar
    (ADR-73).
  - Progressions: the chosen progression's heading card (ADR-71, ADR-83), the playback row
    under it (ADR-87) and the bars (ADR-84).
  - Circle: an empty state until the circle of fifths is built (ADR-71).
  - Sheet: the export sheet (ADR-43).
  The scale and chord editors are modal and live outside the pages, so they open from
  anywhere: reverse lookup on the Scales page opens both (ADR-38). A degree chord in
  Harmonize or a chord in reverse lookup switches to the Chords page.
-->
<div class="app" style:--toolbar-height="{topHeight}px">
  <div class="top" bind:this={top}>
    <header class="toolbar">
      <h1>Chords &amp; Scales</h1>
      {#if ready}
        <nav class="pages" aria-label="Pages">
          {#each pages as p (p.id)}
            <button
              type="button"
              aria-current={page === p.id ? 'page' : undefined}
              onclick={() => show(p.id)}>{p.label()}</button
            >
          {/each}
        </nav>
        {#if picker}
          <button
            bind:this={pickerButton}
            type="button"
            class="picker-button"
            aria-expanded={openPicker === page}
            aria-controls={picker.id}
            onclick={togglePicker}><span aria-hidden="true">☰</span> {picker.title}</button
          >
        {/if}
        <span class="gap"></span>
        <InstrumentButton />
        <SettingsDialog />
      {/if}
    </header>
    {#if ready}
      <Drawer
        id="scale-drawer"
        title="Choose scale"
        open={openPicker === 'scales' && page === 'scales'}
        onclose={closePicker}
        opener={pickerButton}
      >
        <ScalePicker {random} />
      </Drawer>
      <Drawer
        id="chord-drawer"
        title="Choose chord"
        open={openPicker === 'chords' && page === 'chords'}
        onclose={closePicker}
        opener={pickerButton}
      >
        <ChordPicker {random} />
      </Drawer>
      <Drawer
        id="progression-drawer"
        title="Choose progression"
        open={openPicker === 'progressions' && page === 'progressions'}
        onclose={closePicker}
        opener={pickerButton}
      >
        <ProgressionPicker {random} {files} />
      </Drawer>
    {/if}
  </div>

  {#if settings.warning}
    <div class="settings-warning" role="status">
      <p>{settings.warning}</p>
      <button type="button" class="primary" onclick={() => settings.dismissWarning()}
        >Dismiss</button
      >
    </div>
  {/if}

  {#if fileProblems.length > 0}
    <details class="file-problems">
      <summary>
        {fileProblems.length === 1 ? 'One problem' : `${fileProblems.length} problems`} with your files:
        some items or tag rules were not used
      </summary>
      <ul>
        {#each fileProblems as problem (problem)}
          <li>{problem}</li>
        {/each}
      </ul>
    </details>
  {/if}

  {#if !ready}
    <p class="muted">Loading…</p>
  {:else}
    <!-- Scales and Chords stay mounted while hidden, so a selection, an open row or a typed
         symbol is still there on coming back (ADR-53). -->
    <main class="page scales" aria-label="Scales" hidden={page !== 'scales'}>
      <ScaleExplorer />
    </main>
    <main class="page chords" aria-label="Chords" hidden={page !== 'chords'}>
      <!-- The chord's heading card with its neck and the constraints docked under it (ADR-68),
           then its shapes; the app joins them, so chords/ needs nothing from voicings/
           (ADR-54). -->
      <ChordSummary onchoose={openChordPicker}>
        {#snippet neck()}
          <ChordNeck />
        {/snippet}
        {#snippet dock()}
          <VoicingConstraints />
        {/snippet}
      </ChordSummary>
      <VoicingBrowser />
    </main>
    <main class="page progressions" aria-label="Progressions" hidden={page !== 'progressions'}>
      <ProgressionSummary onchoose={openProgressionPicker} />
      <Transport />
      <Bars />
      <ChordTools />
      <Shapes />
    </main>
    <main class="page circle" aria-label="Circle" hidden={page !== 'circle'}>
      <EmptyState
        title="The circle of fifths is coming"
        action="Go to Progressions"
        onaction={() => show('progressions')}
      >
        Keys, their chords and how they relate will be drawn here. Until then, the Progressions page
        spells every chord by its key.
      </EmptyState>
    </main>
    <!-- The sheet is mounted only while shown: its print styles print the sheet alone whenever
         it is on the page (ADR-45). -->
    {#if page === 'sheet'}
      <main class="page sheet" aria-label="Sheet">
        <SheetView {files} {rasterize} {printer} />
      </main>
    {/if}
  {/if}

  <!-- At the bottom of the window, however short the page (ADR-56). -->
  <footer class="footer">
    <p class="version">Theory core v{coreVersion}</p>
  </footer>
</div>

{#if ready}
  <ScaleEditorDialog />
  <ChordEditorDialog />
{/if}

<style>
  /* The app fills the window's height, so the footer sits at its bottom (ADR-56). */
  .app {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    min-height: 100vh;
    min-height: 100dvh;
  }

  .footer {
    margin-top: auto;
    padding: 0.75rem 0 1rem;
    border-top: 1px solid var(--border);
  }

  .version {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.75rem;
  }

  /* The toolbar stays in view; the drawer hangs under it. */
  .top {
    position: sticky;
    z-index: 4;
    top: 0;
    padding-top: 1rem;
    background: var(--surface);
    --drawer-top: 100%;
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid var(--border);
  }

  h1 {
    margin: 0;
    font-size: 1.0625rem;
    letter-spacing: -0.01em;
  }

  .gap {
    flex: 1;
  }

  /* Page tabs read as navigation, not as an option (ADR-56): a recessed strip, the current
     page raised and bold, the others muted. */
  .pages {
    display: flex;
    gap: 0.125rem;
    padding: 0.1875rem;
    border: 1px solid var(--border);
    border-radius: calc(var(--radius) + 0.1875rem);
    background: var(--surface-sunken);
  }

  .pages button {
    min-height: 1.75rem;
    border-color: transparent;
    background: transparent;
    color: var(--text-muted);
  }

  .pages button:hover {
    border-color: transparent;
    color: var(--text);
  }

  .pages button[aria-current='page'] {
    color: var(--text);
    background: var(--surface-raised);
    border-color: var(--border);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.12);
    font-weight: 600;
  }

  .picker-button[aria-expanded='true'] {
    border-color: var(--accent);
  }

  .page {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    min-width: 0;
  }

  .page[hidden] {
    display: none;
  }

  .settings-warning {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    justify-content: space-between;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--border-strong);
    border-left: 4px solid var(--text-danger);
    border-radius: var(--radius);
    background: var(--surface-raised);
    color: var(--text);
    font-size: 0.875rem;
  }

  .settings-warning p {
    margin: 0;
  }

  .muted {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.875rem;
  }

  .file-problems {
    font-size: 0.875rem;
    color: var(--text-muted);
  }

  .file-problems summary {
    cursor: pointer;
  }

  .file-problems ul {
    margin: 0.25rem 0 0;
    padding-left: 1.25rem;
  }
</style>
