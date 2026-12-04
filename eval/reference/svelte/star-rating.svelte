<script lang="ts">
  let rating = $state(0);
</script>

<div>
  <fieldset>
    <legend>Rating</legend>
    {#each [1, 2, 3, 4, 5] as n (n)}
      <label>
        <input bind:group={rating} type="radio" name="rating" value={n} />
        {n} {n === 1 ? "star" : "stars"}
      </label>
    {/each}
  </fieldset>
  <p data-testid="rating-text">{rating ? `${rating} of 5` : "Not rated"}</p>
</div>
