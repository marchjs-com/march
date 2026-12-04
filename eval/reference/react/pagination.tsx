import { useEffect, useState } from "react";

type Data = { items: string[]; pages: number };

export default function App() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    let current = true;
    fetch(`/api/items?page=${page}`)
      .then((res) => res.json())
      .then((d: Data) => current && setData(d));
    return () => {
      current = false;
    };
  }, [page]);

  return (
    <div>
      <ul>
        {data?.items.map((item) => <li key={item}>{item}</li>)}
      </ul>
      <p data-testid="page">Page {page} of {data?.pages ?? "…"}</p>
      <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      <button disabled={!data || page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
    </div>
  );
}
