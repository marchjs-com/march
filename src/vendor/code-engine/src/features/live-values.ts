// Live values (Ctrl+Alt+Enter): the JavaScript in the editor runs in a worker (away from the page,
// stopped after liveTimeout ms) and every line shows what happened there: the value given to a
// variable ("= 42", "×3 · son: 7" inside loops), console.log output ("› merhaba") and the error
// that stopped it ("✗ TypeError …"). Results stay on their lines while you edit (dimmed: they
// are from the last run); liveAuto runs again a moment after each change.
import { LineMarks } from '../state/line-marks.ts';
import type { Editor } from '../editor.ts';
import type { Change } from '../state/changes.ts';
import type { InlineWidget } from '../view/row.ts';

export type LineResult = { values: Record<string, { v: string, n: number }>, logs: string[], error?: string };
/** A message from the worker. */
type LiveMessage = { t: string, l: number, n: string, v: string };

const DECL = /^(\s*(?:export\s+)?(?:const|let|var)\s+)([A-Za-z_$][\w$]*)(\s*=.*;)(\s*(?:\/\/.*)?)$/;
const PRELUDE_LINES = 3;

/**
 * The code as the worker runs it: imports blanked, each one-line declaration followed (on the
 * same line, so line numbers stay) by a report of its value.
 */
export function instrument(code: string): string {
  return code.split('\n').map((l, i) => {
    if (/^\s*import\s.*from\s|^\s*import\s+['"]/.test(l)) return '';
    const m = DECL.exec(l);
    // Functions and classes are not values worth showing.
    if (!m || /^\s*=\s*(?:async\s+)?(?:function\b|class\b|\([^)]*\)\s*=>|[\w$]+\s*=>)/.test(m[3])) return l;
    return m[1] + m[2] + m[3] + `__v(${i},${JSON.stringify(m[2])},${m[2]});` + m[4];
  }).join('\n');
}

/** Worker source: helpers, then the user's code at line PRELUDE_LINES + 1. */
const PRELUDE = String.raw`const __fmt=(v,d=0)=>{try{if(typeof v==='string')return d?JSON.stringify(v.length>40?v.slice(0,40)+'…':v):(v.length>80?v.slice(0,80)+'…':v);if(typeof v==='function')return 'ƒ '+(v.name||'');if(typeof v==='bigint')return v+'n';if(v===null||typeof v!=='object')return String(v);if(v instanceof Error)return v.name+': '+v.message;if(Array.isArray(v))return d>1?'Array('+v.length+')':'['+v.slice(0,8).map(x=>__fmt(x,d+1)).join(', ')+(v.length>8?', …':'')+']';if(v instanceof Map)return 'Map('+v.size+')';if(v instanceof Set)return 'Set('+v.size+')';if(v instanceof Date)return v.toISOString();const k=Object.keys(v);return d>1?'{…}':'{'+k.slice(0,6).map(x=>x+': '+__fmt(v[x],d+1)).join(', ')+(k.length>6?', …':'')+'}'}catch(e){return '?'}};
const __line=()=>{const m=/live\.js:(\d+)/.exec((new Error().stack||'').split('\n').slice(3).join('\n'));return m?Number(m[1])-${PRELUDE_LINES + 2}:-1};const __v=(l,n,v)=>postMessage({t:'v',l,n,v:__fmt(v)});
for(const k of ['log','info','warn','error','debug'])console[k]=(...a)=>postMessage({t:'log',l:__line(),k,v:a.map(x=>__fmt(x)).join(' ')});
`;

export class LiveValues {
  ed: Editor;
  marks = new LineMarks<LineResult>();
  stale = false;
  worker: Worker | null = null;
  timer = 0;
  autoTimer = 0;
  off: () => void;
  constructor(ed: Editor) {
    this.ed = ed;
    const offs = [
      ed.on('beforeChange', (ch: Change[]) => { if (this.marks.size) this.marks.map(ch); }),
      ed.on('change', (c: { kind?: string }) => {
        if (c.kind === 'setValue') { this.clear(); return; }
        if (this.marks.size && !this.stale) { this.stale = true; this.ed.host.classList.add('ce-lv-stale'); }
        if (ed.options.liveAuto && ed.lang.name === 'javascript') { clearTimeout(this.autoTimer); this.autoTimer = window.setTimeout(() => this.run(), 700); }
      }),
    ];
    this.off = () => offs.forEach((f) => f());
  }
  dispose() { this.off(); this.stop(); clearTimeout(this.autoTimer); }
  stop() { clearTimeout(this.timer); this.worker?.terminate(); this.worker = null; }
  clear() { this.stop(); this.marks.clear(); this.stale = false; this.ed.host.classList.remove('ce-lv-stale'); this.refresh(); }
  refresh() { this.ed.layout.lineCache.clear(); this.ed.render(); }

  /** Runs the editor's text; resolves with the number of lines with a result. */
  run(): Promise<number> {
    const ed = this.ed;
    if (!ed.options.liveValues || ed.lang.name !== 'javascript') { ed.toast(ed.phrases.liveOnlyJs); return Promise.resolve(0); }
    this.stop();
    const code = PRELUDE + '(async()=>{\n' + instrument(ed.doc.text()) + '\n})().then(()=>postMessage({t:"done"}),e=>{const m=/live\\.js:(\\d+)/.exec(e&&e.stack||"");postMessage({t:"err",l:m?Number(m[1])-' + (PRELUDE_LINES + 2) + ':-1,v:__fmt(e)})});\n//# sourceURL=live.js';
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    const w = new Worker(url);
    URL.revokeObjectURL(url);
    this.worker = w;
    const res = new Map<number, LineResult>();
    const at = (l: number) => { let r = res.get(l); if (!r) { r = { values: {}, logs: [] }; res.set(l, r); } return r; };
    const docAtRun = ed.doc;
    return new Promise<number>((resolve) => {
      const finish = (note: string) => {
        this.stop();
        if (ed.doc !== docAtRun && note !== 'done') { /* edited meanwhile: positions still map */ }
        const lc = ed.doc.lineCount;
        this.marks.set([...res].filter(([l]) => l >= 0 && l < lc).map(([l, value]) => ({ pos: ed.doc.lineStart(l), assoc: 1, value })));
        this.stale = false;
        ed.host.classList.remove('ce-lv-stale');
        this.refresh();
        ed.emit('liveValues', { lines: res.size, note });
        if (note === 'timeout') ed.toast(ed.phrases.liveTimeout.replace('{ms}', String(ed.options.liveTimeout)), 'warn');
        resolve(res.size);
      };
      w.onmessage = (e: MessageEvent<LiveMessage>) => {
        const d = e.data;
        if (d.t === 'v') { const r = at(d.l), old = r.values[d.n]; r.values[d.n] = { v: d.v, n: (old?.n ?? 0) + 1 }; }
        else if (d.t === 'log') { const r = at(d.l); if (r.logs.length < 50) r.logs.push(d.v); }
        else if (d.t === 'err') { at(d.l < 0 ? 0 : d.l).error = d.v; finish('error'); }
        else if (d.t === 'done') finish('done');
      };
      w.onerror = (e) => { e.preventDefault(); at(Math.max(0, (e.lineno || PRELUDE_LINES + 2) - PRELUDE_LINES - 2)).error = e.message; finish('error'); };
      this.timer = window.setTimeout(() => finish('timeout'), ed.options.liveTimeout);
    });
  }

  /** End-of-line widgets of a line. */
  widgets(line: number, lineText: string): InlineWidget[] {
    if (!this.marks.size || !this.ed.options.liveValues) return [];
    const r = this.marks.get(this.ed.doc, line)?.[0]?.value;
    if (!r) return [];
    const parts: string[] = [];
    for (const [, x] of Object.entries(r.values)) parts.push(x.n > 1 ? `×${x.n} · ${x.v}` : `= ${x.v}`);
    if (r.logs.length) parts.push('› ' + r.logs[r.logs.length - 1] + (r.logs.length > 1 ? ` (${r.logs.length})` : ''));
    if (r.error) parts.push('✗ ' + r.error);
    const label = parts.join('   ');
    const shown = label.length > 80 ? label.slice(0, 79) + '…' : label;
    const title = [...Object.entries(r.values).map(([k, x]) => k + ' = ' + x.v), ...r.logs.map((l) => '› ' + l), ...(r.error ? ['✗ ' + r.error] : [])].join('\n');
    return [{ col: lineText.length, width: Math.ceil(this.ed.measurer.width(shown, '') * 0.86) + 28, cls: 'ce-lv' + (r.error ? ' ce-lv-err' : r.logs.length && !Object.keys(r.values).length ? ' ce-lv-log' : ''), data: { kind: 'live', label: shown, line }, title }];
  }
}

export const LIVE_CSS = `
.ce-lv::after{content:attr(data-label);position:absolute;left:10px;right:2px;top:2px;bottom:2px;display:flex;align-items:center;padding:0 6px;white-space:pre;overflow:hidden;
 border-radius:4px;font:11.5px var(--ce-font,monospace);color:#0b7a4b;background:rgba(16,163,105,.1);transition:opacity .2s}
.ce-lv-log::after{color:#4b5563;background:rgba(107,114,128,.12)}
.ce-lv-err::after{color:#cf222e;background:rgba(207,34,46,.1)}
.ce-lv-stale .ce-lv::after{opacity:.45}
`;
