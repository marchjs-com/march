import { useState } from "react";

const COLORS = ["red", "green", "blue"];

export default function App() {
  // every state of the palette, and where we are in that history
  // one state object, updated from its previous value: quick clicks never see a stale history
  const [{ history, at }, setState] = useState<{ history: string[][]; at: number }>({ history: [[]], at: 0 });

  const add = (color: string) => setState((s) => ({ history: [...s.history.slice(0, s.at + 1), [...s.history[s.at], color]], at: s.at + 1 }));
  const move = (by: number) => setState((s) => ({ ...s, at: Math.min(s.history.length - 1, Math.max(0, s.at + by)) }));

  return (
    <div>
      {COLORS.map((c) => <button key={c} onClick={() => add(c)}>Add {c}</button>)}
      <button disabled={at === 0} onClick={() => move(-1)}>Undo</button>
      <button disabled={at === history.length - 1} onClick={() => move(1)}>Redo</button>
      <ul data-testid="colors">
        {history[at].map((c, i) => <li key={i}>{c}</li>)}
      </ul>
    </div>
  );
}
