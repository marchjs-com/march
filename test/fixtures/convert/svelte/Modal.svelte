<script lang="ts">
  // Svelte 4: props with export let, events with createEventDispatcher, named slots
  import { createEventDispatcher, tick } from "svelte";

  export let open = false;
  export let title: string;
  export let closeLabel = "Close";

  const dispatch = createEventDispatcher<{ close: void; confirm: string }>();
  let panel: HTMLDivElement;

  function close() {
    open = false;
    dispatch("close");
  }
  function onKey(e: KeyboardEvent) {
    if (open && e.key === "Escape") close();
  }
  $: if (open) tick().then(() => panel?.focus());
</script>

<svelte:window on:keydown={onKey} />

{#if open}
  <div class="backdrop" on:click|self={close}>
    <div bind:this={panel} class="panel" role="dialog" aria-modal="true" aria-label={title} tabindex="-1">
      <header>
        <h2>{title}</h2>
        <button type="button" aria-label={closeLabel} on:click={close}>×</button>
      </header>
      <div class="body">
        <slot>Nothing to show.</slot>
      </div>
      <footer>
        <slot name="footer">
          <button type="button" on:click={() => dispatch("confirm", "ok")}>OK</button>
        </slot>
      </footer>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgb(0 0 0 / 0.4);
    display: grid;
    place-items: center;
  }
  .panel {
    background: white;
    padding: 1rem;
  }
  @media (max-width: 30rem) {
    .panel {
      width: 100%;
    }
  }
</style>
