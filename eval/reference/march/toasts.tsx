import { onCleanup } from "march";

type Toast = { id: number; text: string };

export default function App() {
  let $toasts: Toast[] = [];
  let nextId = 1;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  onCleanup(() => timers.forEach(clearTimeout));
  const dismiss = (id: number) => ($toasts = $toasts.filter((x) => x.id !== id));
  const save = () => {
    const id = nextId++;
    $toasts = [...$toasts, { id, text: "Saved" }];
    const timer = setTimeout(() => { timers.delete(timer); dismiss(id); }, 1500);
    timers.add(timer);
  };
  return (
    <div>
      <button onClick={save}>Save</button>
      <div data-testid="toasts">
        <For each={$toasts} key="id">
          {(toast) => (
            <div role="status">
              {toast().text} <button onClick={() => dismiss(toast().id)}>Dismiss</button>
            </div>
          )}
        </For>
      </div>
    </div>
  );
}
