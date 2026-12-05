<script>
  // Svelte 4: plain `let` state, `$:` derived values and effects
  import { onMount } from "svelte";

  const STORAGE_KEY = "todos";
  let todos = [];
  let draft = "";
  let filter = "all";

  $: visible = filter === "active" ? todos.filter((t) => !t.done) : filter === "done" ? todos.filter((t) => t.done) : todos;
  $: remaining = todos.filter((t) => !t.done).length;
  $: if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));

  let loaded = false;
  onMount(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) todos = JSON.parse(saved);
    loaded = true;
  });

  function add() {
    const text = draft.trim();
    if (!text) return;
    todos.push({ id: Date.now(), text, done: false });
    todos = todos;
    draft = "";
  }
  function remove(id) {
    todos = todos.filter((t) => t.id !== id);
  }
</script>

<section class="todos">
  <form on:submit|preventDefault={add}>
    <input bind:value={draft} placeholder="What needs doing?" aria-label="New todo" />
    <button type="submit" disabled={!draft.trim()}>Add</button>
  </form>

  <div class="filters">
    {#each ["all", "active", "done"] as f}
      <button type="button" class:selected={filter === f} on:click={() => (filter = f)}>{f}</button>
    {/each}
  </div>

  <ul>
    {#each visible as todo (todo.id)}
      <li class:done={todo.done}>
        <label>
          <input type="checkbox" bind:checked={todo.done} />
          {todo.text}
        </label>
        <button type="button" aria-label="Delete {todo.text}" on:click={() => remove(todo.id)}>×</button>
      </li>
    {:else}
      <li class="empty">Nothing here.</li>
    {/each}
  </ul>

  <p>{remaining} {remaining === 1 ? "item" : "items"} left</p>
</section>

<style>
  .todos {
    max-width: 28rem;
  }
  li.done label {
    text-decoration: line-through;
  }
  .filters :global(button.selected) {
    font-weight: bold;
  }
</style>
