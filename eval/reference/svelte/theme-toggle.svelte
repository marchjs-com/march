<script lang="ts">
  let dark = $state(localStorage.getItem("theme") === "dark");
  $effect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  });
</script>

<button type="button" aria-pressed={dark} onclick={() => (dark = !dark)}>Dark mode</button>
