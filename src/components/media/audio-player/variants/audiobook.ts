// "audiobook": a long listen. The chapter list (the current one marked, a press jumps there), bookmarks with notes
// (dots on the Seekbar too; kept per book in local storage unless you bind them), the sleep timer — and when it has
// paused the book, the next play rewinds a few seconds so the listener finds the thread again — and the speed
// remembered per book.
import "./audiobook.css";
import { computed, effect, untrack, signal } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { val } from "../../../../ui/util.ts";
import { formatTime } from "../../../../av/time.ts";
import { persisted } from "../../../../managers/storage/index.ts";
import { announce } from "../../../../managers/announcer/index.ts";
import { glyph } from "../../../../ui/util.ts";
import type { Chapter } from "../../../../captions/model.ts";
import { ListRow } from "../../../data/list-row/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Button } from "../../../actions/button/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { Cover, Meta, SeekRow, Transport, Tools, bookmarkIcon, closeIcon, type Ctx } from "../shared.ts";
import type { AudioBookmark } from "../types.ts";

export function audiobook(ctx: Ctx): Element {
  const p = ctx.player, props = ctx.props;
  const book = computed(() => props.book ?? ctx.item()?.id ?? ctx.item()?.src ?? "book");

  // ---- speed per book
  const rates = persisted<Record<string, number>>("av.book-rate", {});
  effect(() => { const b = book(); untrack(() => { const r = rates()[b]; if (r && Math.abs(r - p.rate()) > 1e-3) p.setRate(r); }); });
  p.on("ratechange", () => { const b = untrack(book), r = untrack(p.rate); if (untrack(rates)[b] !== r) rates.set({ ...untrack(rates), [b]: r }); });

  // ---- bookmarks: bound, or kept per book
  const store = persisted<Record<string, AudioBookmark[]>>("av.book-marks", {});
  const bound = props.bookmarks !== undefined;
  const own = signal<AudioBookmark[]>([]);
  effect(() => { if (!bound) { const b = book(); own.set(untrack(store)[b] ?? []); } });
  const marks = computed<readonly AudioBookmark[]>(() => (bound ? val(props.bookmarks) ?? [] : own()));
  const write = (next: AudioBookmark[]): void => {
    if (bound) { props.setBookmarks?.(next); return; }
    own.set(next);
    store.set({ ...untrack(store), [untrack(book)]: next });
  };
  const add = (): void => {
    const time = Math.round(untrack(p.time) * 10) / 10;
    write([...untrack(marks), { time, note: "", id: `b${Date.now().toString(36)}` }].sort((a, b) => a.time - b.time));
  };

  // ---- the sleep timer paused it: rewind on the next play
  const back = props.rewind ?? 15;
  p.on("play", () => {
    if (!untrack(ctx.slept)) return;
    ctx.slept.set(false);
    if (back > 0) { p.skip(-back); announce(`${ctx.text("rewound")}: ${back} s`, { politeness: "polite" }); }
  });

  // ---- chapters
  const chapters = computed<Chapter[]>(() => ctx.item()?.chapters ?? p.chapters());
  const current = computed(() => { const now = p.time(); let i = -1; chapters().forEach((c, k) => { if (c.start <= now + 0.05) i = k; }); return i; });

  return h("div", { class: "m-ap-body m-ap-book-body" },
    h("div", { class: "m-ap-head" }, Cover(ctx, "m-ap-cover-book"),
      h("div", { class: "m-ap-grow" }, Meta(ctx),
        h("span", { class: "m-ap-book-chapter" }, () => chapters()[current()]?.title ?? ""))),
    SeekRow(ctx, { marks: () => marks().map((m) => ({ time: m.time, label: m.note || formatTime(m.time) })) }),
    Transport(ctx, { size: "lg", skip: true }),
    Tools(ctx),
    h("div", { class: "m-ap-book-panels" },
      () => (chapters().length ? h("section", { class: "m-ap-book-panel", "aria-label": ctx.text("chapters") },
        h("h3", { class: "m-ap-book-h" }, () => ctx.text("chapters")),
        h("div", { class: "m-ap-book-list", role: "list" }, chapters().map((c, k) => h(ListRow, {
          role: "listitem", size: "sm", title: c.title, trail: formatTime(c.start), active: () => current() === k,
          "aria-current": () => (current() === k ? "true" : null), onClick: () => { p.seek(c.start); },
        })))) : null),
      h("section", { class: "m-ap-book-panel", "aria-label": ctx.text("bookmarks") },
        h("div", { class: "m-ap-book-h-row" },
          h("h3", { class: "m-ap-book-h" }, () => ctx.text("bookmarks")),
          h(Button, { size: "sm", variant: "ghost", icon: bookmarkIcon, class: "m-ap-add-mark", onClick: add }, () => ctx.text("addBookmark"))),
        () => (marks().length === 0 ? h("p", { class: "m-ap-book-empty" }, () => ctx.text("noBookmarks"))
          : h("div", { class: "m-ap-book-list", role: "list" }, marks().map((m, k) => h("div", { class: "m-ap-mark", role: "listitem" },
            h(Button, { size: "sm", variant: "ghost", class: "m-ap-mark-time", icon: glyph(bookmarkIcon), onClick: () => p.seek(m.time) }, formatTime(m.time)),
            h(TextInput, {
              class: "m-ap-mark-note", value: m.note ?? "", ariaLabel: `${ctx.text("note")} ${formatTime(m.time)}`, placeholder: ctx.text("note"),
              onChange: (v: string) => write(untrack(marks).map((x, i) => (i === k ? { ...x, note: v } : x))),
            }),
            h(IconButton, { icon: closeIcon, size: "sm", class: "m-ap-mark-remove", label: `${ctx.text("removeBookmark")} ${formatTime(m.time)}`, onClick: () => write(untrack(marks).filter((_, i) => i !== k)) }))))))));
}
