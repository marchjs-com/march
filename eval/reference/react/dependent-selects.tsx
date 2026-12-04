import { useState } from "react";

const CITIES: Record<string, string[]> = {
  "Türkiye": ["İstanbul", "Ankara", "İzmir"],
  Germany: ["Berlin", "Hamburg", "Munich"],
};

export default function App() {
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");

  return (
    <div>
      <label htmlFor="country">Country</label>
      <select
        id="country"
        value={country}
        onChange={(e) => {
          setCountry(e.target.value);
          setCity("");
        }}
      >
        <option value="">Choose a country</option>
        {Object.keys(CITIES).map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <label htmlFor="city">City</label>
      <select id="city" value={city} disabled={!country} onChange={(e) => setCity(e.target.value)}>
        <option value="">Choose a city</option>
        {(CITIES[country] ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <output data-testid="choice">{country && city ? `${city}, ${country}` : ""}</output>
    </div>
  );
}
