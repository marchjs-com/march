<script lang="ts">
  let step = $state(1);
  let name = $state("");
  let email = $state("");
  let done = $state(false);

  function advance(e: SubmitEvent) {
    e.preventDefault();
    if (step === 1 && name.trim()) step = 2;
    else if (step === 2 && email.includes("@")) step = 3;
    else if (step === 3) done = true;
  }
</script>

{#if done}
  <p>All done</p>
{:else}
  <form onsubmit={advance}>
    <p data-testid="step">Step {step} of 3</p>
    {#if step === 1}
      <label>Name <input bind:value={name} type="text" /></label>
      <button type="submit">Next</button>
    {:else if step === 2}
      <label>Email <input bind:value={email} type="email" /></label>
      <button type="button" onclick={() => (step = 1)}>Back</button>
      <button type="submit">Next</button>
    {:else}
      <p data-testid="summary">Name: {name.trim()}, Email: {email.trim()}</p>
      <button type="button" onclick={() => (step = 2)}>Back</button>
      <button type="submit">Submit</button>
    {/if}
  </form>
{/if}
