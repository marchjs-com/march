import { useEffect, useRef, useState } from "react";

export default function App() {
  const [text, setText] = useState(() => localStorage.getItem("draft") ?? "");
  const [pending, setPending] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function edit(value: string) {
    setText(value);
    setPending(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      localStorage.setItem("draft", value);
      setPending(false);
    }, 500);
  }

  function clear() {
    clearTimeout(timer.current);
    setText("");
    setPending(false);
    localStorage.removeItem("draft");
  }

  return (
    <div>
      <label htmlFor="draft">Draft</label>
      <textarea id="draft" value={text} onChange={(e) => edit(e.target.value)} />
      <output data-testid="save-state">{pending ? "Unsaved changes" : "Saved"}</output>
      <button onClick={clear}>Clear</button>
    </div>
  );
}
