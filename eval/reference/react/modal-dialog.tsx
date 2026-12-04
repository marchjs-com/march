import { useRef, useState } from "react";

export default function App() {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState("");

  function open() {
    dialog.current?.showModal();
    cancel.current?.focus();
  }

  function close(result: string) {
    dialog.current?.close();
    setStatus(result);
    opener.current?.focus();
  }

  return (
    <div>
      <button ref={opener} onClick={open}>Delete file</button>
      <output data-testid="status">{status}</output>
      <dialog
        ref={dialog}
        aria-modal="true"
        aria-labelledby="dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          close("Kept");
        }}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.preventDefault();
          close("Kept");
        }}
      >
        <h2 id="dialog-title">Delete file?</h2>
        <button ref={cancel} onClick={() => close("Kept")}>Cancel</button>
        <button onClick={() => close("Deleted")}>Delete</button>
      </dialog>
    </div>
  );
}
