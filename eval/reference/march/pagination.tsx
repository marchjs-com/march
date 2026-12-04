import { query } from "march/data";

type Page = { items: string[]; pages: number };

export default function App() {
  let $page = 1;
  const data = query<Page>(async ({ signal }) => (await fetch(`/api/items?page=${$page}`, { signal })).json(), { key: () => ["items", $page] });
  // a function, not `const $pages = …`: a $ const is computed only when it reads a $ variable
  const pages = () => data()?.pages ?? 1;
  return (
    <div>
      <ul>
        <For each={data()?.items ?? []}>{(it) => <li>{it()}</li>}</For>
      </ul>
      <p data-testid="page">Page {$page} of {pages()}</p>
      <button disabled={$page <= 1} onClick={() => ($page = $page - 1)}>Previous</button>
      <button disabled={$page >= pages()} onClick={() => ($page = $page + 1)}>Next</button>
    </div>
  );
}
