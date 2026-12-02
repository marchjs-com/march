import type { Language } from './registry.ts';
export declare const tokenizeCSharp: (text: string, state: string) => {
    tokens: import("./registry.ts").Token[];
    end: string;
};
export declare const csharp: Language;
