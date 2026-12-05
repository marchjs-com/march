import { If } from "march";

interface Props { value: string; onChange: (value: string) => void }

export function SearchBox(props: Props) {
  const input: { current: HTMLInputElement | null } = { current: null };
  return (
    <div class="search">
      <input ref={(el: HTMLInputElement) => (input.current = el)} type="search" aria-label="Search notes" placeholder="Search…" value={props.value} onInput={(e: Event) => props.onChange((e.currentTarget as HTMLInputElement).value)} />
      <If when={props.value}><button aria-label="Clear" onClick={() => { props.onChange(""); input.current?.focus(); }}>
          ×
        </button></If>
    </div>
  );
}
