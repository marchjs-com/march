<script lang="ts">
  import { onDestroy } from "svelte";
  const KEY = "draft";
  let draft = $state(localStorage.getItem(KEY) ?? "");
  let pending = $state(false);
  let timer = 0;

  function schedule() {
    pending = true;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      localStorage.setItem(KEY, draft);
      pending = false;
    }, 500);
  }
  function clear() {
    clearTimeout(timer);
    draft = "";
    localStorage.removeItem(KEY);
    pending = false;
  }
  onDestroy(() => clearTimeout(timer));
</script>

<div>
  <label for="draft">Draft</label>
  <textarea id="draft" bind:value={draft} oninput={schedule}></textarea>
  <button type="button" onclick={clear}>Clear</button>
  <p data-testid="save-state">{pending ? "Unsaved changes" : "Saved"}</p>
</div>
