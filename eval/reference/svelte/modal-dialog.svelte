<script lang="ts">
  let dialog: HTMLDialogElement;
  let opener: HTMLButtonElement;
  let cancel: HTMLButtonElement;
  let status = $state("");

  function open() {
    dialog.showModal();
    cancel.focus();
  }
  function close(result: string) {
    dialog.close();
    status = result;
    opener.focus();
  }
</script>

<div>
  <button bind:this={opener} type="button" onclick={open}>Delete file</button>
  <output data-testid="status">{status}</output>
  <dialog
    bind:this={dialog}
    aria-modal="true"
    aria-labelledby="dialog-title"
    oncancel={(e) => {
      e.preventDefault();
      close("Kept");
    }}
    onkeydown={(e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close("Kept");
    }}
  >
    <h2 id="dialog-title">Delete file?</h2>
    <button bind:this={cancel} type="button" onclick={() => close("Kept")}>Cancel</button>
    <button type="button" onclick={() => close("Deleted")}>Delete</button>
  </dialog>
</div>
