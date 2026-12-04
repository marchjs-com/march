<script lang="ts">
  const LIMIT = 20;
  let message = $state("");
  const remaining = $derived(LIMIT - message.length);
  const over = $derived(remaining < 0);
  const canSend = $derived(message.trim() !== "" && !over);
</script>

<div>
  <label for="message">Message</label>
  <textarea id="message" bind:value={message}></textarea>
  <p><span data-testid="remaining" data-over={over}>{remaining}</span></p>
  <button type="button" disabled={!canSend}>Send</button>
</div>
