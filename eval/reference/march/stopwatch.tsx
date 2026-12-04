import { onCleanup } from "march";

export default function App() {
  let $elapsed = 0; // ms before the current run
  let $since = 0;   // start of the current run (0 = stopped)
  let $now = 0;
  const timer = setInterval(() => { if ($since.peek()) $now = performance.now(); }, 50);
  onCleanup(() => clearInterval(timer));
  const $ms = $elapsed + ($since ? $now - $since : 0);
  const start = () => { if (!$since) { $since = performance.now(); $now = $since; } };
  const stop = () => { if ($since) { $elapsed = $elapsed + performance.now() - $since; $since = 0; } };
  return (
    <div>
      <output data-testid="time">{(Math.max(0, $ms) / 1000).toFixed(1)}</output>
      <button onClick={start}>Start</button>
      <button onClick={stop}>Stop</button>
      <button onClick={() => { $since = 0; $elapsed = 0; }}>Reset</button>
    </div>
  );
}
