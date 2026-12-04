import { useState } from "react";

// an empty, invalid or negative number counts as 0
const amount = (s: string) => Math.max(0, Number(s) || 0);

export default function App() {
  const [quantity, setQuantity] = useState("1");
  const [price, setPrice] = useState("10");
  const [discount, setDiscount] = useState("0");

  const total = amount(quantity) * amount(price) * (1 - Number(discount) / 100);
  const money = "$" + total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div>
      <label htmlFor="quantity">Quantity</label>
      <input id="quantity" type="number" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
      <label htmlFor="price">Unit price</label>
      <input id="price" type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
      <label htmlFor="discount">Discount</label>
      <select id="discount" value={discount} onChange={(e) => setDiscount(e.target.value)}>
        <option value="0">None</option>
        <option value="10">10%</option>
        <option value="20">20%</option>
      </select>
      <output data-testid="total">{money}</output>
    </div>
  );
}
