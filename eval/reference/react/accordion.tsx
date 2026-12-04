import { useId, useState } from "react";

const SECTIONS = ["Shipping", "Returns", "Warranty"];

export default function App() {
  const [open, setOpen] = useState<string | null>(null);
  const id = useId();

  return (
    <div>
      {SECTIONS.map((name) => (
        <section key={name}>
          <h3>
            <button
              aria-expanded={open === name}
              aria-controls={`${id}-${name}`}
              onClick={() => setOpen(open === name ? null : name)}
            >
              {name}
            </button>
          </h3>
          <div id={`${id}-${name}`} hidden={open !== name}>{name} details</div>
        </section>
      ))}
    </div>
  );
}
