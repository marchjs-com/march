const TABS = ["Profile", "Settings", "Billing"];

export default function App() {
  let $selected = 0;
  const tabs: HTMLElement[] = [];
  const select = (i: number) => { $selected = (i + TABS.length) % TABS.length; tabs[$selected.peek()]?.focus(); };
  const onKey = (e: KeyboardEvent) => {
    const go = { ArrowRight: $selected + 1, ArrowLeft: $selected - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (go === undefined) return;
    e.preventDefault();
    select(go);
  };
  return (
    <div>
      <div role="tablist" aria-label="Account" onKeyDown={onKey}>
        <For each={TABS}>
          {(name, i) => (
            <button role="tab" id={`tab-${i()}`} aria-controls="panel" aria-selected={$selected === i() ? "true" : "false"}
              tabindex={$selected === i() ? 0 : -1} ref={(el: HTMLElement) => (tabs[i()] = el)} onClick={() => select(i())}>{name()}</button>
          )}
        </For>
      </div>
      <div role="tabpanel" id="panel" aria-labelledby={`tab-${$selected}`} tabindex={0}>{TABS[$selected]} panel</div>
    </div>
  );
}
