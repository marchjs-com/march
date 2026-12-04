import { useEffect, useState } from "react";

const MESSAGES = {
  en: {
    welcome: "Welcome",
    add: "Add item",
    items: (n: number) => (n === 0 ? "No items" : n === 1 ? "1 item" : `${n} items`),
  },
  tr: {
    welcome: "Hoş geldiniz",
    add: "Öğe ekle",
    items: (n: number) => (n === 0 ? "Öğe yok" : `${n} öğe`),
  },
};

type Lang = keyof typeof MESSAGES;

export default function App() {
  const [lang, setLang] = useState<Lang>("en");
  const [count, setCount] = useState(0);
  const m = MESSAGES[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <div>
      <label htmlFor="language">Language</label>
      <select id="language" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
        <option value="en">English</option>
        <option value="tr">Türkçe</option>
      </select>
      <h1>{m.welcome}</h1>
      <button onClick={() => setCount(count + 1)}>{m.add}</button>
      <p data-testid="items">{m.items(count)}</p>
    </div>
  );
}
