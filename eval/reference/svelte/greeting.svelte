<script lang="ts">
  let name = $state("");
  const greeting = $derived(`Hello, ${name.trim() || "stranger"}!`);
</script>

<div>
  <label>Name <input bind:value={name} type="text" /></label>
  <p data-testid="greeting">{greeting}</p>
</div>
