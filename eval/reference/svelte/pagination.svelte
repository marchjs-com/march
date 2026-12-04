<script lang="ts">
  let page = $state(1);
  let pages = $state(0);
  let items = $state<string[]>([]);

  $effect(() => {
    const p = page;
    fetch(`/api/items?page=${p}`)
      .then((res) => res.json())
      .then((data: { items: string[]; pages: number }) => {
        if (p !== page) return; // a newer page was requested meanwhile
        items = data.items;
        pages = data.pages;
      });
  });
</script>

<div>
  <ul>
    {#each items as item (item)}
      <li>{item}</li>
    {/each}
  </ul>
  {#if pages}<p data-testid="page">Page {page} of {pages}</p>{/if}
  <button type="button" disabled={page <= 1} onclick={() => page--}>Previous</button>
  <button type="button" disabled={page >= pages} onclick={() => page++}>Next</button>
</div>
