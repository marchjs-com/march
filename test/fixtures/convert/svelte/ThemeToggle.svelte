<script>
  // Svelte 4 with a store: $theme reads it, theme.set / theme.update write it
  import { theme, dark } from "./theme.js";

  export let compact = false;
  let clicks = 0;

  function toggle() {
    theme.update((t) => (t === "dark" ? "light" : "dark"));
    clicks += 1;
  }
</script>

<button type="button" class="toggle" class:compact aria-pressed={$dark} title="{clicks} switches" on:click={toggle}>
  <span aria-hidden="true">{$dark ? "🌙" : "☀️"}</span>
  {#if !compact}{$theme === "dark" ? "Dark" : "Light"} theme{/if}
</button>
