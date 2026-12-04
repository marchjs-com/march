// march/capture/peer: guest cameras over WebRTC. A host (the studio) and guests exchange offers, answers and ICE
// candidates over any signalling transport you give (your WebSocket, march/channel, a server); `localSignal(room)`
// is a BroadcastChannel one for demos in two tabs of the same browser. No server of ours, no TURN of ours: pass
// `iceServers` for calls across networks.
//   const host = hostRoom(localSignal("studio-1"), { stream: programOut })   // guests see the program (optional)
//   host.guests()  // [{ id, name, stream, state }] reactive; host.kick(id)
//   const me = joinRoom(localSignal("studio-1"), { stream: camStream, name: "Ayşe" }); me.state() "connected"; me.leave()
import { signal, onCleanup, getOwner, type Accessor } from "../core/reactive.ts";

/** One signalling message. @tr Tek bir sinyalleşme iletisi. */
export interface SignalMessage { from: string; to?: string | undefined; type: "join" | "offer" | "answer" | "ice" | "leave" | "kick"; name?: string | undefined; sdp?: RTCSessionDescriptionInit | undefined; ice?: RTCIceCandidateInit | undefined }

/** A signalling transport: deliver messages to the other side. @tr Bir sinyalleşme taşıyıcısı: iletileri diğer tarafa ulaştırır. */
export interface SignalTransport {
  send(msg: SignalMessage): void;
  /** Subscribe; returns the unsubscribe. @tr Abone ol; aboneliği bırakmayı döndürür. */
  listen(fn: (msg: SignalMessage) => void): () => void;
  close?(): void;
}

/** A BroadcastChannel transport (same browser, other tabs): for demos and tests. @tr Bir BroadcastChannel taşıyıcısı (aynı tarayıcı, diğer sekmeler): demolar ve testler için. */
export function localSignal(room: string): SignalTransport {
  const BC = (globalThis as unknown as { BroadcastChannel?: typeof BroadcastChannel }).BroadcastChannel;
  const ch = BC ? new BC(`march-peer:${room}`) : null;
  return {
    send(m) { ch?.postMessage(m); },
    listen(fn) { const h = (e: MessageEvent) => fn(e.data as SignalMessage); ch?.addEventListener("message", h); return () => ch?.removeEventListener("message", h); },
    close() { ch?.close(); },
  };
}

/** Connection state of a guest. @tr Bir konuğun bağlantı durumu. */
export type PeerState = "connecting" | "connected" | "lost" | "left";

export interface Guest { id: string; name: string; stream: MediaStream | null; state: PeerState }

export interface PeerOptions {
  /** STUN / TURN servers (default none: same network only). @tr STUN / TURN sunucuları (varsayılan yok: yalnız aynı ağ). */
  iceServers?: RTCIceServer[] | undefined;
}

const newId = (): string => Math.random().toString(36).slice(2, 10);
const PC = (): typeof RTCPeerConnection | undefined => (globalThis as unknown as { RTCPeerConnection?: typeof RTCPeerConnection }).RTCPeerConnection;

function wire(pc: RTCPeerConnection, send: (m: Omit<SignalMessage, "from">) => void, to: string): void {
  pc.onicecandidate = (e) => { if (e.candidate) send({ to, type: "ice", ice: e.candidate.toJSON() }); };
}
const stateOf = (pc: RTCPeerConnection): PeerState => (pc.connectionState === "connected" ? "connected" : pc.connectionState === "failed" || pc.connectionState === "disconnected" ? "lost" : pc.connectionState === "closed" ? "left" : "connecting");

export interface HostRoom {
  readonly id: string;
  /** Guests and their streams (reactive). @tr Konuklar ve akışları (reaktif). */
  readonly guests: Accessor<readonly Guest[]>;
  readonly supported: boolean;
  /** Send a guest away. @tr Bir konuğu çıkar. */
  kick(id: string): void;
  close(): void;
}

/** The studio's side: accepts guests who join over `signal`. @tr Stüdyo tarafı: `signal` üzerinden katılan konukları kabul eder. */
export function hostRoom(sig: SignalTransport, opts: PeerOptions & { stream?: MediaStream | undefined } = {}): HostRoom {
  const id = newId(), guests = signal<readonly Guest[]>([]), pcs = new Map<string, RTCPeerConnection>();
  const send = (m: Omit<SignalMessage, "from">): void => sig.send({ ...m, from: id });
  const patch = (gid: string, p: Partial<Guest>): void => { guests.set(guests.peek().map((g) => (g.id === gid ? { ...g, ...p } : g))); };
  const drop = (gid: string): void => { pcs.get(gid)?.close(); pcs.delete(gid); guests.set(guests.peek().filter((g) => g.id !== gid)); };
  const off = sig.listen(async (m) => {
    if (m.from === id || (m.to && m.to !== id)) return;
    const R = PC();
    if (m.type === "join" && R && !pcs.has(m.from)) {
      const pc = new R({ iceServers: opts.iceServers ?? [] });
      pcs.set(m.from, pc);
      guests.set([...guests.peek(), { id: m.from, name: m.name ?? "", stream: null, state: "connecting" }]);
      wire(pc, send, m.from);
      pc.ontrack = (e) => patch(m.from, { stream: e.streams[0] ?? new MediaStream([e.track]) });
      pc.onconnectionstatechange = () => patch(m.from, { state: stateOf(pc) });
      if (opts.stream) for (const tr of opts.stream.getTracks()) pc.addTrack(tr, opts.stream);
      else { pc.addTransceiver("video", { direction: "recvonly" }); pc.addTransceiver("audio", { direction: "recvonly" }); }
      await pc.setLocalDescription(await pc.createOffer());
      send({ to: m.from, type: "offer", sdp: pc.localDescription!.toJSON() });
    } else if (m.type === "answer" && m.sdp) await pcs.get(m.from)?.setRemoteDescription(m.sdp);
    else if (m.type === "ice" && m.ice) await pcs.get(m.from)?.addIceCandidate(m.ice).catch(() => {});
    else if (m.type === "leave") drop(m.from);
  });
  const self: HostRoom = {
    id, guests, supported: !!PC(),
    kick(gid) { send({ to: gid, type: "kick" }); drop(gid); },
    close() { off(); for (const g of guests.peek()) send({ to: g.id, type: "kick" }); for (const gid of [...pcs.keys()]) drop(gid); },
  };
  if (getOwner()) onCleanup(() => self.close());
  return self;
}

export interface GuestRoom {
  readonly id: string;
  readonly state: Accessor<PeerState>;
  /** What the host sends back (the program), if anything. @tr Ev sahibinin geri gönderdiği (program), varsa. */
  readonly program: Accessor<MediaStream | null>;
  readonly supported: boolean;
  leave(): void;
}

/** A guest's side: sends `stream` to the host on `signal`. @tr Konuk tarafı: `stream`'i `signal` üzerinden ev sahibine gönderir. */
export function joinRoom(sig: SignalTransport, opts: PeerOptions & { stream: MediaStream; name?: string | undefined }): GuestRoom {
  const id = newId(), state = signal<PeerState>("connecting"), program = signal<MediaStream | null>(null);
  let pc: RTCPeerConnection | null = null;
  const send = (m: Omit<SignalMessage, "from">): void => sig.send({ ...m, from: id });
  const off = sig.listen(async (m) => {
    if (m.from === id || m.to !== id) return;
    const R = PC();
    if (m.type === "offer" && m.sdp && R) {
      pc?.close();
      pc = new R({ iceServers: opts.iceServers ?? [] });
      const p = pc;
      wire(p, send, m.from);
      p.ontrack = (e) => program.set(e.streams[0] ?? new MediaStream([e.track]));
      p.onconnectionstatechange = () => state.set(stateOf(p));
      await p.setRemoteDescription(m.sdp);
      for (const tr of opts.stream.getTracks()) p.addTrack(tr, opts.stream);
      await p.setLocalDescription(await p.createAnswer());
      send({ to: m.from, type: "answer", sdp: p.localDescription!.toJSON() });
    } else if (m.type === "ice" && m.ice) await pc?.addIceCandidate(m.ice).catch(() => {});
    else if (m.type === "kick") { pc?.close(); pc = null; state.set("left"); }
  });
  send({ type: "join", name: opts.name });
  const self: GuestRoom = {
    id, state, program, supported: !!PC(),
    leave() { send({ type: "leave" }); off(); pc?.close(); pc = null; state.set("left"); },
  };
  if (getOwner()) onCleanup(() => self.leave());
  return self;
}
