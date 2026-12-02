// JSON-RPC 2.0 over a message transport (LSP's wire protocol without the
// Content-Length framing, which browser transports do not need).

/** A JSON message channel (a worker, a port, a socket). */
export interface Transport {
  send: (msg: unknown) => void;
  onMessage: (cb: (msg: unknown) => void) => void;
  close: () => void;
}

/** A JSON-RPC 2.0 message as it travels (request, response or notification). */
export interface RpcMessage {
  jsonrpc?: string;
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { code?: number; message: string; data?: unknown };
}

interface Pending { resolve: (v: unknown) => void; reject: (e: unknown) => void; method: string }

export class JsonRpc {
  transport: Transport;
  nextId = 1;
  pending = new Map<number | string, Pending>();
  notifications = new Map<string, (params: unknown) => void>();
  requests = new Map<string, (params: unknown) => unknown>();
  closed = false;
  trace: ((msg: unknown, dir: 'in' | 'out') => void) | null = null;
  constructor(transport: Transport) {
    this.transport = transport;
    transport.onMessage((msg) => this.receive(msg));
  }
  /** @param params the request parameters @param signal aborts the request (a cancel notification is sent) */
  request<R = unknown>(method: string, params: unknown, signal?: AbortSignal): Promise<R> {
    if (this.closed) return Promise.reject(new Error('connection closed'));
    const id = this.nextId++;
    return new Promise<R>((resolve, reject) => {
      // The result is JSON from the other side: its shape is the caller's to name (R).
      this.pending.set(id, { resolve: (v) => resolve(v as R), reject, method });
      this.send({ jsonrpc: '2.0', id, method, params });
      signal?.addEventListener('abort', () => {
        if (!this.pending.has(id)) return;
        this.pending.delete(id);
        this.notify('$/cancelRequest', { id });
        reject(new DOMException('aborted', 'AbortError'));
      }, { once: true });
    });
  }
  notify(method: string, params: unknown) { if (!this.closed) this.send({ jsonrpc: '2.0', method, params }); }
  /** Params arrive as JSON: the handler names their shape (P). */
  onNotification<P = unknown>(method: string, fn: (params: P) => void) { this.notifications.set(method, (params) => fn(params as P)); }
  onRequest<P = unknown>(method: string, fn: (params: P) => unknown) { this.requests.set(method, (params) => fn(params as P)); }
  send(msg: unknown) { this.trace?.(msg, 'out'); this.transport.send(msg); }
  async receive(raw: unknown) {
    let msg: RpcMessage;
    if (typeof raw === 'string') { try { msg = JSON.parse(raw) as RpcMessage; } catch { return; } }
    else msg = raw as RpcMessage;
    this.trace?.(msg, 'in');
    if (msg.id !== undefined && msg.method === undefined) {
      const p = this.pending.get(msg.id);
      if (!p) return;
      this.pending.delete(msg.id);
      if (msg.error) p.reject(Object.assign(new Error(msg.error.message), { code: msg.error.code, data: msg.error.data }));
      else p.resolve(msg.result);
      return;
    }
    if (msg.id !== undefined) { // a request from the server
      const fn = this.requests.get(msg.method as string);
      try {
        const result = fn ? await fn(msg.params) : null;
        this.send({ jsonrpc: '2.0', id: msg.id, result: result ?? null });
      } catch (e) {
        this.send({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: String((e as Error).message ?? e) } });
      }
      return;
    }
    this.notifications.get(msg.method as string)?.(msg.params);
  }
  close() {
    this.closed = true;
    for (const p of this.pending.values()) p.reject(new Error('connection closed'));
    this.pending.clear();
    this.transport.close();
  }
}

/* ------------------------------------------------------------- transports */

/** A Web Worker that speaks JSON messages (postMessage). */
export function workerTransport(worker: Worker): Transport {
  return {
    send: (msg) => worker.postMessage(msg),
    onMessage: (cb) => worker.addEventListener('message', (e) => cb(e.data)),
    close: () => worker.terminate(),
  };
}

/** A MessagePort (SharedWorker, iframe, extension…). */
export function messagePortTransport(port: MessagePort): Transport {
  port.start?.();
  return {
    send: (msg) => port.postMessage(msg),
    onMessage: (cb) => port.addEventListener('message', (e) => cb(e.data)),
    close: () => port.close(),
  };
}

/**
 * A WebSocket to a language server bridge (one JSON message per frame, as
 * vscode-ws-jsonrpc and similar bridges do). Messages sent before the
 * socket opens are queued.
 */
export function webSocketTransport(urlOrSocket: string | WebSocket): Transport {
  const ws = typeof urlOrSocket === 'string' ? new WebSocket(urlOrSocket) : urlOrSocket;
  const queue: string[] = [];
  ws.addEventListener('open', () => { for (const m of queue.splice(0)) ws.send(m); });
  return {
    send: (msg) => { const s = JSON.stringify(msg); if (ws.readyState === WebSocket.OPEN) ws.send(s); else queue.push(s); },
    onMessage: (cb) => ws.addEventListener('message', (e) => cb(typeof e.data === 'string' ? e.data : '')),
    close: () => ws.close(),
  };
}
