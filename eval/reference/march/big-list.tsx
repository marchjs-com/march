const ALL = Array.from({ length: 1000 }, (_, i) => i + 1);

export default function App() {
  let $rows = ALL;
  return (
    <div>
      <button onClick={() => ($rows = [...$rows].reverse())}>Reverse</button>
      <button onClick={() => ($rows = $rows.filter((n) => n % 2 === 1))}>Remove even</button>
      <button onClick={() => ($rows = ALL)}>Restore</button>
      <p data-testid="total">{$rows.length}</p>
      <ul data-testid="rows">
        <For each={$rows}>{(n) => <li>Row {n()}</li>}</For>
      </ul>
    </div>
  );
}
