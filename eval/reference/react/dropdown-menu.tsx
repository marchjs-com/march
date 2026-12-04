import { useEffect, useRef, useState, type KeyboardEvent } from "react";

const ACTIONS = ["Edit", "Duplicate", "Archive"];

export default function App() {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    items.current[0]?.focus();
    const closeOutside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function move(step: number) {
    const i = items.current.indexOf(document.activeElement as HTMLButtonElement);
    items.current[(i + step + ACTIONS.length) % ACTIONS.length]?.focus();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") move(1);
    else if (e.key === "ArrowUp") move(-1);
    else if (e.key === "Escape") close();
    else return;
    e.preventDefault();
  }

  return (
    <div>
      <div ref={root} onKeyDown={onKeyDown}>
        <button ref={trigger} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          Actions
        </button>
        {open && (
          <div role="menu" aria-label="Actions">
            {ACTIONS.map((action, i) => (
              <button
                key={action}
                ref={(el) => {
                  items.current[i] = el;
                }}
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  setLast(action);
                  close();
                }}
              >
                {action}
              </button>
            ))}
          </div>
        )}
      </div>
      <p>Last action: <output data-testid="last-action">{last}</output></p>
    </div>
  );
}
