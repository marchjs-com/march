const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
// bind:value on a number field holds a number (null while it is empty)
const num = (n: number | null) => (n == null || !Number.isFinite(n) || n < 0 ? 0 : n);

export default function App() {
  let $qty: number | null = 1;
  let $price: number | null = 10;
  let $discount = "0";
  const $total = num($qty) * num($price) * (1 - Number($discount) / 100);
  return (
    <div>
      <label>Quantity <input type="number" bind:value={$qty} /></label>
      <label>Unit price <input type="number" step="0.01" bind:value={$price} /></label>
      <label>Discount
        <select bind:value={$discount}>
          <option value="0">None</option>
          <option value="10">10%</option>
          <option value="20">20%</option>
        </select>
      </label>
      <p data-testid="total">{money.format($total)}</p>
    </div>
  );
}
