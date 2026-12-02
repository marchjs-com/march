// Undo history over change sets. Typing and deleting bursts are grouped.

import type { Change } from './changes.ts';
import type { Selection } from './selection.ts';

export type Step = { changes: Change[], inverse: Change[] };
export type Entry = { steps: Step[], selBefore: Selection, selAfter: Selection, kind: string, time: number };

const GROUPABLE = new Set(['input', 'delete']);

export class History {
  groupDelay: number;
  limit: number;
  done: Entry[] = [];
  undone: Entry[] = [];
  open = false;
  constructor(opts: { groupDelay?: number, limit?: number } = {}) {
    this.groupDelay = opts.groupDelay ?? 900;
    this.limit = opts.limit ?? 1000;
  }
  clear(): void {
    this.done = [];
    this.undone = [];
    this.open = false;
  }
  /** Ends the current group (the next edit starts a new undo step). */
  close(): void { this.open = false; }
  push(changes: Change[], inverse: Change[], selBefore: Selection, selAfter: Selection, kind: string, now: number = performance.now()): void {
    const top = this.done[this.done.length - 1];
    if (this.open && top && top.kind === kind && GROUPABLE.has(kind) && now - top.time < this.groupDelay) {
      top.steps.push({ changes, inverse });
      top.selAfter = selAfter;
      top.time = now;
    } else {
      this.done.push({ steps: [{ changes, inverse }], selBefore, selAfter, kind, time: now });
      if (this.done.length > this.limit) this.done.shift();
    }
    this.open = true;
    this.undone.length = 0;
  }
}
