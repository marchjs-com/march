<script lang="ts">
  const colors = ["red", "green", "blue"];
  let history = $state.raw<string[][]>([[]]); // every state the list has been in
  let index = $state(0); // the current one
  const list = $derived(history[index]);

  function add(color: string) {
    history = [...history.slice(0, index + 1), [...list, color]];
    index++;
  }
</script>

<div>
  {#each colors as c (c)}
    <button type="button" onclick={() => add(c)}>Add {c}</button>
  {/each}
  <button type="button" disabled={index === 0} onclick={() => index--}>Undo</button>
  <button type="button" disabled={index === history.length - 1} onclick={() => index++}>Redo</button>
  <ul data-testid="colors">
    {#each list as c, i (i)}
      <li>{c}</li>
    {/each}
  </ul>
</div>
