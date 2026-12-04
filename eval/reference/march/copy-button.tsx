import { onCleanup } from "march";

const CODE = "MARCH-2026";

export default function App() {
  let $copied = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  const copy = async () => {
    await navigator.clipboard.writeText(CODE);
    $copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => ($copied = false), 1000);
  };
  return (
    <div>
      <code data-testid="code">{CODE}</code>
      <button onClick={copy}>{$copied ? "Copied!" : "Copy"}</button>
    </div>
  );
}
