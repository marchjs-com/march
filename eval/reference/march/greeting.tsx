export default function App() {
  let $name = "";
  const $who = $name.trim() || "stranger";
  return (
    <div>
      <label>Name <input bind:value={$name} /></label>
      <p data-testid="greeting">Hello, {$who}!</p>
    </div>
  );
}
