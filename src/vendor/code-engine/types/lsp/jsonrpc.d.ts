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
    error?: {
        code?: number;
        message: string;
        data?: unknown;
    };
}
interface Pending {
    resolve: (v: unknown) => void;
    reject: (e: unknown) => void;
    method: string;
}
export declare class JsonRpc {
    transport: Transport;
    nextId: number;
    pending: Map<string | number, Pending>;
    notifications: Map<string, (params: unknown) => void>;
    requests: Map<string, (params: unknown) => unknown>;
    closed: boolean;
    trace: ((msg: unknown, dir: 'in' | 'out') => void) | null;
    constructor(transport: Transport);
    /** @param params the request parameters @param signal aborts the request (a cancel notification is sent) */
    request<R = unknown>(method: string, params: unknown, signal?: AbortSignal): Promise<R>;
    notify(method: string, params: unknown): void;
    /** Params arrive as JSON: the handler names their shape (P). */
    onNotification<P = unknown>(method: string, fn: (params: P) => void): void;
    onRequest<P = unknown>(method: string, fn: (params: P) => unknown): void;
    send(msg: unknown): void;
    receive(raw: unknown): Promise<void>;
    close(): void;
}
/** A Web Worker that speaks JSON messages (postMessage). */
export declare function workerTransport(worker: Worker): Transport;
/** A MessagePort (SharedWorker, iframe, extension…). */
export declare function messagePortTransport(port: MessagePort): Transport;
/**
 * A WebSocket to a language server bridge (one JSON message per frame, as
 * vscode-ws-jsonrpc and similar bridges do). Messages sent before the
 * socket opens are queued.
 */
export declare function webSocketTransport(urlOrSocket: string | WebSocket): Transport;
export {};
