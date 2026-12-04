type Todo = { id: number; text: string; done: boolean };

export default function App() {
  let $todos: Todo[] = [];
  let $text = "";
  let nextId = 1;
  const $left = $todos.filter((t) => !t.done).length;
  const add = (e: Event) => {
    e.preventDefault();
    const text = $text.trim();
    if (!text) return;
    $todos = [...$todos, { id: nextId++, text, done: false }];
    $text = "";
  };
  const toggle = (id: number) => ($todos = $todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = (id: number) => ($todos = $todos.filter((t) => t.id !== id));
  return (
    <div>
      <form onSubmit={add}>
        <label>New todo <input bind:value={$text} /></label>
        <button type="submit">Add</button>
      </form>
      <ul data-testid="todos">
        <For each={$todos} key="id">
          {(t) => (
            <li>
              <label><input type="checkbox" checked={t().done} onChange={() => toggle(t().id)} /> {t().text}</label>
              <button aria-label={`Delete ${t().text}`} onClick={() => remove(t().id)}>×</button>
            </li>
          )}
        </For>
      </ul>
      <p data-testid="left">{$left} left</p>
    </div>
  );
}
