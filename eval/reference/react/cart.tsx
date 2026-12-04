import { useState } from "react";

const PRODUCTS = [
  { name: "Notebook", cents: 450 },
  { name: "Pen", cents: 125 },
  { name: "Backpack", cents: 3999 },
];

const money = (cents: number) => (cents / 100).toFixed(2);

export default function App() {
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const change = (name: string, delta: number) =>
    setQuantities((q) => ({ ...q, [name]: Math.max(0, (q[name] ?? 0) + delta) }));

  const inCart = PRODUCTS.filter((p) => quantities[p.name] > 0);
  const count = inCart.reduce((sum, p) => sum + quantities[p.name], 0);
  const total = inCart.reduce((sum, p) => sum + quantities[p.name] * p.cents, 0);

  return (
    <div>
      <ul>
        {PRODUCTS.map((p) => (
          <li key={p.name}>
            {p.name} ${money(p.cents)} <button onClick={() => change(p.name, 1)}>Add {p.name}</button>
          </li>
        ))}
      </ul>
      <h2>Cart (<output data-testid="count">{count}</output>)</h2>
      <ul>
        {inCart.map((p) => (
          <li key={p.name}>
            {p.name} × <span data-testid={`qty-${p.name.toLowerCase()}`}>{quantities[p.name]}</span>
            <button aria-label={`Remove one ${p.name}`} onClick={() => change(p.name, -1)}>−</button>
          </li>
        ))}
      </ul>
      <p data-testid="total">Total: ${money(total)}</p>
    </div>
  );
}
