const LIMIT = 20;

export default function App() {
  let $message = "";
  const $left = LIMIT - $message.length;
  return (
    <form onSubmit={(e: Event) => e.preventDefault()}>
      <label>Message <textarea bind:value={$message} /></label>
      <span data-testid="remaining" data-over={$left < 0 ? "true" : "false"}>{$left}</span>
      <button disabled={!$message.trim() || $left < 0}>Send</button>
    </form>
  );
}
