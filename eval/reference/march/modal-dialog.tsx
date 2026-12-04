export default function App() {
  let $status = "";
  let dialog: HTMLDialogElement | undefined;
  let opener: HTMLButtonElement | undefined;
  let cancel: HTMLButtonElement | undefined;
  const open = () => { dialog?.showModal(); cancel?.focus(); };
  const close = (result: string) => { dialog?.close(); $status = result; opener?.focus(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); close("Kept"); } };
  return (
    <div>
      <button ref={(el: HTMLButtonElement) => (opener = el)} onClick={open}>Delete file</button>
      <dialog ref={(el: HTMLDialogElement) => (dialog = el)} aria-modal="true" aria-labelledby="delete-title" onKeyDown={onKey}
        onCancel={(e: Event) => { e.preventDefault(); close("Kept"); }}>
        <h2 id="delete-title">Delete file?</h2>
        <button ref={(el: HTMLButtonElement) => (cancel = el)} onClick={() => close("Kept")}>Cancel</button>
        <button onClick={() => close("Deleted")}>Delete</button>
      </dialog>
      <p data-testid="status">{$status}</p>
    </div>
  );
}
