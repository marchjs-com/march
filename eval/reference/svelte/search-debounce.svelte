<script lang="ts">
  let query = $state("");
  let results = $state<string[]>([]);
  let latest = 0; // id of the newest query; older responses are dropped

  $effect(() => {
    const q = query.trim();
    const id = ++latest;
    if (!q) {
      results = [];
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data: string[] = await res.json();
      if (id === latest) results = data;
    }, 300);
    return () => clearTimeout(timer);
  });
</script>

<div>
  <label>Search <input bind:value={query} type="search" /></label>
  <ul data-testid="results">
    {#each results as r (r)}
      <li>{r}</li>
    {/each}
  </ul>
</div>
