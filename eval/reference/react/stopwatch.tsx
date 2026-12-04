import { useEffect, useState } from "react";

export default function App() {
  const [base, setBase] = useState(0); // milliseconds collected before the current run
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 50);
    return () => clearInterval(id);
  }, [startedAt]);

  const elapsed = base + (startedAt === null ? 0 : now - startedAt);

  function start() {
    const t = Date.now();
    setNow(t);
    setStartedAt(t);
  }

  function stop() {
    if (startedAt === null) return;
    setBase(base + Date.now() - startedAt);
    setStartedAt(null);
  }

  function reset() {
    setBase(0);
    setStartedAt(null);
  }

  return (
    <div>
      <output data-testid="time">{(elapsed / 1000).toFixed(1)}</output>
      <button onClick={start} disabled={startedAt !== null}>Start</button>
      <button onClick={stop}>Stop</button>
      <button onClick={reset}>Reset</button>
    </div>
  );
}
