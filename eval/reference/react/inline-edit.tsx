import { useState } from "react";

export default function App() {
  const [people, setPeople] = useState(["Ada", "Grace", "Linus"]);
  const [editing, setEditing] = useState<number | null>(null);

  function save(index: number, value: string) {
    const name = value.trim();
    if (name) setPeople(people.map((p, i) => (i === index ? name : p)));
    setEditing(null);
  }

  return (
    <ul data-testid="people">
      {people.map((name, i) => (
        <li key={i}>
          {editing === i ? (
            <input
              aria-label="Edit name"
              defaultValue={name}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") save(i, e.currentTarget.value);
                else if (e.key === "Escape") setEditing(null);
              }}
            />
          ) : (
            <>
              {name} <button aria-label={`Edit ${name}`} onClick={() => setEditing(i)}>Edit</button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
