import { useEffect, useState } from "react";

const CODE = "MARCH-2026";

export default function App() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(CODE);
      setCopied(true);
    } catch {
      // the clipboard is not available: keep the button as it is
    }
  }

  return (
    <div>
      <code data-testid="code">{CODE}</code>
      <button onClick={copy}>{copied ? "Copied!" : "Copy"}</button>
    </div>
  );
}
