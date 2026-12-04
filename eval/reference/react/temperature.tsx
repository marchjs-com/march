import { useState } from "react";

const round = (n: number) => String(Math.round(n * 10) / 10);

export default function App() {
  const [celsius, setCelsius] = useState("");
  const [fahrenheit, setFahrenheit] = useState("");

  function changeCelsius(value: string) {
    setCelsius(value);
    if (value !== "" && Number.isFinite(Number(value))) setFahrenheit(round((Number(value) * 9) / 5 + 32));
  }

  function changeFahrenheit(value: string) {
    setFahrenheit(value);
    if (value !== "" && Number.isFinite(Number(value))) setCelsius(round(((Number(value) - 32) * 5) / 9));
  }

  return (
    <div>
      <label htmlFor="celsius">Celsius</label>
      <input id="celsius" type="number" value={celsius} onChange={(e) => changeCelsius(e.target.value)} />
      <label htmlFor="fahrenheit">Fahrenheit</label>
      <input id="fahrenheit" type="number" value={fahrenheit} onChange={(e) => changeFahrenheit(e.target.value)} />
    </div>
  );
}
