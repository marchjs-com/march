export default function App() {
  let $past: string[][] = [];
  let $colors: string[] = [];
  let $future: string[][] = [];
  const add = (c: string) => { $past = [...$past, $colors]; $colors = [...$colors, c]; $future = []; };
  const undo = () => { $future = [$colors, ...$future]; $colors = $past[$past.length - 1]; $past = $past.slice(0, -1); };
  const redo = () => { $past = [...$past, $colors]; $colors = $future[0]; $future = $future.slice(1); };
  return (
    <div>
      <button onClick={() => add("red")}>Add red</button>
      <button onClick={() => add("green")}>Add green</button>
      <button onClick={() => add("blue")}>Add blue</button>
      <button onClick={undo} disabled={$past.length === 0}>Undo</button>
      <button onClick={redo} disabled={$future.length === 0}>Redo</button>
      <ul data-testid="colors">
        <For each={$colors}>{(c) => <li>{c()}</li>}</For>
      </ul>
    </div>
  );
}
