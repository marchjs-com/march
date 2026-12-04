type Person = { name: string; age: number };
type Key = keyof Person;
const PEOPLE: Person[] = [{ name: "Ada", age: 36 }, { name: "Linus", age: 28 }, { name: "Grace", age: 45 }, { name: "Alan", age: 41 }, { name: "Margaret", age: 33 }];

export default function App() {
  let $sort: { key: Key; dir: 1 | -1 } | null = null;
  const sortBy = (s: { key: Key; dir: 1 | -1 } | null) => !s ? PEOPLE : [...PEOPLE].sort((a, b) => (a[s.key] < b[s.key] ? -1 : a[s.key] > b[s.key] ? 1 : 0) * s.dir);
  const $rows = sortBy($sort);
  const by = (key: Key) => { const s = $sort; $sort = s?.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }; };
  const ariaSort = (key: Key) => { const s = $sort; return s?.key === key ? (s.dir === 1 ? "ascending" : "descending") : "none"; };
  return (
    <table>
      <thead>
        <tr>
          <th aria-sort={ariaSort("name")}><button onClick={() => by("name")}>Name</button></th>
          <th aria-sort={ariaSort("age")}><button onClick={() => by("age")}>Age</button></th>
        </tr>
      </thead>
      <tbody>
        <For each={$rows} key="name">{(p) => <tr><td>{p().name}</td><td>{p().age}</td></tr>}</For>
      </tbody>
    </table>
  );
}
