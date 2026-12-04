export default function App() {
  let $rating = 0;
  return (
    <fieldset>
      <legend>Rating</legend>
      <For each={[1, 2, 3, 4, 5]}>
        {(n) => (
          <label>
            <input type="radio" name="rating" value={n()} checked={$rating === n()} onChange={() => ($rating = n())} />
            {n() === 1 ? "1 star" : `${n()} stars`}
          </label>
        )}
      </For>
      <p data-testid="rating-text">{$rating ? `${$rating} of 5` : "Not rated"}</p>
    </fieldset>
  );
}
