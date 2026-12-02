import type { Language } from './registry.ts';
export declare const tokenizePHP: (text: string, state: string) => {
    tokens: import("./registry.ts").Token[];
    end: string;
};
export declare const php: Language;
