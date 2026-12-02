import type { Editor } from '../editor.ts';
import type { CompletionSource } from './complete/sources.ts';
/** Variables set on :root / html by the page's own style sheets (cached for a few seconds). */
export declare function pageTokens(): Map<string, string>;
/** Tokens for an editor: the app's (themeTokens) first, then the page's. */
export declare function tokensFor(ed: Editor): Map<string, string>;
/** Completion after "var(--". */
export declare const tokenSource: CompletionSource;
/** F1 › "Tema token'ı ekle": all tokens, picked one goes in as var(--name). */
export declare function pickToken(ed: Editor): boolean;
