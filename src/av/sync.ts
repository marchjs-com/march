// march/av/sync: listen together. Several players (tabs, devices, people) play the same thing at the same moment.
//
//   import { listenTogether } from "march/av/sync";
//   const room = listenTogether(player, { room: "friday-mix", name: "Ada" });   // other tabs of this site: BroadcastChannel
//   listenTogether(player, { room, transport: "wss://example.test/live" });     // across devices: a WebSocket (march/net)
//   room.listeners()  room.status()  room.drift()  room.isHost()  room.react("🔥")  room.onReaction(fn)  room.setHostOnly(true)
//
// One listener is the host (the first in the room; the next one takes over when it leaves): its player is the
// reference. The host sends its state (position, playing, rate, item) on every change and every `heartbeat`; the others
// estimate the host's clock from round trips (NTP-like: the sample with the shortest round trip wins), work out where
// the host is now, and follow it: small drifts by nudging the playback rate (0.97–1.03× for a moment), more than
// `hardSeek` ms by seeking. Play, pause, seek and a new item from any listener go to the host and from there to
// everyone (unless the host turned on "only the host controls": then the others are pulled back). Listeners appear in
// the PresenceManager's peers; reactions are messages any listener can show (ListenTogether bursts them).
import { signal, computed, getOwner, onCleanup, untrack, type Accessor } from "../core/reactive.ts";
import { channel, type Channel } from "../channel/index.ts";
import { presence } from "../managers/presence/index.ts";
import { momentUrl } from "./index.ts";
import type { MediaItem, MediaPlayer } from "./types.ts";

/** What a message is. @tr Mesajın türü. */
export type SyncKind = "hello" | "bye" | "state" | "beat" | "ping" | "pong" | "cmd" | "react";

/** One message between listeners (every field but room / from / kind depends on the kind). @tr Dinleyiciler arasındaki bir mesaj. */
export interface SyncMessage {
  room: string;
  from: string;
  kind: SyncKind;
  name?: string | undefined;
  avatar?: string | undefined;
  /** state: the host's clock (ms) when `pos` was read. */
  at?: number | undefined;
  pos?: number | undefined;
  playing?: boolean | undefined;
  rate?: number | undefined;
  item?: SyncItem | null | undefined;
  hostOnly?: boolean | undefined;
  /** state: a host claim counter (a newer claim wins; a tie goes to the smaller id). */
  epoch?: number | undefined;
  /** ping / pong: who it is for, its number, the sender's and the host's clocks. */
  to?: string | undefined;
  n?: number | undefined;
  t0?: number | undefined;
  t1?: number | undefined;
  /** cmd: what a listener did. */
  action?: "play" | "pause" | "seek" | "item" | undefined;
  /** react: the emoji. */
  emoji?: string | undefined;
  /** beat: how far this listener is from the host (ms). */
  drift?: number | undefined;
}

/** The part of a MediaItem that travels (no parsed tracks). @tr Yolculuk eden MediaItem parçası. */
export type SyncItem = Pick<MediaItem, "id" | "src" | "title" | "artist" | "album" | "cover" | "duration">;

/** A way to reach the other listeners: send and listen. @tr Diğer dinleyicilere ulaşma yolu: gönder ve dinle. */
export interface SyncTransport {
  send(msg: SyncMessage): void;
  /** Listen; returns the function that stops listening. */
  listen(fn: (msg: SyncMessage) => void): () => void;
  close?(): void;
}

/** One person in the room. @tr Odadaki bir kişi. */
export interface SyncListener {
  id: string;
  name: string;
  avatar?: string | undefined;
  host: boolean;
  /** This listener (you). */
  me: boolean;
  /** Last reported distance from the host (ms; + ahead). */
  drift: number;
}

/** "alone", "host" (you are the reference), "syncing" (catching up), "in-sync" or "drifting". @tr Eşzamanlama durumu. */
export type SyncStatus = "alone" | "host" | "syncing" | "in-sync" | "drifting";

/** A reaction someone sent. @tr Birinin gönderdiği tepki. */
export interface SyncReaction { emoji: string; from: string; name: string; me: boolean }

/** Options of listenTogether(). @tr listenTogether() seçenekleri. */
export interface ListenTogetherOptions {
  /** Room name: everyone with the same name listens together. @tr Oda adı: aynı adı kullanan herkes birlikte dinler. */
  room: string;
  /** A march/channel channel, a WebSocket URL (march/net) or your own `{ send, listen }`; default: a crossTab channel (the other tabs of this site). @tr Bir march/channel kanalı, bir WebSocket adresi (march/net) ya da kendi `{ send, listen }` nesneniz; varsayılan: sekmeler arası kanal. */
  transport?: Channel<SyncMessage> | SyncTransport | string | undefined;
  /** Your id (default: random). @tr Kimliğiniz (varsayılan: rastgele). */
  id?: string | undefined;
  /** Your name shown to the others. @tr Diğerlerine görünen adınız. */
  name?: string | undefined;
  /** Your picture (URL). @tr Resminiz (URL). */
  avatar?: string | undefined;
  /** Claim the host role when joining. @tr Katılırken ev sahipliğini al. */
  host?: boolean | undefined;
  /** Start with "only the host controls" (when you are the host). @tr "Yalnız ev sahibi yönetir" ile başla. */
  hostOnly?: boolean | undefined;
  /** In sync below this drift (ms, default 40). @tr Bu kaymanın altında eşzamanlı (ms, varsayılan 40). */
  tolerance?: number | undefined;
  /** Seek instead of nudging the rate above this drift (ms, default 300). @tr Bu kaymanın üstünde hız yerine atla (ms, varsayılan 300). */
  hardSeek?: number | undefined;
  /** Largest rate nudge (default 0.03: 0.97–1.03×). @tr En büyük hız dürtmesi (varsayılan 0.03). */
  nudge?: number | undefined;
  /** ms between state / presence messages (default 1000). @tr Durum / varlık mesajları arası ms (varsayılan 1000). */
  heartbeat?: number | undefined;
  /** Show the listeners in the PresenceManager's peers (default true). @tr Dinleyicileri PresenceManager eşlerinde göster (varsayılan true). */
  presence?: boolean | undefined;
  /** The clock (ms; tests). @tr Saat (ms; testler). */
  now?: (() => number) | undefined;
}

/** What listenTogether() returns. @tr listenTogether() dönüşü. */
export interface ListenTogether {
  readonly id: string;
  readonly room: string;
  /** Everyone in the room, you first. @tr Odadaki herkes, önce siz. */
  readonly listeners: Accessor<SyncListener[]>;
  readonly hostId: Accessor<string | null>;
  readonly isHost: Accessor<boolean>;
  readonly hostOnly: Accessor<boolean>;
  /** You may play / pause / seek for everyone. @tr Herkes için oynatıp durdurabilirsiniz. */
  readonly canControl: Accessor<boolean>;
  readonly status: Accessor<SyncStatus>;
  /** Your distance from the host (ms; + ahead). @tr Ev sahibinden uzaklığınız (ms). */
  readonly drift: Accessor<number>;
  /** Your clock minus the host's (ms). @tr Saatinizle ev sahibininki arasındaki fark (ms). */
  readonly offset: Accessor<number>;
  /** Shortest round trip seen (ms). @tr Görülen en kısa gidiş-dönüş (ms). */
  readonly rtt: Accessor<number>;
  /** The browser refused to start playing without a tap: call `player.play()` from a click. @tr Tarayıcı dokunuşsuz çalmayı reddetti. */
  readonly blocked: Accessor<boolean>;
  setHostOnly(on: boolean): void;
  claimHost(): void;
  react(emoji: string): void;
  onReaction(fn: (r: SyncReaction) => void): () => void;
  /** A link that joins this room (`?listen=room`), at `sec` when given. @tr Bu odaya katılan bağlantı. */
  inviteUrl(base?: string, sec?: number): string;
  /** Check and correct now (it also runs by itself). @tr Şimdi denetle ve düzelt. */
  resync(): void;
  dispose(): void;
}

const ROOM_PARAM = "listen";
let shared: Channel<SyncMessage> | null = null;
const defaultChannel = (): Channel<SyncMessage> => (shared ??= channel<SyncMessage>("march.av.sync", { crossTab: true }));

/** The room in a link made by `inviteUrl` (`?listen=…`), or null. @tr Bağlantıdaki oda adı ya da null. */
export function roomFromUrl(url: string = globalThis.location?.href ?? ""): string | null {
  const m = /[?&]listen=([^&#]+)/.exec(url);
  return m ? decodeURIComponent(m[1] as string) : null;
}

const isChannel = (x: unknown): x is Channel<SyncMessage> => !!x && typeof (x as Channel<SyncMessage>).emit === "function" && typeof (x as Channel<SyncMessage>).on === "function";

// a WebSocket room: subscribe to the topic "av.sync:<room>"; send { type: "publish", topic, data }; the server relays
// data to the topic's subscribers as { topic, data }. march/net is loaded only when a URL is given.
function wsTransport(url: string, room: string): SyncTransport {
  const topic = `av.sync:${room}`;
  const fns = new Set<(m: SyncMessage) => void>();
  const outbox: SyncMessage[] = [];
  let sock: { send(m: unknown): void; subscribe(t: string, fn: (m: unknown) => void): () => void; close(): void } | null = null;
  let closed = false;
  void import("../net/ws.ts").then(({ socket }) => {
    if (closed) return;
    const s = socket(url) as unknown as NonNullable<typeof sock>;
    sock = s;
    s.subscribe(topic, (m) => { const d = (m as { data?: SyncMessage }).data; if (d) for (const fn of fns) fn(d); });
    for (const m of outbox.splice(0)) s.send({ type: "publish", topic, data: m });
  });
  return {
    send: (m) => { if (sock) sock.send({ type: "publish", topic, data: m }); else outbox.push(m); },
    listen: (fn) => { fns.add(fn); return () => fns.delete(fn); },
    close: () => { closed = true; sock?.close(); },
  };
}

function toTransport(t: ListenTogetherOptions["transport"], room: string): SyncTransport {
  if (typeof t === "string") return wsTransport(t, room);
  const ch = t == null ? defaultChannel() : isChannel(t) ? t : null;
  if (!ch) return t as SyncTransport;
  return { send: (m) => ch.emit(m), listen: (fn) => ch.on((m) => fn(m), { replay: false }) };
}

const liteItem = (it: MediaItem | null): SyncItem | null => {
  if (!it) return null;
  const o: SyncItem = { src: it.src };
  for (const k of ["id", "title", "artist", "album", "cover", "duration"] as const) if (it[k] != null) (o as Record<string, unknown>)[k] = it[k];
  return o;
};
const keyOf = (it: { id?: string | undefined; src?: string } | null | undefined): string => (it ? it.id ?? it.src ?? "" : "");

/**
 * Listen together: keep `player` in step with everyone in `room`. Ends with the owner (component) or `dispose()`.
 * @tr Birlikte dinle: `player`'ı odadaki herkesle aynı anda tutar.
 */
export function listenTogether(player: MediaPlayer, opts: ListenTogetherOptions): ListenTogether {
  const room = opts.room;
  const me = opts.id ?? globalThis.crypto?.randomUUID?.() ?? `l-${Math.random().toString(36).slice(2, 10)}`;
  const name = opts.name ?? "";
  const tolerance = opts.tolerance ?? 40, hardSeek = opts.hardSeek ?? 300, nudge = Math.max(0, opts.nudge ?? 0.03);
  const beatMs = Math.max(20, opts.heartbeat ?? 1000);
  const now = opts.now ?? ((): number => (globalThis.performance ? performance.timeOrigin + performance.now() : Date.now()));
  const tr = toTransport(opts.transport, room);
  const pres = opts.presence === false ? null : presence();

  interface Peer { id: string; name: string; avatar?: string | undefined; drift: number; seen: number }
  const peers = signal<Record<string, Peer>>({}, { name: "sync.peers" });
  const hostId = signal<string | null>(null, { name: "sync.host" });
  const hostOnly = signal(!!opts.hostOnly);
  const drift = signal(0), offset = signal(0), rtt = signal(0), blocked = signal(false);
  const synced = signal(false); // a state from the host has arrived
  const isHost = computed(() => hostId() === me);
  const canControl = computed(() => isHost() || !hostOnly());
  const listeners = computed<SyncListener[]>(() => {
    const h = hostId();
    const others = Object.values(peers()).sort((a, b) => (a.id < b.id ? -1 : 1));
    return [{ id: me, name, avatar: opts.avatar, host: h === me, me: true, drift: drift() },
      ...others.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, host: h === p.id, me: false, drift: p.drift }))];
  });
  const status = computed<SyncStatus>(() => {
    if (!Object.keys(peers()).length) return "alone";
    if (isHost()) return "host";
    if (!synced()) return "syncing";
    const d = Math.abs(drift());
    return d > hardSeek ? "syncing" : d <= tolerance * 2 ? "in-sync" : "drifting";
  });

  let epoch = 0, seq = 0, ticks = 0, disposed = false;
  const joined = now();
  let last: { at: number; pos: number; playing: boolean; rate: number; item: SyncItem | null } | null = null;
  const samples: { rtt: number; off: number }[] = [];
  const reactFns = new Set<(r: SyncReaction) => void>();

  const send = (m: Omit<SyncMessage, "room" | "from">): void => {
    if (disposed) return;
    try { tr.send({ room, from: me, name, ...(opts.avatar ? { avatar: opts.avatar } : {}), ...m } as SyncMessage); } catch (e) { console.error(e); }
  };
  const stateMsg = (): Omit<SyncMessage, "room" | "from"> => ({
    kind: "state", at: now(), pos: untrack(player.time), playing: untrack(player.playing), rate: untrack(player.rate),
    item: liteItem(untrack(player.item)), hostOnly: untrack(hostOnly), epoch,
  });
  const broadcast = (): void => { if (untrack(isHost)) send(stateMsg()); };

  const seen = (m: SyncMessage): void => {
    if (m.from === me) return;
    const p = untrack(peers)[m.from];
    const next: Peer = { id: m.from, name: m.name ?? p?.name ?? "", avatar: m.avatar ?? p?.avatar, drift: m.drift ?? p?.drift ?? 0, seen: now() };
    if (p && p.name === next.name && p.avatar === next.avatar && p.drift === next.drift) { p.seen = next.seen; return; }
    peers.update((all) => ({ ...all, [m.from]: next }));
    if (pres && (!p || p.name !== next.name || p.avatar !== next.avatar)) pres.setPeer(`${room}:${m.from}`, "active", { name: next.name, avatar: next.avatar, room, listening: true });
  };
  const drop = (id: string): void => {
    peers.update((all) => { if (!all[id]) return all; const { [id]: _gone, ...rest } = all; return rest; });
    pres?.removePeer(`${room}:${id}`);
    if (untrack(hostId) === id) { hostId.set(null); synced.set(false); last = null; }
  };

  // where the host is now, in seconds
  const expected = (): number => {
    const s = last as NonNullable<typeof last>;
    const hostNow = now() - untrack(offset);
    const p = s.pos + (s.playing ? ((hostNow - s.at) / 1000) * s.rate : 0);
    const d = untrack(player.duration);
    return Math.max(0, d ? Math.min(d, p) : p);
  };
  let applying = 0; // our own play / pause / seek / load in progress: their events are not user actions
  const quietly = (fn: () => unknown): void => { applying++; try { void fn(); } finally { applying--; } };
  const startPlaying = async (): Promise<void> => {
    applying++;
    try { await player.play(); } finally { applying--; }
    blocked.set(!!last?.playing && !untrack(player.playing));
  };

  const correct = (): void => {
    if (untrack(isHost) || !last) return;
    const s = last;
    if (s.playing !== untrack(player.playing)) {
      if (s.playing) void startPlaying(); else quietly(() => player.pause());
    }
    const exp = expected();
    const d = (untrack(player.time) - exp) * 1000;
    if (Math.abs(d) > hardSeek || (!s.playing && Math.abs(d) > tolerance)) {
      quietly(() => player.seek(exp));
      drift.set(0);
      if (untrack(player.rate) !== s.rate) player.setRate(s.rate);
      return;
    }
    drift.set(Math.round(d));
    // correct the drift over about two seconds, within ±nudge of the host's rate
    const want = Math.abs(d) <= tolerance || !s.playing ? s.rate : s.rate * Math.min(1 + nudge, Math.max(1 - nudge, 1 - d / 2000));
    if (Math.abs(untrack(player.rate) - want) > 0.0005) player.setRate(want);
  };

  const onState = (m: SyncMessage): void => {
    const e = m.epoch ?? 0;
    const cur = untrack(hostId);
    // a claim wins when newer, or equal and from a smaller id; a state from the current host is always taken
    if (m.from !== cur) {
      if (cur && (e < epoch || (e === epoch && m.from > cur))) { if (untrack(isHost)) broadcast(); return; }
      hostId.set(m.from);
    }
    epoch = Math.max(epoch, e);
    hostOnly.set(!!m.hostOnly);
    last = { at: m.at ?? now(), pos: m.pos ?? 0, playing: !!m.playing, rate: m.rate ?? 1, item: m.item ?? null };
    if (last.item && keyOf(last.item) !== keyOf(untrack(player.item))) quietly(() => player.load(last!.item as MediaItem));
    synced.set(true);
    correct();
  };

  const onCmd = (m: SyncMessage): void => {
    if (!untrack(isHost) || untrack(hostOnly)) return;
    quietly(() => {
      if (m.action === "item" && m.item) player.load(m.item as MediaItem);
      if (m.pos != null && (m.action === "seek" || m.action === "item")) player.seek(m.pos);
      if (m.action === "play") { if (m.pos != null) player.seek(m.pos); return player.play(); }
      if (m.action === "pause") { player.pause(); if (m.pos != null) player.seek(m.pos); }
      return undefined;
    });
    broadcast();
  };

  const receive = (m: SyncMessage): void => {
    if (disposed || !m || m.room !== room || m.from === me) return;
    if (m.kind === "bye") { drop(m.from); return; }
    seen(m);
    switch (m.kind) {
      case "hello": if (untrack(isHost)) broadcast(); break;
      case "state": onState(m); break;
      case "cmd": onCmd(m); break;
      case "ping": if (m.to === me) send({ kind: "pong", to: m.from, n: m.n, t0: m.t0, t1: now() }); break;
      case "pong": {
        if (m.to !== me || m.t0 == null || m.t1 == null) break;
        const t2 = now(), r = t2 - m.t0;
        samples.push({ rtt: r, off: (m.t0 + t2) / 2 - m.t1 });
        if (samples.length > 8) samples.shift();
        const best = samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
        rtt.set(Math.round(best.rtt));
        offset.set(best.off);
        break;
      }
      case "react": { const r: SyncReaction = { emoji: m.emoji ?? "", from: m.from, name: m.name ?? "", me: false }; if (r.emoji) for (const fn of [...reactFns]) fn(r); break; }
      default: break;
    }
  };
  const offListen = tr.listen(receive);

  // the user's own play / pause / seek / item: to the host (or, as the host, to everyone); pulled back when not allowed
  const local = (action: NonNullable<SyncMessage["action"]>): void => {
    if (disposed || applying) return;
    if (untrack(isHost)) { broadcast(); return; }
    if (!last) return;
    if (action === "play" && last.playing) { blocked.set(false); return; }
    if (action === "pause" && !last.playing) return;
    if (action === "seek" && Math.abs(untrack(player.time) - expected()) * 1000 <= hardSeek) return;
    if (action === "item" && keyOf(untrack(player.item)) === keyOf(last.item)) return;
    if (!untrack(canControl)) { correct(); return; }
    send({ kind: "cmd", action, pos: untrack(player.time), ...(action === "item" ? { item: liteItem(untrack(player.item)) } : {}) });
  };
  const offs = [
    player.on("play", () => local("play")), player.on("pause", () => local("pause")),
    player.on("seeked", () => local("seek")), player.on("item", () => local("item")),
    player.on("ratechange", () => { if (untrack(isHost) && !applying) broadcast(); }),
  ];

  const claim = (): void => { epoch++; hostId.set(me); synced.set(true); last = null; player.setRate(untrack(player.rate)); broadcast(); };
  const step = (): void => {
    if (disposed) return;
    const t = now(), beat = ++ticks % 4 === 0;
    if (beat) for (const p of Object.values(untrack(peers))) if (t - p.seen > beatMs * 3.5) drop(p.id);
    const h = untrack(hostId);
    if (!h && t - joined >= beatMs / 2) {
      // nobody leads: the smallest id among the listeners takes over
      const ids = [me, ...Object.keys(untrack(peers))].sort();
      if (ids[0] === me) claim();
    }
    if (untrack(isHost)) { if (beat) broadcast(); return; }
    correct();
    if (beat && h) {
      send({ kind: "beat", drift: untrack(drift) });
      if (samples.length < 8 || ticks % 16 === 0) send({ kind: "ping", to: h, n: ticks, t0: now() });
    }
  };
  const timer = setInterval(step, beatMs / 4);

  send({ kind: "hello" });
  if (opts.host) claim();
  if (opts.hostOnly && opts.host) hostOnly.set(true);

  const handle: ListenTogether = {
    id: me, room, listeners, hostId, isHost, hostOnly, canControl, status, drift, offset, rtt, blocked,
    setHostOnly(on) { if (!untrack(isHost)) return; hostOnly.set(!!on); broadcast(); },
    claimHost: claim,
    react(emoji) {
      if (!emoji) return;
      send({ kind: "react", emoji });
      const r: SyncReaction = { emoji, from: me, name, me: true };
      for (const fn of [...reactFns]) fn(r);
    },
    onReaction(fn) { reactFns.add(fn); return () => reactFns.delete(fn); },
    inviteUrl(base = globalThis.location?.href ?? "", sec) {
      const [path, hash = ""] = base.split("#") as [string, string?];
      const clean = path.replace(/([?&])listen=[^&#]*&?/, "$1").replace(/[?&]$/, "");
      const url = `${clean}${clean.includes("?") ? "&" : "?"}${ROOM_PARAM}=${encodeURIComponent(room)}${hash && !/^t=/.test(hash) ? `#${hash}` : ""}`;
      return sec != null && sec > 0 ? momentUrl(url, sec) : url;
    },
    resync: step,
    dispose() {
      if (disposed) return;
      send({ kind: "bye" });
      disposed = true;
      clearInterval(timer);
      offListen();
      for (const off of offs) off();
      for (const id of Object.keys(untrack(peers))) pres?.removePeer(`${room}:${id}`);
      if (last && !untrack(isHost)) player.setRate(last.rate);
      reactFns.clear();
      tr.close?.();
    },
  };
  if (getOwner()) onCleanup(handle.dispose);
  return handle;
}
