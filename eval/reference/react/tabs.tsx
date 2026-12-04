import { useId, useRef, useState, type KeyboardEvent } from "react";

const TABS = ["Profile", "Settings", "Billing"];

export default function App() {
  const [selected, setSelected] = useState(0);
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number) {
    setSelected(index);
    refs.current[index]?.focus();
  }

  function onKeyDown(e: KeyboardEvent, index: number) {
    const target = ({
      ArrowRight: (index + 1) % TABS.length,
      ArrowLeft: (index - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    } as Record<string, number | undefined>)[e.key];
    if (target === undefined) return;
    e.preventDefault();
    select(target);
  }

  return (
    <div>
      <div role="tablist" aria-label="Sections">
        {TABS.map((tab, i) => (
          <button
            key={tab}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={selected === i}
            aria-controls={`${id}-panel`}
            tabIndex={selected === i ? 0 : -1}
            onClick={() => select(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {tab}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${selected}`}>
        {TABS[selected]} panel
      </div>
    </div>
  );
}
