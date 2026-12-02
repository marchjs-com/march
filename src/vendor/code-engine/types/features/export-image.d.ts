import type { Editor } from '../editor.ts';
export declare function codeToSvg(ed: Editor): {
    svg: string;
    width: number;
    height: number;
};
export declare function exportSvg(ed: Editor): boolean;
export declare function exportPng(ed: Editor): boolean;
