import { useState } from "react";

export default function App() {
  const [value, setValue] = useState(0);
  return (
    <div>
      <fieldset>
        <legend>Rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n}>
            <input type="radio" name="rating" checked={value === n} onChange={() => setValue(n)} />
            {`${n} star${n > 1 ? "s" : ""}`}
          </label>
        ))}
      </fieldset>
      <output data-testid="rating-text">{value ? `${value} of 5` : "Not rated"}</output>
    </div>
  );
}
