import { lenAfter } from '../state/ot.ts';
import type { Editor } from '../editor.ts';
import type { ChangeSet } from '../state/ot.ts';
export type CollabRange = {
    anchor: number;
    head: number;
};
export type CollabCaret = {
    id: string;
    name: string;
    color?: string;
    ranges: CollabRange[];
    rev?: number;
};
/** A message between a client and the server (which fields are set depends on `t`). */
export type CollabMessage = {
    t: string;
    rev: number;
    text: string;
    carets?: CollabCaret[];
    id: string;
    cs: ChangeSet;
    client: string;
    ranges: CollabRange[];
    name: string;
    color?: string;
};
export type Transport = {
    send: (msg: Partial<CollabMessage>) => void;
    onMessage: (fn: (msg: CollabMessage) => void) => void;
    close?: () => void;
};
/** The authority: one document, a revision per edit. */
export declare class CollabServer {
    text: string;
    history: {
        cs: ChangeSet;
        client: string;
    }[];
    clients: Map<string, (msg: Partial<CollabMessage>) => void>;
    /** last caret of each client */
    carets: Map<string, CollabCaret>;
    constructor(text: string);
    get rev(): number;
    join(id: string, send: (msg: Partial<CollabMessage>) => void): void;
    leave(id: string): void;
    broadcast(msg: Partial<CollabMessage>, except?: string): void;
    receive(id: string, msg: CollabMessage): void;
}
/**
 * A client and the server in one page, messages delayed by ms (to see edits cross).
 */
export declare function localTransport(server: CollabServer, id: string, ms?: number): Transport;
/**
 * Connects an editor to a collaboration server. Returns a function that disconnects.
 */
export declare function connectCollab(ed: Editor, transport: Transport, me: {
    id: string;
    name: string;
    color?: string;
}): () => void;
/**
 * Moves the undo history over a change made by someone else (just applied to the editor): each
 * step is transformed so that undoing it still removes only what it did.
 */
export declare function rebaseHistory(ed: Editor, remote: ChangeSet): void;
export { lenAfter };
