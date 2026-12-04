<script lang="ts">
  let celsius = $state("");
  let fahrenheit = $state("");
  const format = (n: number) => String(Math.round(n * 10) / 10);

  function fromCelsius(e: Event) {
    celsius = (e.target as HTMLInputElement).value;
    const c = parseFloat(celsius);
    if (!isNaN(c)) fahrenheit = format((c * 9) / 5 + 32);
  }
  function fromFahrenheit(e: Event) {
    fahrenheit = (e.target as HTMLInputElement).value;
    const f = parseFloat(fahrenheit);
    if (!isNaN(f)) celsius = format(((f - 32) * 5) / 9);
  }
</script>

<div>
  <label for="celsius">Celsius</label>
  <input id="celsius" type="number" step="any" value={celsius} oninput={fromCelsius} />
  <label for="fahrenheit">Fahrenheit</label>
  <input id="fahrenheit" type="number" step="any" value={fahrenheit} oninput={fromFahrenheit} />
</div>
