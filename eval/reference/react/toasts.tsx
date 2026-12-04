import { useEffect, useRef, useState } from "react";

function Toast({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 1500);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- onClose only filters by a fixed id

  return (
    <div role="status">
      <span>Saved</span> <button onClick={onClose}>Dismiss</button>
    </div>
  );
}

export default function App() {
  const [toasts, setToasts] = useState<number[]>([]);
  const nextId = useRef(1);

  return (
    <div>
      <button onClick={() => setToasts((t) => [...t, nextId.current++])}>Save</button>
      <div data-testid="toasts">
        {toasts.map((id) => <Toast key={id} onClose={() => setToasts((t) => t.filter((x) => x !== id))} />)}
      </div>
    </div>
  );
}
