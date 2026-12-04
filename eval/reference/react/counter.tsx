import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <output data-testid="count">{count}</output>
      <button onClick={() => setCount((c) => c + 1)}>Increment</button>
      <button onClick={() => setCount((c) => Math.max(0, c - 1))} disabled={count === 0}>Decrement</button>
      <button onClick={() => setCount(0)}>Reset</button>
    </div>
  );
}
