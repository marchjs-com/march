import { useState } from "react";

const PEOPLE = [
  { name: "Ada", age: 36 },
  { name: "Linus", age: 28 },
  { name: "Grace", age: 45 },
  { name: "Alan", age: 41 },
  { name: "Margaret", age: 33 },
];

type Key = "name" | "age";
type Sort = { key: Key; dir: "ascending" | "descending" };

export default function App() {
  const [sort, setSort] = useState<Sort | null>(null);

  const rows = sort
    ? [...PEOPLE].sort((a, b) => {
        const order = sort.key === "name" ? a.name.localeCompare(b.name) : a.age - b.age;
        return sort.dir === "ascending" ? order : -order;
      })
    : PEOPLE;

  const sortBy = (key: Key) =>
    setSort(sort?.key === key && sort.dir === "ascending" ? { key, dir: "descending" } : { key, dir: "ascending" });

  const header = (key: Key, label: string) => (
    <th aria-sort={sort?.key === key ? sort.dir : undefined}>
      <button onClick={() => sortBy(key)}>{label}</button>
    </th>
  );

  return (
    <table>
      <thead>
        <tr>{header("name", "Name")}{header("age", "Age")}</tr>
      </thead>
      <tbody>
        {rows.map((p) => (
          <tr key={p.name}>
            <td>{p.name}</td>
            <td>{p.age}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
