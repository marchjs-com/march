const show = (n: number) => String(Math.round(n * 10) / 10);
const parse = (s: string) => (s.trim() === "" ? NaN : Number(s));

export default function App() {
  let $c = "";
  let $f = "";
  const fromC = (v: string) => { $c = v; const n = parse(v); if (!Number.isNaN(n)) $f = show(n * 9 / 5 + 32); };
  const fromF = (v: string) => { $f = v; const n = parse(v); if (!Number.isNaN(n)) $c = show((n - 32) * 5 / 9); };
  return (
    <div>
      <label>Celsius <input type="number" value={$c} onInput={(e: Event) => fromC((e.currentTarget as HTMLInputElement).value)} /></label>
      <label>Fahrenheit <input type="number" value={$f} onInput={(e: Event) => fromF((e.currentTarget as HTMLInputElement).value)} /></label>
    </div>
  );
}
