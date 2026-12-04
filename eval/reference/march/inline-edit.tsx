export default function App() {
  let $people = [{ id: 1, name: "Ada" }, { id: 2, name: "Grace" }, { id: 3, name: "Linus" }];
  let $editing: number | null = null;
  const save = (id: number, value: string) => {
    const name = value.trim();
    if (name) $people = $people.map((p) => (p.id === id ? { ...p, name } : p));
    $editing = null;
  };
  const onKey = (id: number) => (e: KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); save(id, (e.currentTarget as HTMLInputElement).value); }
    if (e.key === "Escape") $editing = null;
  };
  return (
    <ul data-testid="people">
      <For each={$people} key="id">
        {(p) => (
          <li>
            <If when={$editing === p().id}>
              <input aria-label="Edit name" value={p().name} onKeyDown={onKey(p().id)} ref={(el: HTMLInputElement) => queueMicrotask(() => el.focus())} />
              <Else>
                {p().name} <button aria-label={`Edit ${p().name}`} onClick={() => ($editing = p().id)}>Edit</button>
              </Else>
            </If>
          </li>
        )}
      </For>
    </ul>
  );
}
