<script lang="ts">
  const MESSAGES = {
    en: {
      welcome: "Welcome",
      add: "Add item",
      items: (n: number) => (n === 0 ? "No items" : n === 1 ? "1 item" : `${n} items`),
    },
    tr: {
      welcome: "Hoş geldiniz",
      add: "Öğe ekle",
      items: (n: number) => (n === 0 ? "Öğe yok" : `${n} öğe`),
    },
  };
  let lang = $state<keyof typeof MESSAGES>("en");
  let count = $state(0);
  const m = $derived(MESSAGES[lang]);
  $effect(() => {
    document.documentElement.lang = lang;
  });
</script>

<div>
  <label for="language">Language</label>
  <select id="language" bind:value={lang}>
    <option value="en">English</option>
    <option value="tr">Türkçe</option>
  </select>
  <h1>{m.welcome}</h1>
  <button type="button" onclick={() => count++}>{m.add}</button>
  <p data-testid="items">{m.items(count)}</p>
</div>
