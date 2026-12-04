const FRUITS = ["Apple", "Banana", "Cherry", "Date"];

export default function App() {
  let $active = -1;
  let $picked = "";
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); $active = Math.min(FRUITS.length - 1, $active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); $active = Math.max(0, $active - 1); }
    else if ((e.key === "Enter" || e.key === " ") && $active >= 0) { e.preventDefault(); $picked = FRUITS[$active] ?? ""; }
  };
  return (
    <div>
      <span id="fruit-label">Fruit</span>
      <ul role="listbox" aria-labelledby="fruit-label" tabindex={0} aria-activedescendant={$active >= 0 ? `fruit-${$active}` : undefined} onKeyDown={onKey}>
        <For each={FRUITS}>
          {(name, i) => (
            <li role="option" id={`fruit-${i()}`} aria-selected={$picked === name() ? "true" : "false"} class={{ active: $active === i() }}
              onClick={() => { $active = i(); $picked = name(); }}>{name()}</li>
          )}
        </For>
      </ul>
      <p data-testid="picked">{$picked}</p>
    </div>
  );
}
