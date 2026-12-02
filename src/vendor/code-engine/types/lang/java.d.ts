import type { Language } from './registry.ts';
export declare const tokenizeJava: (text: string, state: string) => {
    tokens: import("./registry.ts").Token[];
    end: string;
};
export declare const java: Language;
