import type { Language, Token } from './registry.ts';
/** Elements that never take a closing tag (no auto-close for these). */
export declare const VOID_ELEMENTS: string[];
/**
 * state:
 *   'h'               text
 *   'c'               inside <!-- -->
 *   't<q><name>'      inside a start tag; q is '-' or the open quote of a value
 *   'S<css state>'    inside <style>
 *   'J<js state>'     inside <script>
 */
export declare function tokenizeHTML(text: string, state: string): {
    tokens: Token[];
    end: string;
};
export declare const html: Language;
