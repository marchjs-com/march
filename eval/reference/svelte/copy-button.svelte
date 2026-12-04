<script lang="ts">
  import { onDestroy } from "svelte";
  const CODE = "MARCH-2026";
  let copied = $state(false);
  let timer = 0;

  async function copy() {
    try {
      await navigator.clipboard.writeText(CODE);
      copied = true;
      clearTimeout(timer);
      timer = window.setTimeout(() => (copied = false), 1000);
    } catch {
      // the clipboard is not available: keep the button as it is
    }
  }
  onDestroy(() => clearTimeout(timer));
</script>

<div>
  <code data-testid="code">{CODE}</code>
  <button type="button" onclick={copy}>{copied ? "Copied!" : "Copy"}</button>
</div>
