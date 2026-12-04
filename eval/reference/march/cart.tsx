type Product = { name: string; price: number };

const PRODUCTS: Product[] = [{ name: "Notebook", price: 4.5 }, { name: "Pen", price: 1.25 }, { name: "Backpack", price: 39.99 }];

export default function App() {
  let $qty: Record<string, number> = {};
  const $lines = PRODUCTS.filter((p) => ($qty[p.name] ?? 0) > 0);
  const $count = Object.values($qty).reduce((a, b) => a + b, 0);
  const $total = PRODUCTS.reduce((sum, p) => sum + p.price * ($qty[p.name] ?? 0), 0);
  const add = (name: string, by: number) => ($qty = { ...$qty, [name]: Math.max(0, ($qty[name] ?? 0) + by) });
  return (
    <div>
      <ul>
        <For each={PRODUCTS}>
          {(p) => <li>{p().name} ${p().price.toFixed(2)} <button onClick={() => add(p().name, 1)}>Add {p().name}</button></li>}
        </For>
      </ul>
      <h2>Cart</h2>
      <ul>
        <For each={$lines} key="name">
          {(p) => (
            <li>
              {p().name} × <span data-testid={`qty-${p().name.toLowerCase()}`}>{$qty[p().name]}</span>
              <button onClick={() => add(p().name, -1)}>Remove one {p().name}</button>
            </li>
          )}
        </For>
      </ul>
      <p data-testid="count">{$count}</p>
      <p data-testid="total">Total: ${$total.toFixed(2)}</p>
    </div>
  );
}
