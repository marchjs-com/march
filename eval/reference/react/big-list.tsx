import { useState } from "react";

const ALL = Array.from({ length: 1000 }, (_, i) => i + 1);

export default function App() {
  const [rows, setRows] = useState(ALL);
  return (
    <div>
      <button onClick={() => setRows((r) => [...r].reverse())}>Reverse</button>
      <button onClick={() => setRows((r) => r.filter((n) => n % 2 !== 0))}>Remove even</button>
      <button onClick={() => setRows(ALL)}>Restore</button>
      <p>Total: <output data-testid="total">{rows.length}</output></p>
      <ul data-testid="rows">
        {rows.map((n) => <li key={n}>Row {n}</li>)}
      </ul>
    </div>
  );
}
