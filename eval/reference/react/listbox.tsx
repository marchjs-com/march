import { useId, useRef, useState, type KeyboardEvent } from "react";

const FRUITS = ["Apple", "Banana", "Cherry", "Date"];

export default function App() {
  const id = useId();
  const [active, setActiveState] = useState(-1);
  // the latest active option for key handlers that run before the next render (quick key presses)
  const activeRef = useRef(-1);
  const setActive = (i: number) => { activeRef.current = i; setActiveState(i); };
  const [selected, setSelected] = useState(-1);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") setActive(Math.min(activeRef.current + 1, FRUITS.length - 1));
    else if (e.key === "ArrowUp") setActive(Math.max(activeRef.current - 1, 0));
    else if ((e.key === "Enter" || e.key === " ") && activeRef.current >= 0) setSelected(activeRef.current);
    else return;
    e.preventDefault();
  }

  return (
    <div>
      <span id={`${id}-label`}>Fruit</span>
      <ul
        role="listbox"
        aria-labelledby={`${id}-label`}
        tabIndex={0}
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        onKeyDown={onKeyDown}
      >
        {FRUITS.map((fruit, i) => (
          <li
            key={fruit}
            id={`${id}-${i}`}
            role="option"
            aria-selected={selected === i}
            style={{ background: active === i ? "#dbeafe" : undefined, fontWeight: selected === i ? "bold" : undefined }}
            onClick={() => {
              setActive(i);
              setSelected(i);
            }}
          >
            {fruit}
          </li>
        ))}
      </ul>
      <p>Picked: <output data-testid="picked">{FRUITS[selected] ?? ""}</output></p>
    </div>
  );
}
