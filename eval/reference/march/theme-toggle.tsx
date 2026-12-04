import { effect } from "march";

export default function App() {
  let $dark = localStorage.getItem("theme") === "dark";
  effect(() => {
    document.documentElement.classList.toggle("dark", $dark);
    localStorage.setItem("theme", $dark ? "dark" : "light");
  });
  return <button aria-pressed={$dark ? "true" : "false"} onClick={() => ($dark = !$dark)}>Dark mode</button>;
}
