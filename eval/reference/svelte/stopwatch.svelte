<script lang="ts">
  import { onDestroy } from "svelte";
  let elapsed = $state(0); // ms
  let base = 0; // ms accumulated before the current run
  let startedAt = 0;
  let timer = 0;

  const tick = () => (elapsed = base + performance.now() - startedAt);
  function start() {
    if (timer) return;
    startedAt = performance.now();
    timer = window.setInterval(tick, 50);
  }
  function halt() {
    clearInterval(timer);
    timer = 0;
  }
  function stop() {
    if (!timer) return;
    tick();
    halt();
    base = elapsed;
  }
  function reset() {
    halt();
    base = elapsed = 0;
  }
  onDestroy(halt);
</script>

<div>
  <output data-testid="time">{(elapsed / 1000).toFixed(1)}</output>
  <button type="button" onclick={start}>Start</button>
  <button type="button" onclick={stop}>Stop</button>
  <button type="button" onclick={reset}>Reset</button>
</div>
