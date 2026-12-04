import { useEffect, useState } from "react";

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  return (
    <button aria-pressed={dark} onClick={() => setDark(!dark)}>Dark mode</button>
  );
}
