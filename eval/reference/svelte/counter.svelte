<script lang="ts">
  let count = $state(0);
</script>

<div>
  <output data-testid="count">{count}</output>
  <button onclick={() => count++}>Increment</button>
  <button onclick={() => (count = Math.max(0, count - 1))} disabled={count === 0}>Decrement</button>
  <button onclick={() => (count = 0)}>Reset</button>
</div>
