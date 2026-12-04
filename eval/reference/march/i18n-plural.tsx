import { effect } from "march";

type Lang = "en" | "tr";

const TEXT = {
  en: { welcome: "Welcome", add: "Add item", items: (n: number) => (n === 0 ? "No items" : n === 1 ? "1 item" : `${n} items`) },
  tr: { welcome: "Hoş geldiniz", add: "Öğe ekle", items: (n: number) => (n === 0 ? "Öğe yok" : `${n} öğe`) },
};

export default function App() {
  let $lang: Lang = "en";
  let $count = 0;
  effect(() => { document.documentElement.lang = $lang; });
  return (
    <div>
      <label>Language
        <select value={$lang} onChange={(e: Event) => ($lang = (e.currentTarget as HTMLSelectElement).value as Lang)}>
          <option value="en">English</option>
          <option value="tr">Türkçe</option>
        </select>
      </label>
      <h1>{TEXT[$lang].welcome}</h1>
      <button onClick={() => ($count = $count + 1)}>{TEXT[$lang].add}</button>
      <p data-testid="items">{TEXT[$lang].items($count)}</p>
    </div>
  );
}
