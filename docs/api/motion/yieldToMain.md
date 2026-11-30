`yieldToMain()` gives the browser's main thread back for a moment so it can paint, react to a click or run an animation
frame, and then continues your code. Use it inside long loops or heavy setup so that no single stretch of work blocks
the page for more than about 50 milliseconds (the "long task" line that makes a page feel frozen). It returns a promise;
you `await` it.

## When to use

- Processing a large list or building many elements in a loop: yield every few milliseconds of work so scrolling and
  animation stay smooth.
- Starting several heavy pieces one after the other (initializing charts, parsing data): put `await yieldToMain()`
  between them.
- Work that belongs to a particular frame (read layout, then write): use `measure()` and `mutate()`, which batch DOM reads
  and writes into the frame; `yieldToMain` is for splitting work, not for timing it.
- Real heavy computation that can run in parallel: move it to a Web Worker.

## How it works

If the browser has `scheduler.yield()` (Chrome and other Chromium browsers), it calls it: your code resumes after the browser
had its turn, and as a continuation it keeps a higher priority than ordinary tasks, so your loop does not get stuck
behind unrelated work. Otherwise it falls back to `setTimeout(resolve, 0)`, a macrotask: the browser gets its turn and
you continue afterwards (a timeout can be delayed a few milliseconds by browser clamping). Nothing is returned (`Promise<void>`).
It takes no arguments. It does not check whether you are over budget; you decide when to call it.

## Returns

A `Promise<void>` that resolves after the main thread has had a chance to run other work.

## Example

```ts
import { yieldToMain } from "march/motion";

// Build 5,000 rows without freezing the page: yield about every 12 ms.
async function fillTable(tbody: HTMLElement, rows: string[][]) {
  let last = performance.now();
  for (const cells of rows) {
    const tr = document.createElement("tr");
    for (const text of cells) {
      const td = document.createElement("td");
      td.textContent = text;
      tr.append(td);
    }
    tbody.append(tr);
    if (performance.now() - last > 12) {
      await yieldToMain(); // the browser can paint and handle input here
      last = performance.now();
    }
  }
}
```

## Common mistakes

- Awaiting it on every iteration of a big loop: each yield costs a little; yield by time (as above) or every N items.
- Expecting the page to be painted right after the `await`: the browser had a chance to, but paints on its own schedule.
- Calling it inside code that must be atomic (changing several DOM parts that must appear together): other code can
  run during the yield, so a half-built state may be visible.
