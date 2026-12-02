// Hover previews for images (data: URIs, local paths, web addresses) and
// links. They are value types with a `hover` card instead of an editor.
import { registerValueType, matchAll } from './registry.ts';
import type { HoverContext } from './registry.ts';

/** What the helper returns for a link preview. */
export type LinkInfo = { image?: string, siteName?: string, title?: string, description?: string };
/** Matched value of the image type. */
export type ImageValue = { kind: 'data', mime: string, base64: boolean } | { kind: 'remote' | 'path' };
/** Matched value of the url type. */
export type UrlValue = { url: URL };

const IMG_EXT = 'png|jpe?g|gif|webp|svg|avif|ico|bmp';
// A data URI runs to the closing quote or parenthesis (unencoded SVG may contain spaces).
const dataRe = /data:image\/(png|jpeg|jpg|gif|webp|svg\+xml|avif|x-icon)(;base64)?,[^"'`)\n]+/g;
const pathRe = new RegExp(`(?:https?://[^\\s"'\`()<>]+?|\\.{0,2}/?[\\w@~.-]+(?:/[\\w@~.%-]+)*)\\.(?:${IMG_EXT})(?:\\?[^\\s"'\`()<>]*)?(?=["'\`)\\s]|$)`, 'gi');
/** Link previews by address (the helper is asked once per address). */
const cache = new Map<string, Promise<LinkInfo | null | undefined>>();
const urlRe = /\bhttps?:\/\/[^\s"'`<>()\]]+[^\s"'`<>()\].,;:!?]/g;

/** Image source for a matched text (relative paths against assetBase). */
function resolve(text: string, ctx: HoverContext<unknown>) {
  if (text.startsWith('data:')) return text;
  if (/^https?:/i.test(text)) return ctx.editor.options.previewRemote ? text : null;
  try { return new URL(text, ctx.editor.options.assetBase || location.href).href; } catch { return null; }
}

const size = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(2)} MB`);

registerValueType<ImageValue>({
  name: 'image', label: 'image', priority: 20, tokens: ['s', 'c', '', 'f', 'p'],
  find: (text) => {
    const out = matchAll<ImageValue>(dataRe, text, (m) => ({ kind: 'data', mime: 'image/' + m[1], base64: !!m[2] }));
    for (const f of matchAll<ImageValue>(pathRe, text, (m) => ({ kind: /^https?:/i.test(m[0]) ? 'remote' : 'path' }))) {
      if (!out.some((o) => o.from < f.to && f.from < o.to)) out.push(f);
    }
    return out;
  },
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui, phrases } = ctx;
    const src = resolve(ctx.text, ctx);
    const meta = ui.el('div', 'ce-vhint', []);
    const parts: string[] = [];
    if (ctx.value.kind === 'data') {
      const payload = ctx.text.slice(ctx.text.indexOf(',') + 1);
      const bytes = ctx.value.base64 ? Math.floor((payload.replace(/=+$/, '').length * 3) / 4) : decodeURIComponent(payload).length;
      parts.push(ctx.value.mime, size(bytes));
    } else parts.push(ctx.text.length > 60 ? '…' + ctx.text.slice(-58) : ctx.text);
    meta.textContent = parts.join(' · ');
    if (!src) return ui.el('div', '', [ui.el('div', 'ce-vhint', [phrases.remoteOff]), meta]);
    const img = ui.el('img', 'ce-vimg') as HTMLImageElement;
    img.alt = '';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('load', () => { meta.textContent = `${img.naturalWidth}×${img.naturalHeight} · ` + parts.join(' · '); ctx.reposition(); });
    img.addEventListener('error', () => { img.replaceWith(ui.el('div', 'ce-vhint', [phrases.imageFailed])); });
    img.src = src;
    return ui.el('div', 'ce-vimgwrap', [img, meta]);
  },
  link: (v, text) => (/^https?:/i.test(text) ? text : null),
});

registerValueType<UrlValue>({
  name: 'url', label: 'link', priority: 15, tokens: ['s', 'c'],
  find: (text) => matchAll<UrlValue>(urlRe, text, (m) => {
    try { return { url: new URL(m[0]) }; } catch { return null; }
  }),
  format: (v, prev) => prev.text,
  hover(ctx) {
    const { ui, phrases } = ctx;
    const u = ctx.value.url;
    const host = ui.el('div', 'ce-vbig', [u.hostname]);
    host.style.fontSize = '15px';
    const rest = u.pathname + u.search + u.hash;
    const parts: HTMLElement[] = [host, ui.el('div', 'ce-vpath', [rest.length > 80 ? rest.slice(0, 78) + '…' : rest])];
    if (u.protocol === 'http:') parts.push(ui.el('div', 'ce-vwarn', [phrases.insecure]));
    if (ctx.editor.options.previewRemote) {
      const fav = ui.el('img', 'ce-vfav') as HTMLImageElement;
      fav.referrerPolicy = 'no-referrer';
      fav.alt = '';
      fav.src = `${u.origin}/favicon.ico`;
      fav.addEventListener('error', () => fav.remove());
      host.prepend(fav);
    }
    const preview = ctx.editor.options.linkPreview;
    if (preview) {
      const box = ui.el('div', 'ce-lprev', [ui.el('div', 'ce-vhint', [phrases.linkLoading ?? '…'])]);
      parts.push(box);
      let p = cache.get(u.href);
      if (!p) { p = Promise.resolve().then(() => preview(u.href)).catch(() => null); cache.set(u.href, p); if (cache.size > 200) cache.delete(cache.keys().next().value as string); }
      p.then((info) => {
        if (!info) { box.remove(); ctx.reposition(); return; }
        const kids: HTMLElement[] = [];
        if (info.image && /^https?:/i.test(info.image)) {
          const img = ui.el('img', 'ce-lprev-img') as HTMLImageElement;
          img.referrerPolicy = 'no-referrer'; img.alt = ''; img.src = info.image;
          img.addEventListener('load', () => ctx.reposition());
          img.addEventListener('error', () => img.remove());
          kids.push(img);
        }
        if (info.siteName) kids.push(ui.el('div', 'ce-vhint', [info.siteName]));
        if (info.title) kids.push(ui.el('div', 'ce-lprev-title', [info.title]));
        if (info.description) kids.push(ui.el('div', 'ce-lprev-desc', [info.description.length > 180 ? info.description.slice(0, 179) + '…' : info.description]));
        box.replaceChildren(...kids);
        ctx.reposition();
      });
    }
    parts.push(ui.el('div', 'ce-vhint', [phrases.openLink]));
    return ui.el('div', '', parts);
  },
  link: (v) => v.url.href,
});
