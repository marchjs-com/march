<script lang="ts">
  import { onDestroy } from "svelte";
  let toasts = $state<number[]>([]);
  const timers = new Set<number>();
  let nextId = 1;

  const dismiss = (id: number) => (toasts = toasts.filter((x) => x !== id));
  function save() {
    const id = nextId++;
    toasts = [...toasts, id];
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      dismiss(id);
    }, 1500);
    timers.add(timer);
  }
  onDestroy(() => timers.forEach(clearTimeout));
</script>

<div>
  <button type="button" onclick={save}>Save</button>
  <div data-testid="toasts">
    {#each toasts as id (id)}
      <div role="status">
        <span>Saved</span> <button type="button" onclick={() => dismiss(id)}>Dismiss</button>
      </div>
    {/each}
  </div>
</div>
