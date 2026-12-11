<!--
  @component
  The chord palette beside the suggestions for the chosen chord (SPEC §5.12, ADR-71): side by
  side where the window is wide, stacked where it is narrow. The columns wrap by their own
  minimum width, so the layout needs no breakpoint.
-->
<script lang="ts">
  import Palette from './Palette.svelte';
  import Suggestions from './Suggestions.svelte';
</script>

<div class="tools">
  <Palette />
  <Suggestions />
</div>

<style>
  .tools {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
    gap: 1.25rem;
    align-items: start;
  }

  .tools:empty {
    display: none;
  }
</style>
