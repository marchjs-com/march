import { onCleanup } from "march";

export default function App() {
  let $results: string[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: AbortController | null = null;
  onCleanup(() => { clearTimeout(timer); current?.abort(); });
  const search = async (q: string) => {
    current?.abort();
    if (!q) { $results = []; return; }
    const ctrl = (current = new AbortController());
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
      if (res.ok && current === ctrl) $results = await res.json();
    } catch { /* aborted: a newer query runs */ }
  };
  const onInput = (e: Event) => {
    const q = (e.currentTarget as HTMLInputElement).value.trim();
    clearTimeout(timer);
    if (!q) { current?.abort(); $results = []; return; }
    timer = setTimeout(() => search(q), 300);
  };
  return (
    <div>
      <label>Search <input type="search" onInput={onInput} /></label>
      <ul data-testid="results">
        <For each={$results}>{(r) => <li>{r()}</li>}</For>
      </ul>
    </div>
  );
}
