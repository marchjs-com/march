<script lang="ts">
  const products = [
    { name: "Notebook", cents: 450 },
    { name: "Pen", cents: 125 },
    { name: "Backpack", cents: 3999 },
  ];
  const money = (cents: number) => (cents / 100).toFixed(2);
  let quantities = $state<Record<string, number>>({});

  const change = (name: string, delta: number) => {
    quantities[name] = Math.max(0, (quantities[name] ?? 0) + delta);
  };
  const inCart = $derived(products.filter((p) => quantities[p.name] > 0));
  const count = $derived(inCart.reduce((sum, p) => sum + quantities[p.name], 0));
  const total = $derived(inCart.reduce((sum, p) => sum + quantities[p.name] * p.cents, 0));
</script>

<div>
  <ul>
    {#each products as p (p.name)}
      <li>
        {p.name} ${money(p.cents)} <button type="button" onclick={() => change(p.name, 1)}>Add {p.name}</button>
      </li>
    {/each}
  </ul>
  <h2>Cart (<output data-testid="count">{count}</output>)</h2>
  <ul>
    {#each inCart as p (p.name)}
      <li>
        {p.name} × <span data-testid={`qty-${p.name.toLowerCase()}`}>{quantities[p.name]}</span>
        <button type="button" aria-label={`Remove one ${p.name}`} onclick={() => change(p.name, -1)}>−</button>
      </li>
    {/each}
  </ul>
  <p data-testid="total">Total: ${money(total)}</p>
</div>
