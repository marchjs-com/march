export declare const defaultKeymap: Record<string, string>;
/** Canonical names for a key event (several candidates for layout-dependent symbols). */
export declare function keyNames(e: KeyboardEvent): string[];
export declare class Keymap {
    map: Map<string, string>;
    /** first halves of chords */
    prefixes: Set<string>;
    pending: string;
    pendingTime: number;
    constructor(overrides?: Record<string, string | null>);
    /** Binds a key (or a chord "Mod-k Mod-x") to a command; null removes it. */
    bind(key: string, command: string | null): void;
    /**
     * Command for a key event; "" when the event starts a chord; null when unbound.
     */
    resolve(e: KeyboardEvent): string | null;
}
