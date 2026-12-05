// Constructs that need typing care when converted: destructured state, a generic cast with a comma, narrowing lost
// on `$` reads, ref callbacks, currentTarget, useRef(undefined) and an effect that returns its cleanup directly.
import { useEffect, useRef, useState } from "react";

type Sort = { key: "name" | "age"; dir: "asc" | "desc" };

export default function Narrowing() {
  const [{ history, at }, setState] = useState<{ history: string[][]; at: number }>({ history: [[]], at: 0 });
  const [{ first, ...others }] = useState({ first: 1, second: 2 });
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<Sort | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const items = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const label = sort ? `${sort.key} ${sort.dir}` : "unsorted";

  function stop() {
    if (startedAt === null) return;
    setCounts((c) => ({ ...c, stopped: Date.now() - startedAt }));
    setStartedAt(null);
  }

  return (
    <div>
      <p>{history[at].join(", ")} {first} {Object.keys(others).length} {label}</p>
      <button onClick={() => setState((s) => ({ ...s, at: Math.max(0, s.at - 1) }))}>Undo</button>
      <button onClick={() => setSort({ key: "name", dir: sort?.dir === "asc" ? "desc" : "asc" })}>Sort</button>
      <button onClick={() => setStartedAt(Date.now())}>Start</button>
      <button onClick={stop}>Stop {counts.stopped ?? 0}</button>
      {["a", "b"].map((x, i) => (
        <button key={x} ref={(el) => { items.current[i] = el; }}>{x}</button>
      ))}
      <input aria-label="Name" onKeyDown={(e) => { if (e.key === "Enter") setSort(e.currentTarget.value ? { key: "name", dir: "asc" } : null); }} />
    </div>
  );
}
