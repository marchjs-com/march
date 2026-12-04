const SECTIONS = ["Shipping", "Returns", "Warranty"];

export default function App() {
  let $open: string | null = null;
  const toggle = (name: string) => ($open = $open === name ? null : name);
  return (
    <div>
      <For each={SECTIONS}>
        {(name) => (
          <section>
            <h3>
              <button aria-expanded={$open === name() ? "true" : "false"} aria-controls={`panel-${name()}`} onClick={() => toggle(name())}>{name()}</button>
            </h3>
            <div id={`panel-${name()}`} hidden={$open !== name()}>{name()} details</div>
          </section>
        )}
      </For>
    </div>
  );
}
