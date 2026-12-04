export default function App() {
  let $open = false;
  return (
    <div>
      <button aria-expanded={$open ? "true" : "false"} onClick={() => ($open = !$open)}>
        {$open ? "Hide details" : "Show details"}
      </button>
      <If when={$open}>
        <p data-testid="details">March is the month spring begins.</p>
      </If>
    </div>
  );
}
