<script lang="ts">
  // Svelte 5 runes: $props with a default, {#await}, $effect with a cleanup, {@html}
  interface User {
    id: number;
    name: string;
    email: string;
    bio?: string;
  }
  let { userId, refreshEvery = 0 }: { userId: number; refreshEvery?: number } = $props();

  let reloads = $state(0);
  const profile = $derived(load(userId, reloads));

  async function load(id: number, _n: number): Promise<User> {
    const res = await fetch(`/api/users/${id}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  $effect(() => {
    if (!refreshEvery) return;
    const timer = setInterval(() => reloads++, refreshEvery * 1000);
    return () => clearInterval(timer);
  });
</script>

<article class="profile">
  {#await profile}
    <p role="status">Loading…</p>
  {:then user}
    <h2>{user.name}</h2>
    <a href="mailto:{user.email}">{user.email}</a>
    {#if user.bio}
      <div class="bio">{@html user.bio}</div>
    {/if}
  {:catch error}
    <p role="alert">Could not load the profile: {error.message}</p>
    <button type="button" onclick={() => reloads++}>Try again</button>
  {/await}
</article>
