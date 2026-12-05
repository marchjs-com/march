<script lang="ts">
  // Svelte 4: a parent of Modal (bind:open, on:confirm with event.detail, slot="footer")
  import Modal from "./Modal.svelte";

  export let item: string;
  let open = false;
  let reason = "";
  let log: string[] = [];

  function onConfirm(event: CustomEvent<string>) {
    log = [...log, `${item}: ${event.detail} (${reason || "no reason"})`];
    open = false;
  }
</script>

<button type="button" on:click={() => (open = true)}>Delete {item}</button>

<Modal bind:open title="Delete {item}?" closeLabel="Cancel" on:confirm={onConfirm} on:close={() => (reason = "")}>
  <p>This cannot be undone.</p>
  <label>Reason <input bind:value={reason} /></label>
  <svelte:fragment slot="footer">
    <button type="button" on:click={() => (open = false)}>Keep</button>
  </svelte:fragment>
</Modal>

<ul>
  {#each log as line, i}
    <li>{i + 1}. {line}</li>
  {/each}
</ul>
