const FRUITS = ["Apple", "Apricot", "Banana", "Blackberry", "Blueberry", "Cherry", "Grape", "Lemon", "Mango", "Orange", "Peach", "Pear"];

export default function App() {
  let $query = "";
  const $shown = FRUITS.filter((f) => f.toLowerCase().includes($query.trim().toLowerCase()));
  return (
    <div>
      <label>Search <input type="search" bind:value={$query} /></label>
      <ul data-testid="results">
        <For each={$shown}>{(f) => <li>{f()}</li>}</For>
      </ul>
      <If when={$shown.length === 0}><p>No matches</p></If>
    </div>
  );
}
