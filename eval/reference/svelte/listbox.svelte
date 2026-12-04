<script lang="ts">
  const fruits = ["Apple", "Banana", "Cherry", "Date"];
  let active = $state(-1);
  let selected = $state(-1);

  function onkeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") active = Math.min(active + 1, fruits.length - 1);
    else if (e.key === "ArrowUp") active = Math.max(active - 1, 0);
    else if ((e.key === "Enter" || e.key === " ") && active >= 0) selected = active;
    else return;
    e.preventDefault();
  }
  function pick(i: number) {
    active = i;
    selected = i;
  }
</script>

<div>
  <span id="fruit-label">Fruit</span>
  <ul
    role="listbox"
    aria-labelledby="fruit-label"
    tabindex="0"
    aria-activedescendant={active >= 0 ? `fruit-${active}` : undefined}
    {onkeydown}
  >
    {#each fruits as fruit, i (fruit)}
      <li
        id={`fruit-${i}`}
        role="option"
        aria-selected={selected === i}
        style:background={active === i ? "#dbeafe" : undefined}
        style:font-weight={selected === i ? "bold" : undefined}
        onclick={() => pick(i)}
      >
        {fruit}
      </li>
    {/each}
  </ul>
  <p>Picked: <output data-testid="picked">{fruits[selected] ?? ""}</output></p>
</div>
