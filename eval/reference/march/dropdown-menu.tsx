import { onCleanup } from "march";

const ITEMS = ["Edit", "Duplicate", "Archive"];

export default function App() {
  let $open = false;
  let $last = "";
  let button: HTMLButtonElement | undefined;
  let menu: HTMLElement | undefined;
  const items = () => [...(menu?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
  const show = () => { $open = true; queueMicrotask(() => items()[0]?.focus()); };
  const close = () => { $open = false; button?.focus(); };
  const choose = (name: string) => { $last = name; close(); };
  const onKey = (e: KeyboardEvent) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      list[(at + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
    } else if (e.key === "Escape") { e.preventDefault(); close(); }
  };
  // a click outside the menu and its button closes it
  const outside = (e: Event) => { if ($open.peek() && !menu?.contains(e.target as Node) && !button?.contains(e.target as Node)) $open = false; };
  document.addEventListener("click", outside);
  onCleanup(() => document.removeEventListener("click", outside));
  const onItemKey = (e: KeyboardEvent, name: string) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(name); } };
  return (
    <div>
      <button ref={(el: HTMLButtonElement) => (button = el)} aria-haspopup="menu" aria-expanded={$open ? "true" : "false"} aria-controls="actions-menu"
        onClick={() => ($open ? close() : show())}>Actions</button>
      <If when={$open}>
        <ul id="actions-menu" role="menu" ref={(el: HTMLElement) => (menu = el)} onKeyDown={onKey}>
          <For each={ITEMS}>
            {(name) => <li role="menuitem" tabindex={-1} onClick={() => choose(name())} onKeyDown={(e: KeyboardEvent) => onItemKey(e, name())}>{name()}</li>}
          </For>
        </ul>
      </If>
      <p data-testid="last-action">{$last}</p>
    </div>
  );
}
