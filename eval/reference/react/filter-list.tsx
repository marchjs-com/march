import { useState } from "react";

const FRUITS = ["Apple", "Apricot", "Banana", "Blackberry", "Blueberry", "Cherry", "Grape", "Lemon", "Mango", "Orange", "Peach", "Pear"];

export default function App() {
  const [query, setQuery] = useState("");
  const shown = FRUITS.filter((f) => f.toLowerCase().includes(query.toLowerCase()));
  return (
    <div>
      <label htmlFor="search">Search</label>
      <input id="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul data-testid="results">
        {shown.map((f) => <li key={f}>{f}</li>)}
      </ul>
      {shown.length === 0 && <p>No matches</p>}
    </div>
  );
}
