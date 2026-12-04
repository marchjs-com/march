import { useRef } from "react";

interface Props { value: string; onChange: (value: string) => void }

export function SearchBox({ value, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="search">
      <input
        ref={input}
        type="search"
        aria-label="Search notes"
        placeholder="Search…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button aria-label="Clear" onClick={() => { onChange(""); input.current?.focus(); }}>
          ×
        </button>
      )}
    </div>
  );
}
