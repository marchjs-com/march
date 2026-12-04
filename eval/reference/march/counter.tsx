export default function App() {
  let $count = 0;
  return (
    <div>
      <output data-testid="count">{$count}</output>
      <button onClick={() => ($count = $count + 1)}>Increment</button>
      <button onClick={() => ($count = Math.max(0, $count - 1))} disabled={$count === 0}>Decrement</button>
      <button onClick={() => ($count = 0)}>Reset</button>
    </div>
  );
}
