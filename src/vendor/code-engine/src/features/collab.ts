// Real-time collaborative editing with operational transformation (src/state/ot.js). A server
// keeps the document and the order of edits (one revision each); every editor is a client that
// sends its edits and receives the others', transformed against what it has not heard of yet
// (the classic "one edit in flight, the rest buffered" client). Carets travel with the edits and
// are shown with the remote cursors. The transport is anything with send / onMessage: the
// in-page pair below (with a delay, for trying), a WebSocket, a BroadcastChannel to a SharedWorker.
//
// Undo: an editor undoes only its own edits. When someone else's edit arrives, the undo steps are
// rebased over it (transformed), so Ctrl+Z still takes back exactly what this person did.
import { compose, transform, lenAfter } from '../state/ot.ts';
import { mapPos } from '../state/changes.ts';
import type { Change } from '../state/changes.ts';
import type { Editor } from '../editor.ts';
import type { ChangeSet } from '../state/ot.ts';

export type CollabRange = { anchor: number, head: number };
export type CollabCaret = { id: string, name: string, color?: string, ranges: CollabRange[], rev?: number };
/** A message between a client and the server (which fields are set depends on `t`). */
export type CollabMessage = {
  t: string, rev: number, text: string, carets?: CollabCaret[], id: string, cs: ChangeSet, client: string,
  ranges: CollabRange[], name: string, color?: string,
};
export type Transport = { send: (msg: Partial<CollabMessage>) => void, onMessage: (fn: (msg: CollabMessage) => void) => void, close?: () => void };

/** The authority: one document, a revision per edit. */
export class CollabServer {
  text: string;
  history: { cs: ChangeSet, client: string }[] = [];
  clients = new Map<string, (msg: Partial<CollabMessage>) => void>();
  /** last caret of each client */
  carets = new Map<string, CollabCaret>();
  constructor(text: string) {
    this.text = text;
  }
  get rev() { return this.history.length; }
  join(id: string, send: (msg: Partial<CollabMessage>) => void) {
    this.clients.set(id, send);
    send({ t: 'hello', rev: this.rev, text: this.text, carets: [...this.carets.values()] });
  }
  leave(id: string) { this.clients.delete(id); this.carets.delete(id); this.broadcast({ t: 'left', id }); }
  broadcast(msg: Partial<CollabMessage>, except = '') { for (const [id, send] of this.clients) if (id !== except) send(msg); }
  receive(id: string, msg: CollabMessage) {
    if (msg.t === 'edit') {
      let cs = msg.cs;
      // Transformed over everything the client had not seen.
      for (let r = msg.rev; r < this.rev; r++) cs = transform(cs, this.history[r].cs, false)[0];
      if (cs.len !== this.text.length) { this.clients.get(id)?.({ t: 'resync', rev: this.rev, text: this.text }); return; }
      this.text = applyCs(this.text, cs);
      this.history.push({ cs, client: id });
      for (const [cid, c] of this.carets) this.carets.set(cid, { ...c, ranges: c.ranges.map((x) => ({ anchor: mapPos(x.anchor, cs.changes, -1), head: mapPos(x.head, cs.changes, -1) })) });
      this.clients.get(id)?.({ t: 'ack', rev: this.rev });
      this.broadcast({ t: 'edit', rev: this.rev, cs, client: id }, id);
    } else if (msg.t === 'resync') {
      this.clients.get(id)?.({ t: 'resync', rev: this.rev, text: this.text });
    } else if (msg.t === 'caret') {
      let ranges = msg.ranges;
      for (let r = msg.rev; r < this.rev; r++) { const ch = this.history[r].cs.changes; ranges = ranges.map((x) => ({ anchor: mapPos(x.anchor, ch, -1), head: mapPos(x.head, ch, -1) })); }
      const c: CollabCaret = { id, name: msg.name, color: msg.color, ranges, rev: this.rev };
      this.carets.set(id, c);
      this.broadcast({ t: 'caret', ...c }, id);
    }
  }
}

function applyCs(text: string, cs: ChangeSet): string {
  let out = '', at = 0;
  for (const c of cs.changes) { out += text.slice(at, c.from) + c.insert; at = c.to; }
  return out + text.slice(at);
}

/**
 * A client and the server in one page, messages delayed by ms (to see edits cross).
 */
export function localTransport(server: CollabServer, id: string, ms = 0): Transport {
  const fns: ((msg: CollabMessage) => void)[] = [];
  const later = (f: () => void) => (ms ? setTimeout(f, ms) : queueMicrotask(f));
  let open = true;
  return {
    send: (msg) => { const copy = structuredClone(msg); later(() => { if (open) server.receive(id, copy as CollabMessage); }); },
    onMessage: (fn) => {
      fns.push(fn);
      if (fns.length === 1) server.join(id, (msg) => { const copy = structuredClone(msg); later(() => { if (open) for (const f of fns) f(copy as CollabMessage); }); });
    },
    close: () => { open = false; server.leave(id); },
  };
}

/**
 * Connects an editor to a collaboration server. Returns a function that disconnects.
 */
export function connectCollab(ed: Editor, transport: Transport, me: { id: string, name: string, color?: string }): () => void {
  let rev = 0, ready = false, applying = false;
  /** sent, not yet acknowledged */
  let inFlight: ChangeSet | null = null;
  /** made while one is in flight */
  let buffer: ChangeSet | null = null;
  const others = new Map<string, CollabCaret>();
  const send = () => { if (inFlight) transport.send({ t: 'edit', rev, cs: inFlight }); };
  const showCarets = () => ed.setRemoteCursors([...others.values()].map((c) => ({ id: c.id, name: c.name, color: c.color, ranges: c.ranges })));
  /** Remote positions through our edits the server has not applied yet. */
  const throughPending = (ranges: CollabRange[]) => {
    for (const cs of [inFlight, buffer]) if (cs) ranges = ranges.map((x) => ({ anchor: mapPos(x.anchor, cs.changes, -1), head: mapPos(x.head, cs.changes, -1) }));
    return ranges;
  };
  let caretTimer = 0;
  const sendCaret = () => {
    clearTimeout(caretTimer);
    caretTimer = window.setTimeout(() => {
      if (!ready) return;
      // In the server's coordinates: our pending edits are not there yet, so the caret is sent after the next ack.
      if (inFlight || buffer) { sendCaret(); return; }
      transport.send({ t: 'caret', rev, name: me.name, color: me.color, ranges: ed.sel.ranges.map((r) => ({ anchor: r.anchor, head: r.head })) });
    }, 60);
  };
  const offs = [
    // Every change set the editor applies (typing, paste, undo…), in the text before it.
    ed.on('beforeChange', (ch: Change[]) => {
      if (applying || !ready) return;
      const cs = { len: ed.doc.length, changes: ch.map((c) => ({ from: c.from, to: c.to, insert: c.insert })) };
      if (!inFlight) { inFlight = cs; send(); }
      else buffer = buffer ? compose(buffer, cs) : cs;
    }),
    ed.on('selection', () => sendCaret()),
  ];
  transport.onMessage((msg) => {
    if (msg.t === 'hello' || msg.t === 'resync') {
      rev = msg.rev; inFlight = null; buffer = null;
      applying = true;
      if (ed.doc.text() !== msg.text) ed.dispatch({ changes: [{ from: 0, to: ed.doc.length, insert: msg.text }], kind: 'remote', record: false, selection: { ranges: [{ anchor: 0, head: 0 }] } });
      applying = false;
      ready = true;
      for (const c of msg.carets ?? []) if (c.id !== me.id) others.set(c.id, c);
      showCarets();
      sendCaret();
      ed.emit('collab', { state: 'ready', rev });
    } else if (msg.t === 'ack') {
      rev = msg.rev;
      inFlight = buffer; buffer = null;
      send();
      ed.emit('collab', { state: inFlight ? 'sending' : 'synced', rev });
    } else if (msg.t === 'edit') {
      let cs = msg.cs;
      // The server put theirs before our pending ones: the same order (and tie rule) here.
      if (inFlight) { const [a, b] = transform(inFlight, cs, false); inFlight = a; cs = b; }
      if (buffer) { const [a, b] = transform(buffer, cs, false); buffer = a; cs = b; }
      rev = msg.rev;
      if (cs.len !== ed.doc.length) { transport.send({ t: 'resync' }); return; } // out of step: the server sends the text again
      applying = true;
      ed.dispatch({ changes: cs.changes, kind: 'remote', record: false });
      applying = false;
      rebaseHistory(ed, cs);
      for (const [id, c] of others) others.set(id, { ...c, ranges: c.ranges.map((x) => ({ anchor: mapPos(x.anchor, cs.changes, -1), head: mapPos(x.head, cs.changes, -1) })) });
      showCarets();
      ed.emit('collab', { state: 'remote', rev, by: msg.client });
    } else if (msg.t === 'caret') {
      if (msg.id === me.id) return;
      others.set(msg.id, { ...msg, ranges: throughPending(msg.ranges) });
      showCarets();
    } else if (msg.t === 'left') {
      others.delete(msg.id);
      showCarets();
    }
  });
  return () => { offs.forEach((f) => f()); clearTimeout(caretTimer); transport.close?.(); ed.setRemoteCursors([]); ed.emit('collab', { state: 'off' }); };
}
/**
 * Moves the undo history over a change made by someone else (just applied to the editor): each
 * step is transformed so that undoing it still removes only what it did.
 */
export function rebaseHistory(ed: Editor, remote: ChangeSet): void {
  const h = ed.history;
  h.undone.length = 0;
  h.close();
  let r = remote, len = r.len; // r: the remote change in the text after the step being looked at
  try {
    for (let e = h.done.length - 1; e >= 0; e--) {
      const entry = h.done[e];
      for (let k = entry.steps.length - 1; k >= 0; k--) {
        const step = entry.steps[k];
        const inv = { len, changes: step.inverse };
        const [inv2, rBefore] = transform(inv, r, false); // undo after the remote change; the remote change before this step
        const fwd = { len: lenAfter(inv), changes: step.changes };
        const [fwd2] = transform(fwd, rBefore, false);
        step.inverse = inv2.changes;
        step.changes = fwd2.changes;
        r = rBefore;
        len = lenAfter(inv);
      }
      const map = <S extends { ranges: CollabRange[] }>(sel: S, through: ChangeSet): S => ({ ...sel, ranges: sel.ranges.map((x) => ({ ...x, anchor: mapPos(x.anchor, through.changes, -1), head: mapPos(x.head, through.changes, -1) })) });
      entry.selBefore = map(entry.selBefore, r);
    }
  } catch {
    h.done.length = 0; // a step that no longer fits: better no undo than a wrong one
  }
}
export { lenAfter };
