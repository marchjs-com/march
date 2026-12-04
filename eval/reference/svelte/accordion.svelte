<script lang="ts">
  const sections = ["Shipping", "Returns", "Warranty"];
  let open = $state<string | null>(null);
</script>

<div>
  {#each sections as name (name)}
    <section>
      <h3>
        <button
          type="button"
          aria-expanded={open === name}
          aria-controls={`section-${name}`}
          onclick={() => (open = open === name ? null : name)}
        >
          {name}
        </button>
      </h3>
      <div id={`section-${name}`} hidden={open !== name}>{name} details</div>
    </section>
  {/each}
</div>
