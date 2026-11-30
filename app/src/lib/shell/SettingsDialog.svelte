<!--
  @component
  The toolbar's ⚙ Settings button and the modal `<dialog>` it opens (ADR-51, ADR-53), with
  **Sound** (`AudioControls`), **Fretboard** (`NeckLookSettings`, ADR-61) and **Appearance**
  (`ThemePicker`). Every change in it is a
  setting and is saved at once, so it has no OK or Cancel: it closes with ✕, Escape, or a click
  on the backdrop, and focus goes back to the button.
-->
<script lang="ts">
  import { AudioControls } from '../audio';
  import { ThemePicker } from '../themes';
  import NeckLookSettings from './NeckLookSettings.svelte';

  let dialog = $state<HTMLDialogElement>();
  let opener = $state<HTMLButtonElement>();
  /** The neck preview is drawn only while the dialog is open. */
  let shown = $state(false);

  function show() {
    if (!dialog || dialog.open) return;
    shown = true;
    dialog.showModal();
  }

  function close() {
    if (dialog?.open) dialog.close();
  }

  /**
   * Whatever closed it (✕, Escape, the backdrop, the browser), focus returns to ⚙. The event is
   * queued, so the dialog can be open again by the time it arrives.
   */
  function onclose() {
    shown = dialog?.open ?? false;
    if (!shown) opener?.focus();
  }

  // Handled here as well as by the browser, so Escape closes it the same way everywhere.
  function onkeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    close();
  }

  // A click on the dialog element itself, not its content, is a click on the backdrop.
  function onclick(event: MouseEvent) {
    if (event.target === dialog) close();
  }
</script>

<button bind:this={opener} type="button" class="open" aria-haspopup="dialog" onclick={show}
  ><span aria-hidden="true">⚙</span> Settings</button
>

<dialog
  bind:this={dialog}
  class="settings-dialog"
  aria-labelledby="settings-dialog-title"
  {onclose}
  {onkeydown}
  {onclick}
>
  <div class="content">
    <div class="head">
      <h2 id="settings-dialog-title">Settings</h2>
      <button type="button" class="close" aria-label="Close Settings" onclick={close}
        ><span aria-hidden="true">✕</span></button
      >
    </div>
    <section aria-labelledby="settings-sound">
      <h3 id="settings-sound">Sound</h3>
      <AudioControls />
    </section>
    <section aria-labelledby="settings-fretboard">
      <h3 id="settings-fretboard">Fretboard</h3>
      <NeckLookSettings preview={shown} />
    </section>
    <section aria-labelledby="settings-appearance">
      <h3 id="settings-appearance">Appearance</h3>
      <ThemePicker />
    </section>
  </div>
</dialog>

<style>
  .settings-dialog {
    width: min(40rem, calc(100vw - 2rem));
    max-height: calc(100dvh - 2rem);
    padding: 0;
    color: var(--text);
    background: var(--surface-raised);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 0.25);
  }

  .settings-dialog::backdrop {
    background: rgb(0 0 0 / 0.45);
  }

  .content {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 1rem;
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  h2 {
    margin: 0;
    font-size: 1.125rem;
  }

  h3 {
    margin: 0 0 0.5rem;
    font-size: 1rem;
  }

  /* An icon button: square, the shared style otherwise. */
  .close {
    min-width: var(--control-h);
    padding: 0 0.5rem;
  }
</style>
