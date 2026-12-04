import { onCleanup } from "march";

const KEY = "draft";

export default function App() {
  let $text = localStorage.getItem(KEY) ?? "";
  let $state = "Saved";
  let timer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(timer));
  const onInput = (e: Event) => {
    $text = (e.currentTarget as HTMLTextAreaElement).value;
    $state = "Unsaved changes";
    clearTimeout(timer);
    timer = setTimeout(() => { localStorage.setItem(KEY, $text); $state = "Saved"; }, 500);
  };
  const clear = () => { clearTimeout(timer); $text = ""; localStorage.removeItem(KEY); $state = "Saved"; };
  return (
    <div>
      <label>Draft <textarea value={$text} onInput={onInput} /></label>
      <p data-testid="save-state">{$state}</p>
      <button onClick={clear}>Clear</button>
    </div>
  );
}
