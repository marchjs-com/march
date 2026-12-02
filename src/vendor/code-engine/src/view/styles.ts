import { PANELS_CSS } from './panels.ts';
import { STICKY_CSS } from '../features/sticky.ts';
import { MINIMAP_CSS } from '../features/minimap.ts';
import { GHOST_CSS } from '../features/ghost.ts';
import { CHANGES_CSS } from '../features/changes.ts';
import { PEEK_CSS } from '../features/peek.ts';
import { MARKERS_CSS } from '../features/markers.ts';
import { MENU_CSS } from '../features/context-menu.ts';
import { CONFLICT_CSS } from '../features/conflicts.ts';
import { VIM_CSS } from '../input/vim.ts';
import { TOUCH_CSS } from '../input/touch.ts';
import { STATUS_CSS } from '../features/statusbar.ts';
import { COMPLEXITY_CSS } from '../features/complexity.ts';
import { MOTION_CSS } from '../features/motion.ts';
import { WORKSPACE_CSS } from '../features/workspace.ts';
import { GUARDS_CSS } from '../features/guards.ts';
import { CSV_CSS } from '../features/csv.ts';
import { MDPREVIEW_CSS } from '../features/markdown-preview.ts';
import { HEX_CSS } from '../features/hex-view.ts';
import { REMOTE_CSS } from '../features/remote.ts';
import { ANNOTATIONS_CSS } from '../features/annotations.ts';
import { TIMEMACHINE_CSS } from '../features/time-machine.ts';
import { TOUR_CSS } from '../features/tour.ts';
import { A11Y_CSS } from '../features/a11y.ts';
import { THEME_CSS } from '../features/theme.ts';
import { LINT_CSS } from '../features/lint.ts';
import { PLUGINS_CSS } from '../features/plugins.ts';
import { WSEARCH_CSS } from '../features/workspace-search.ts';
import { LIVE_CSS } from '../features/live-values.ts';
import { PROPS_CSS } from '../features/props-panel.ts';
import { PEN_CSS } from '../input/pen.ts';
import { DICTATION_CSS } from '../features/dictation.ts';
import { MERGE_CSS } from '../diff/merge-view.ts';
import { AI_CSS } from '../features/ai.ts';
import { CPREV_CSS } from '../features/component-preview.ts';
import { BLOCKS_CSS } from '../features/blocks.ts';
import { liveSheet } from '../march-csp.ts';
// Base styles. Colours are CSS variables (theme); animation strength is a
// host class (ce-anim-full / ce-anim-subtle / ce-anim-none) and always yields
// to prefers-reduced-motion.

export const CSS = `
.ce{position:relative;display:flex;overflow:hidden;font-family:var(--ce-font,Consolas,"Cascadia Mono","DejaVu Sans Mono","Courier New",monospace);
 font-size:var(--ce-font-size,14px);line-height:var(--ce-line-height,20px);font-variant-ligatures:none;font-kerning:none;letter-spacing:0;
 background:var(--ce-bg,#fff);color:var(--ce-fg,#222);user-select:none;-webkit-user-select:none;
 --ce-ease:cubic-bezier(.2,.7,.3,1)}
.ce *{box-sizing:content-box}
.ce-gutter{flex:none;position:relative;overflow:hidden;background:var(--ce-gutter-bg,#f6f6f6);color:var(--ce-gutter-fg,#999);cursor:default}
.ce-gutter-inner{position:absolute;left:0;right:0;top:0;will-change:transform}
.ce-ln{position:absolute;right:22px;height:var(--ce-line-height,20px);font-variant-numeric:tabular-nums;transition:color .15s}
.ce-ln.ce-active{color:var(--ce-gutter-active,#333)}
.ce-fold{position:absolute;right:4px;width:14px;height:var(--ce-line-height,20px);display:flex;align-items:center;justify-content:center;
 cursor:pointer;opacity:0;transition:opacity .15s,transform .18s var(--ce-ease);color:var(--ce-gutter-fg,#999)}
.ce-fold::before{content:"";width:5px;height:5px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-1px) rotate(45deg)}
.ce-fold.ce-closed{opacity:1;transform:rotate(-90deg);color:var(--ce-gutter-active,#333)}
.ce-gutter:hover .ce-fold{opacity:1}
.ce-fold:hover{color:var(--ce-accent,#2563eb)}
.ce-scroller{position:relative;flex:1;min-width:0;overflow-y:scroll;overflow-x:auto;cursor:text;scrollbar-width:thin}
.ce-sizer{position:relative;pointer-events:none}
.ce-layer{position:absolute}
.ce-back,.ce-text,.ce-front,.ce-flashes{position:absolute;left:0;top:0}
.ce-back>div,.ce-flashes>div{position:absolute;pointer-events:none}
.ce-row{position:absolute;left:0;white-space:pre;height:var(--ce-line-height,20px);line-height:var(--ce-line-height,20px);direction:ltr;unicode-bidi:isolate}
.ce-dir-rtl .ce-row{direction:rtl}
.ce-tab{display:inline-block;vertical-align:top;height:var(--ce-line-height,20px);overflow:hidden;position:relative;color:transparent}
.ce-ws-tabs .ce-tab::after,.ce-ws-all .ce-tab::after{content:"";position:absolute;left:3px;right:3px;top:50%;border-top:1px solid var(--ce-ws,rgba(0,0,0,.12))}
.ce-ws-dot{background:var(--ce-ws,rgba(0,0,0,.18));border-radius:50%}
.ce-widget{display:inline-block;vertical-align:top;height:var(--ce-line-height,20px);position:relative;color:transparent;overflow:hidden}
.ce-swatch{cursor:pointer}
.ce-swatch::after{content:"";position:absolute;left:2px;right:4px;top:50%;height:10px;margin-top:-5px;border-radius:3px;
 background:linear-gradient(var(--ce-swatch),var(--ce-swatch)),repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/6px 6px;
 box-shadow:0 0 0 1px var(--ce-swatch-border,rgba(0,0,0,.25));transition:transform .15s var(--ce-ease)}
.ce-swatch:hover::after{transform:scale(1.25)}
.ce-fold-ph{cursor:pointer}
.ce-tok-inv{font-size:.68em;font-family:system-ui,sans-serif;font-weight:600}
.ce-inv{display:inline-block;vertical-align:top;height:var(--ce-line-height,20px);position:relative;overflow:hidden;color:transparent}
.ce-inv::after{content:attr(data-label);position:absolute;left:1px;right:1px;top:3px;bottom:3px;display:flex;align-items:center;justify-content:center;border-radius:3px;
 font:600 .68em system-ui,sans-serif;color:var(--ce-inv-fg,#b45309);background:var(--ce-inv-bg,rgba(245,158,11,.16));box-shadow:inset 0 0 0 1px var(--ce-inv-border,rgba(217,119,6,.5))}
.ce-ruler{border-left:1px solid var(--ce-ruler,rgba(100,116,139,.18))}
.ce-toast{position:absolute;z-index:45;right:16px;bottom:16px;max-width:min(420px,80%);padding:8px 12px;border-radius:10px;font:13px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;
 background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);box-shadow:0 10px 30px rgba(0,0,0,.2),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));pointer-events:none}
.ce-toast[hidden]{display:none}
.ce-toast[data-kind=warn]{box-shadow:0 10px 30px rgba(0,0,0,.2),0 0 0 2px #f59e0b}
.ce-anim-full .ce-toast{animation:ce-up .18s var(--ce-ease)}
.ce-fold-inline{cursor:pointer}
.ce-fold-inline::after{content:attr(data-label);position:absolute;left:0;right:2px;top:2px;bottom:2px;display:flex;align-items:center;padding:0 3px;white-space:pre;overflow:hidden;
 border-radius:4px;background:var(--ce-fold-bg,rgba(37,99,235,.10));color:var(--ce-fg,#333);opacity:.8;font-style:inherit}
.ce-fold-inline:hover::after{opacity:1;box-shadow:inset 0 0 0 1px var(--ce-accent,#2563eb)}
.ce-truncated{cursor:pointer}
.ce-truncated::after{content:attr(data-label);position:absolute;left:4px;right:2px;top:2px;bottom:2px;display:flex;align-items:center;padding:0 6px;white-space:pre;overflow:hidden;
 border-radius:10px;font-size:.85em;font-family:system-ui,sans-serif;background:var(--ce-truncated-bg,rgba(128,128,128,.14));color:var(--ce-gutter-fg,#777)}
.ce-truncated:hover::after{color:var(--ce-fg,#333);box-shadow:inset 0 0 0 1px var(--ce-accent,#2563eb)}
.ce-dropgap::after{content:attr(data-label);position:absolute;left:2px;right:2px;top:2px;bottom:2px;display:flex;align-items:center;padding:0 4px;
 border:1px dashed var(--ce-accent,#2563eb);border-radius:4px;background:var(--ce-accent-soft,rgba(37,99,235,.10));color:var(--ce-fg,#222);
 opacity:.75;white-space:pre;overflow:hidden;font-style:normal}
.ce-anim-full .ce-dropgap::after{animation:ce-gap .14s var(--ce-ease)}
@keyframes ce-gap{from{transform:scaleX(.2);opacity:0}}
.ce-dragging .ce-scroller{cursor:grabbing}
.ce-dragghost{position:fixed;z-index:9999;pointer-events:none;max-width:480px;overflow:hidden;white-space:pre;padding:4px 8px;border-radius:8px;
 font:13px/1.4 var(--ce-font,Consolas,monospace);color:var(--ce-fg,#222);background:var(--ce-panel-bg,#fff);opacity:.9;
 box-shadow:0 8px 24px rgba(0,0,0,.22),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08))}
.ce-dragghost.ce-copy::before{content:"+";position:absolute;right:4px;top:2px;font:700 12px system-ui;color:var(--ce-accent,#2563eb)}
.ce-fold-ph::after{content:attr(data-label);position:absolute;left:3px;right:3px;top:3px;bottom:3px;display:flex;align-items:center;justify-content:center;
 border-radius:4px;background:var(--ce-fold-bg,rgba(37,99,235,.12));color:var(--ce-fold-fg,#2563eb);font-size:.8em;line-height:1}
.ce-anim-full .ce-fold-ph::after{animation:ce-pop .22s var(--ce-ease)}
.ce-tok-c{font-style:italic;color:var(--ce-comment,#6a737d)}
.ce-dim-comments .ce-tok-c{opacity:var(--ce-comment-dim,.4);transition:opacity .25s ease}
.ce-dim-comments .ce-tok-c.ce-reveal{opacity:1}
.ce-anim-none.ce-dim-comments .ce-tok-c{transition:none}
.ce-tok-s{color:var(--ce-string,#0a7d32)}
.ce-tok-k{color:var(--ce-keyword,#a626a4)}
.ce-tok-n{color:var(--ce-number,#b35900)}
.ce-tok-t{color:var(--ce-tag,#c0392b)}
.ce-tok-a{color:var(--ce-attr,#986801)}
.ce-tok-f{color:var(--ce-func,#2c5fd6)}
.ce-tok-y{color:var(--ce-type,#0f7c8c)}
.ce-tok-p{color:var(--ce-prop,#3b6cb4)}
.ce-tok-r{color:var(--ce-regex,#c2185b)}
.ce-row{transition:opacity .2s ease}
.ce-row.ce-dimmed{opacity:var(--ce-focus-dim,.3)}
.ce-anim-none .ce-row{transition:none}
.ce-zen{position:fixed!important;inset:0;z-index:2147483000;width:auto!important;height:auto!important;border-radius:0!important}
.ce-tok-pa{color:var(--ce-param,#9a5b13);font-style:italic}
.ce-tok-cn{color:var(--ce-const,#1a6fa0)}
.ce-tok-b1{color:var(--ce-bracket-1,#d97706)}
.ce-tok-b2{color:var(--ce-bracket-2,#c026d3)}
.ce-tok-b3{color:var(--ce-bracket-3,#2563eb)}
.ce-patched{background:var(--ce-patched,#8b5cf6);border-radius:2px}
.ce-sel{background:var(--ce-sel,rgba(56,120,255,.25));border-radius:2px}
.ce-anim-full .ce-sel,.ce-anim-subtle .ce-sel{animation:ce-fade .12s ease-out}
.ce:not(.ce-focused) .ce-sel{background:var(--ce-sel-blur,rgba(0,0,0,.10))}
.ce-curline{background:var(--ce-curline,rgba(0,0,0,.035))}
.ce-guide{border-left:1px solid var(--ce-guide,rgba(0,0,0,.08))}
.ce-guide.ce-active{border-left-color:var(--ce-guide-active,rgba(0,0,0,.25))}
.ce-occurrence{background:var(--ce-occurrence,rgba(250,204,21,.25));border-radius:2px}
.ce-match{background:var(--ce-match,rgba(250,160,40,.28));border-radius:2px}
.ce-match-current{background:var(--ce-match-current,rgba(250,120,20,.55));box-shadow:0 0 0 1px var(--ce-match-border,rgba(200,90,0,.8));border-radius:2px}
.ce-bracket{box-shadow:inset 0 0 0 1px var(--ce-bracket,rgba(0,0,0,.35));border-radius:2px}
.ce-anim-full .ce-bracket{animation:ce-pulse .35s var(--ce-ease)}
.ce-comp{border-bottom:2px solid var(--ce-caret,#2563eb)}
.ce-drop{background:var(--ce-caret,#2563eb);width:2px!important;opacity:.6}
.ce-flash{background:var(--ce-flash,rgba(37,99,235,.28));border-radius:2px;animation:ce-flash .7s ease-out forwards}
.ce-flash-line{background:var(--ce-flash,rgba(37,99,235,.22));animation:ce-flash 1s ease-out forwards}
.ce-anim-none .ce-flash,.ce-anim-none .ce-flash-line{display:none}
.ce-caret{position:absolute;left:0;top:0;width:var(--ce-caret-width,2px);background:var(--ce-caret,#2563eb);border-radius:1px;pointer-events:none;will-change:transform}
.ce-caret.ce-secondary{opacity:.75}
.ce-anim-full .ce-caret{transition:transform 90ms var(--ce-ease)}
.ce-anim-subtle .ce-caret{transition:transform 50ms linear}
.ce-caret-style-block .ce-caret{width:var(--ce-block-w,8px);opacity:.45}
.ce-caret-style-underline .ce-caret{height:2px!important;margin-top:calc(var(--ce-line-height,20px) - 2px);width:var(--ce-block-w,8px)}
.ce-anim-full .ce-caret.ce-born{animation:ce-pop .22s var(--ce-ease)}
.ce-blink-blink .ce-front.ce-blinking .ce-caret{animation:ce-blink 1.1s steps(1) .5s infinite}
.ce-blink-smooth .ce-front.ce-blinking .ce-caret{animation:ce-smooth 1.1s ease-in-out .5s infinite}
.ce-blink-phase .ce-front.ce-blinking .ce-caret{animation:ce-phase 1.3s ease-in-out .5s infinite}
.ce-blink-expand .ce-front.ce-blinking .ce-caret{animation:ce-expand 1.2s ease-in-out .5s infinite}
@keyframes ce-blink{50%{visibility:hidden}}
@keyframes ce-smooth{0%,20%{opacity:1}50%,70%{opacity:0}100%{opacity:1}}
@keyframes ce-phase{0%,100%{opacity:1}50%{opacity:.15}}
@keyframes ce-expand{0%,20%{transform:var(--ce-caret-pos) scaleY(1)}50%,70%{transform:var(--ce-caret-pos) scaleY(0)}100%{transform:var(--ce-caret-pos) scaleY(1)}}
@keyframes ce-pop{0%{transform:var(--ce-caret-pos,translate(0,0)) scale(.3);opacity:0}100%{transform:var(--ce-caret-pos,translate(0,0)) scale(1);opacity:1}}
@keyframes ce-fade{from{opacity:0}}
@keyframes ce-flash{from{opacity:1}to{opacity:0}}
@keyframes ce-pulse{0%{transform:scale(1.35);opacity:.2}100%{transform:scale(1);opacity:1}}
@keyframes ce-slide{from{transform:translateY(-8px);opacity:0}}
.ce:not(.ce-focused) .ce-caret{display:none}
.ce-input{position:absolute;left:0;top:0;width:1px;height:var(--ce-line-height,20px);padding:0;border:0;margin:0;outline:none;resize:none;
 opacity:0;overflow:hidden;white-space:pre;font:inherit;color:transparent;background:transparent;caret-color:transparent;z-index:-1;user-select:text;-webkit-user-select:text}
.ce-input.ce-input-menu{width:32px;height:32px;z-index:10}
.ce-measure{position:absolute;left:0;top:0;visibility:hidden;white-space:pre;pointer-events:none}
.ce-canvas{position:absolute;left:0;pointer-events:none}
.ce-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.ce-panel{position:absolute;top:6px;right:22px;z-index:5;display:flex;flex-wrap:wrap;gap:6px;align-items:center;max-width:calc(100% - 40px);
 padding:6px 8px;border-radius:10px;background:var(--ce-panel-bg,#fff);color:var(--ce-fg,#222);box-shadow:0 6px 24px rgba(0,0,0,.18),0 0 0 1px var(--ce-panel-border,rgba(0,0,0,.08));
 font:13px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;user-select:text;-webkit-user-select:text}
.ce-anim-full .ce-panel,.ce-anim-subtle .ce-panel{animation:ce-slide .18s var(--ce-ease)}
.ce-panel input[type=text]{width:180px;font:inherit;padding:4px 6px;border-radius:6px;border:1px solid var(--ce-panel-border,rgba(0,0,0,.15));background:var(--ce-bg,#fff);color:inherit;outline:none}
.ce-panel input[type=text]:focus{border-color:var(--ce-accent,#2563eb)}
.ce-panel input.ce-bad{border-color:var(--ce-bad,#dc2626)}
.ce-panel button{font:inherit;min-width:26px;height:26px;padding:0 6px;border-radius:6px;border:0;background:transparent;color:inherit;cursor:pointer}
.ce-panel button:hover{background:var(--ce-panel-hover,rgba(0,0,0,.06))}
.ce-panel button[aria-pressed=true]{background:var(--ce-accent-soft,rgba(37,99,235,.15));color:var(--ce-accent,#2563eb)}
.ce-panel .ce-count{min-width:56px;color:var(--ce-gutter-fg,#888);font-variant-numeric:tabular-nums}
.ce-panel .ce-row2{display:flex;gap:6px;align-items:center;flex-basis:100%}
.ce-panel[hidden],.ce-panel [hidden]{display:none!important}
.ce.ce-focused{box-shadow:inset 0 0 0 var(--ce-focus-ring-width,0) var(--ce-focus-ring,#2563eb)}
@media (forced-colors:active){
 .ce-sel,.ce-match-current{background:Highlight!important;forced-color-adjust:none}
 .ce-caret{background:CanvasText!important;forced-color-adjust:none}
 .ce-curline{background:none!important;outline:1px solid CanvasText}
 .ce-dim-comments .ce-tok-c{opacity:1!important}
 .ce-guide{border-left-color:GrayText!important}
 .ce.ce-focused{outline:2px solid Highlight;outline-offset:-2px}
}
@media (prefers-reduced-motion:reduce){.ce .ce-caret{transition:none!important;animation:none!important}.ce *{animation-duration:0s!important}}
`;

let injected = false;
export function injectStyles() {
  if (injected || typeof document === 'undefined') return;
  injected = true;
  liveSheet(CSS + PANELS_CSS + STICKY_CSS + MINIMAP_CSS + GHOST_CSS + CHANGES_CSS + PEEK_CSS + MARKERS_CSS + MENU_CSS + CONFLICT_CSS + VIM_CSS + TOUCH_CSS + STATUS_CSS + COMPLEXITY_CSS + MOTION_CSS + WORKSPACE_CSS + GUARDS_CSS + CSV_CSS + MDPREVIEW_CSS + HEX_CSS + REMOTE_CSS + ANNOTATIONS_CSS + TIMEMACHINE_CSS + TOUR_CSS + A11Y_CSS + THEME_CSS + LINT_CSS + PLUGINS_CSS + WSEARCH_CSS + LIVE_CSS + PROPS_CSS + PEN_CSS + DICTATION_CSS + MERGE_CSS + AI_CSS + CPREV_CSS + BLOCKS_CSS);
}
