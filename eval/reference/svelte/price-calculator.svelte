<script lang="ts">
  let quantity = $state<number | null>(1);
  let unitPrice = $state<number | null>(10);
  let discount = $state(0);

  // An empty, negative or non-numeric field counts as 0.
  const amount = (v: number | null) => (typeof v === "number" && v > 0 ? v : 0);
  const total = $derived(amount(quantity) * amount(unitPrice) * (1 - discount / 100));
  const formatted = $derived(
    "$" + total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  );
</script>

<div>
  <label for="quantity">Quantity</label>
  <input id="quantity" bind:value={quantity} type="number" />
  <label for="unit-price">Unit price</label>
  <input id="unit-price" bind:value={unitPrice} type="number" step="any" />
  <label for="discount">Discount</label>
  <select id="discount" bind:value={discount}>
    <option value={0}>None</option>
    <option value={10}>10%</option>
    <option value={20}>20%</option>
  </select>
  <p data-testid="total">{formatted}</p>
</div>
