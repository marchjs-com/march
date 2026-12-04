<script lang="ts">
  const fruits = ["Apple", "Apricot", "Banana", "Blackberry", "Blueberry", "Cherry", "Grape", "Lemon", "Mango", "Orange", "Peach", "Pear"];
  let query = $state("");
  const matches = $derived.by(() => {
    const q = query.toLowerCase();
    return fruits.filter((f) => f.toLowerCase().includes(q));
  });
</script>

<div>
  <label>Search <input bind:value={query} type="search" /></label>
  <ul data-testid="results">
    {#each matches as fruit (fruit)}
      <li>{fruit}</li>
    {/each}
  </ul>
  {#if !matches.length}
    <p>No matches</p>
  {/if}
</div>
