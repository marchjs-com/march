<script lang="ts">
  let open = $state(false);
</script>

<div>
  <button type="button" aria-expanded={open} onclick={() => (open = !open)}>{open ? "Hide details" : "Show details"}</button>
  {#if open}
    <p data-testid="details">March is the month spring begins.</p>
  {/if}
</div>
