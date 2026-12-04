<script lang="ts">
  interface Person { id: number; name: string }
  let people = $state<Person[]>([
    { id: 1, name: "Ada" },
    { id: 2, name: "Grace" },
    { id: 3, name: "Linus" },
  ]);
  let editing = $state<number | null>(null);
  let draft = $state("");
  const focus = (el: HTMLElement) => el.focus();

  function edit(person: Person) {
    editing = person.id;
    draft = person.name;
  }
  function save(person: Person) {
    const name = draft.trim();
    if (name) person.name = name;
    editing = null;
  }
  function onkeydown(e: KeyboardEvent, person: Person) {
    if (e.key === "Enter") {
      e.preventDefault();
      save(person);
    } else if (e.key === "Escape") editing = null;
  }
</script>

<ul data-testid="people">
  {#each people as person (person.id)}
    <li>
      {#if editing === person.id}
        <input
          bind:value={draft}
          use:focus
          type="text"
          aria-label="Edit name"
          onkeydown={(e) => onkeydown(e, person)}
        />
      {:else}
        {person.name}
        <button type="button" aria-label={`Edit ${person.name}`} onclick={() => edit(person)}>Edit</button>
      {/if}
    </li>
  {/each}
</ul>
