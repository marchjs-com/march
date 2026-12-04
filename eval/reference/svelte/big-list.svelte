<script lang="ts">
  const original = Array.from({ length: 1000 }, (_, i) => i + 1);
  let rows = $state.raw(original);
  const reverse = () => (rows = [...rows].reverse());
  const removeEven = () => (rows = rows.filter((n) => n % 2));
  const restore = () => (rows = original);
</script>

<div>
  <button type="button" onclick={reverse}>Reverse</button>
  <button type="button" onclick={removeEven}>Remove even</button>
  <button type="button" onclick={restore}>Restore</button>
  <p>Total: <span data-testid="total">{rows.length}</span></p>
  <ul data-testid="rows">
    {#each rows as n (n)}
      <li>Row {n}</li>
    {/each}
  </ul>
</div>
