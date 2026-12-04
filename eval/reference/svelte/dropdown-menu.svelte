<script lang="ts">
  import { tick } from "svelte";
  const actions = ["Edit", "Duplicate", "Archive"];
  let open = $state(false);
  let last = $state("");
  let root: HTMLElement;
  let trigger: HTMLButtonElement;
  let items = $state<(HTMLButtonElement | null)[]>([]);

  function closeOutside(e: PointerEvent) {
    if (open && !root.contains(e.target as Node)) open = false;
  }
  async function toggle() {
    open = !open;
    if (open) {
      await tick();
      items[0]?.focus();
    }
  }
  function close() {
    open = false;
    trigger.focus();
  }
  function move(step: number) {
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(i + step + actions.length) % actions.length]?.focus();
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") move(1);
    else if (e.key === "ArrowUp") move(-1);
    else if (e.key === "Escape") close();
    else return;
    e.preventDefault();
  }
  function choose(action: string) {
    last = action;
    close();
  }
</script>

<svelte:document onpointerdown={closeOutside} />

<div>
  <div bind:this={root} role="presentation" {onkeydown}>
    <button bind:this={trigger} type="button" aria-haspopup="menu" aria-expanded={open} onclick={toggle}>Actions</button>
    {#if open}
      <div role="menu" aria-label="Actions">
        {#each actions as action, i (action)}
          <button bind:this={items[i]} type="button" role="menuitem" tabindex="-1" onclick={() => choose(action)}>
            {action}
          </button>
        {/each}
      </div>
    {/if}
  </div>
  <p>Last action: <output data-testid="last-action">{last}</output></p>
</div>
