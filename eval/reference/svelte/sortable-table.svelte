<script lang="ts">
  type Column = "name" | "age";
  const people = [
    { name: "Ada", age: 36 },
    { name: "Linus", age: 28 },
    { name: "Grace", age: 45 },
    { name: "Alan", age: 41 },
    { name: "Margaret", age: 33 },
  ];
  const columns: { key: Column; label: string }[] = [
    { key: "name", label: "Name" },
    { key: "age", label: "Age" },
  ];
  let sortKey = $state<Column | null>(null);
  let descending = $state(false);

  const rows = $derived.by(() => {
    const key = sortKey;
    if (!key) return people;
    const sign = descending ? -1 : 1;
    return [...people].sort((a, b) => sign * (key === "age" ? a.age - b.age : a.name.localeCompare(b.name)));
  });

  function sortBy(key: Column) {
    descending = sortKey === key && !descending;
    sortKey = key;
  }
  const ariaSort = (key: Column) => (sortKey !== key ? "none" : descending ? "descending" : "ascending");
</script>

<table>
  <thead>
    <tr>
      {#each columns as c (c.key)}
        <th scope="col" aria-sort={ariaSort(c.key)}>
          <button type="button" onclick={() => sortBy(c.key)}>{c.label}</button>
        </th>
      {/each}
    </tr>
  </thead>
  <tbody>
    {#each rows as p (p.name)}
      <tr>
        <td>{p.name}</td>
        <td>{p.age}</td>
      </tr>
    {/each}
  </tbody>
</table>
