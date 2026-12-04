<script lang="ts">
  import { onMount } from "svelte";
  interface User { id: number; name: string }
  let status = $state<"loading" | "error" | "ready">("loading");
  let users = $state<User[]>([]);

  async function load() {
    status = "loading";
    try {
      const res = await fetch("/api/users");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      users = await res.json();
      status = "ready";
    } catch {
      status = "error";
    }
  }
  onMount(load);
</script>

<div>
  {#if status === "loading"}
    <p role="status">Loading…</p>
  {:else if status === "error"}
    <p>Could not load users</p>
    <button type="button" onclick={load}>Retry</button>
  {:else}
    <ul>
      {#each users as u (u.id)}
        <li>{u.name}</li>
      {/each}
    </ul>
  {/if}
</div>
