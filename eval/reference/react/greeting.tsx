import { useState } from "react";

export default function App() {
  const [name, setName] = useState("");
  return (
    <div>
      <label htmlFor="name">Name</label>
      <input id="name" value={name} onChange={(e) => setName(e.target.value)} />
      <p data-testid="greeting">Hello, {name.trim() || "stranger"}!</p>
    </div>
  );
}
