const CITIES: Record<string, string[]> = { Türkiye: ["İstanbul", "Ankara", "İzmir"], Germany: ["Berlin", "Hamburg", "Munich"] };

export default function App() {
  let $country = "";
  let $city = "";
  return (
    <div>
      <label>Country
        <select value={$country} onChange={(e: Event) => { $country = (e.currentTarget as HTMLSelectElement).value; $city = ""; }}>
          <option value="">Choose a country</option>
          <For each={Object.keys(CITIES)}>{(c) => <option value={c()}>{c()}</option>}</For>
        </select>
      </label>
      <label>City
        <select value={$city} disabled={!$country} onChange={(e: Event) => ($city = (e.currentTarget as HTMLSelectElement).value)}>
          <option value="">Choose a city</option>
          <For each={CITIES[$country] ?? []}>{(c) => <option value={c()}>{c()}</option>}</For>
        </select>
      </label>
      <p data-testid="choice">{$country && $city ? `${$city}, ${$country}` : ""}</p>
    </div>
  );
}
