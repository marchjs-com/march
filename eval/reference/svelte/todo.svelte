<script lang="ts">
  interface Todo { id: number; text: string; done: boolean }
  let todos = $state<Todo[]>([]);
  let draft = $state("");
  let nextId = 1;
  const left = $derived(todos.filter((t) => !t.done).length);

  function add(e: SubmitEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    todos.push({ id: nextId++, text, done: false });
    draft = "";
  }
  function remove(todo: Todo) {
    todos = todos.filter((t) => t.id !== todo.id);
  }
</script>

<div>
  <form onsubmit={add}>
    <label>New todo <input bind:value={draft} type="text" /></label>
    <button type="submit">Add</button>
  </form>
  <ul data-testid="todos">
    {#each todos as todo (todo.id)}
      <li>
        <label><input bind:checked={todo.done} type="checkbox" /> {todo.text}</label>
        <button type="button" aria-label={`Delete ${todo.text}`} onclick={() => remove(todo)}>×</button>
      </li>
    {/each}
  </ul>
  <p data-testid="left">{left} left</p>
</div>
