import type { Language } from './registry.ts';
export declare const tokenizePython: (text: string, state: string) => {
    tokens: import("./registry.ts").Token[];
    end: string;
};
export declare const python: Language;
