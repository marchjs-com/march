import { useState } from "react";

const LIMIT = 20;

export default function App() {
  const [message, setMessage] = useState("");
  const remaining = LIMIT - message.length;
  const over = remaining < 0;
  return (
    <div>
      <label htmlFor="message">Message</label>
      <textarea id="message" value={message} onChange={(e) => setMessage(e.target.value)} />
      <output data-testid="remaining" data-over={String(over)}>{remaining}</output>
      <button disabled={!message.trim() || over}>Send</button>
    </div>
  );
}
