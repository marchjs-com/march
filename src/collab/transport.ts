// Ready transports for march/collab: between the tabs of one browser (BroadcastChannel), inside one page (a room of
// replicas, with an optional delay: demos, tests, two editors side by side) and over a WebSocket. A transport only
// carries messages; the collaboration core validates everything that arrives.
import type { Message, Transport } from "./index.ts";

/** A transport between tabs of the same browser (BroadcastChannel); does nothing where there is none. */
export function broadcastTransport(room: string): Transport {
  const BC = (globalThis as { BroadcastChannel?: typeof BroadcastChannel }).BroadcastChannel;
  if (!BC) return { send: () => {}, onMessage: () => () => {} };
  const ch = new BC(`march.collab.${room}`);
  return {
    send: (m) => ch.postMessage(m),
    onMessage: (fn) => { const h = (e: MessageEvent): void => fn(e.data); ch.addEventListener("message", h); return () => ch.removeEventListener("message", h); },
    close: () => ch.close(),
  };
}

/** A room of replicas inside one page: `join()` gives each its transport. */
export interface MemoryRoom {
  /** A new member's transport: what it sends reaches every other member. */
  join(): Transport;
  /** Delivery delay in ms (0 = in a microtask): try a slow network live. */
  latency: number;
  /** Members stop receiving (`true`) or catch up on everything held back (`false`): try offline editing. */
  hold(member: Transport, offline: boolean): void;
  /** Messages delivered so far. */
  delivered(): number;
}

/**
 * One page, many replicas: `const room = memoryRoom(); createCollab({ base, transport: room.join() })` twice gives two
 * editors that work together. Messages go through JSON (as on a wire) and arrive asynchronously, after `latency` ms.
 */
export function memoryRoom(o: { latency?: number | undefined } = {}): MemoryRoom {
  type Member = { t: Transport; subs: Set<(m: unknown) => void>; held: string[] | null };
  const members = new Map<Transport, Member>();
  let count = 0;
  const deliver = (m: Member, wire: string): void => {
    if (m.held) { m.held.push(wire); return; }
    count++;
    for (const fn of [...m.subs]) fn(JSON.parse(wire));
  };
  const room: MemoryRoom = {
    latency: o.latency ?? 0,
    join() {
      const t: Transport = {
        send(msg: Message) {
          const wire = JSON.stringify(msg);
          const to = [...members.values()].filter((x) => x.t !== t);
          const go = (): void => { for (const x of to) if (members.has(x.t)) deliver(x, wire); };
          if (room.latency > 0) setTimeout(go, room.latency); else queueMicrotask(go);
        },
        onMessage(fn) { const m = members.get(t)!; m.subs.add(fn); return () => { m.subs.delete(fn); }; },
        close() { members.delete(t); },
      };
      members.set(t, { t, subs: new Set(), held: null });
      return t;
    },
    hold(member, offline) {
      const m = members.get(member);
      if (!m) return;
      if (offline) { m.held ??= []; return; }
      const list = m.held ?? [];
      m.held = null;
      for (const w of list) deliver(m, w);
    },
    delivered: () => count,
  };
  return room;
}

/** The parts of a WebSocket the socket transport uses. */
interface SocketLike {
  send(data: string): void;
  readyState: number;
  addEventListener(type: "message" | "open", fn: (e: { data?: unknown }) => void): void;
  removeEventListener(type: "message" | "open", fn: (e: { data?: unknown }) => void): void;
  close?(): void;
}

/**
 * A transport over a WebSocket to a relay that forwards every message to the room's other members. Messages sent
 * before the socket opens wait for it.
 */
export function socketTransport(ws: SocketLike): Transport {
  const queue: string[] = [];
  const flush = (): void => { while (queue.length && ws.readyState === 1) ws.send(queue.shift()!); };
  ws.addEventListener("open", flush);
  return {
    send(m) { queue.push(JSON.stringify(m)); flush(); },
    onMessage(fn) {
      const h = (e: { data?: unknown }): void => { if (typeof e.data !== "string") return; try { fn(JSON.parse(e.data)); } catch { /* not JSON: ignored */ } };
      ws.addEventListener("message", h);
      return () => ws.removeEventListener("message", h);
    },
    close() { ws.removeEventListener("open", flush); ws.close?.(); },
  };
}
