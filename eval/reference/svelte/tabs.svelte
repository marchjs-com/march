<script lang="ts">
  const tabs = ["Profile", "Settings", "Billing"];
  let selected = $state(0);

  function onkeydown(e: KeyboardEvent, i: number) {
    const last = tabs.length - 1;
    const target: Record<string, number> = {
      ArrowRight: i === last ? 0 : i + 1,
      ArrowLeft: i === 0 ? last : i - 1,
      Home: 0,
      End: last,
    };
    if (!(e.key in target)) return;
    e.preventDefault();
    selected = target[e.key];
    (e.currentTarget as HTMLElement).parentElement!.querySelectorAll<HTMLElement>('[role="tab"]')[target[e.key]].focus();
  }
</script>

<div>
  <div role="tablist" aria-label="Sections">
    {#each tabs as tab, i (tab)}
      <button
        id={`tab-${i}`}
        type="button"
        role="tab"
        aria-controls="panel"
        aria-selected={selected === i}
        tabindex={selected === i ? 0 : -1}
        onclick={() => (selected = i)}
        onkeydown={(e) => onkeydown(e, i)}
      >
        {tab}
      </button>
    {/each}
  </div>
  <div id="panel" role="tabpanel" aria-labelledby={`tab-${selected}`} tabindex="0">{tabs[selected]} panel</div>
</div>
