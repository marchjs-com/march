<script lang="ts">
  const cities: Record<string, string[]> = {
    Türkiye: ["İstanbul", "Ankara", "İzmir"],
    Germany: ["Berlin", "Hamburg", "Munich"],
  };
  let country = $state("");
  let city = $state("");
  const options = $derived(cities[country] ?? []);
  const choice = $derived(country && city ? `${city}, ${country}` : "");

  function pickCountry(e: Event) {
    country = (e.target as HTMLSelectElement).value;
    city = "";
  }
</script>

<div>
  <label for="country">Country</label>
  <select id="country" value={country} onchange={pickCountry}>
    <option value="">Choose a country</option>
    {#each Object.keys(cities) as c (c)}
      <option value={c}>{c}</option>
    {/each}
  </select>
  <label for="city">City</label>
  <select id="city" bind:value={city} disabled={!country}>
    <option value="">Choose a city</option>
    {#each options as c (c)}
      <option value={c}>{c}</option>
    {/each}
  </select>
  <p data-testid="choice">{choice}</p>
</div>
