// TermsAccept (march/account): scroll-to-accept terms. The terms sit in a scroll box (children, or text sections), a
// thin line above it shows how far they have been read, a "Scroll to the end" button takes the reader there, and
// Accept (or the "I have read and accept" checkbox) unlocks only once the end has been seen: a sentinel at the end of
// the text is watched with an IntersectionObserver, and the scroll position counts too, so keyboard scrolling (arrows,
// Page Down, End inside the focusable box) unlocks it as well as the wheel. The version and the date are shown,
// print / download are hooks, and accepting is announced and calls onAccept(version) (busy / error from its promise).
import "./terms-accept.css";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, setStyle, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import { checkCircle } from "../../../icons/glyphs/checkCircle.ts";
import { fileText } from "../../../icons/glyphs/fileText.ts";
import { download as downloadGlyph } from "../../../icons/glyphs/download.ts";
import type { IconProp } from "../../../icons/types.ts";
import { task, nowMs, msOf, dayText, swapIn, type Clock, type When, type PrivacyMotion } from "../privacy-kit.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One section of the terms. */
export interface TermsSection { title?: string | undefined; body: unknown }

/** Own texts (functions where a version or a date goes in). */
export interface TermsAcceptLabels {
  /** The region's name when there is no title (default "Terms"). */
  name?: string | undefined;
  /** The version line (default "Version 3.2"). */
  version?: ((version: string) => string) | undefined;
  /** The date line (default "Updated 1 Dec 2026"). */
  updated?: ((date: string) => string) | undefined;
  /** The scroll box's name (default "Terms text"). */
  text?: string | undefined;
  /** The reading line's name (default "Read"). */
  read?: string | undefined;
  /** The hint button (default "Scroll to the end"). */
  toEnd?: string | undefined;
  /** Why Accept is locked (default "Read to the end to accept."). */
  locked?: string | undefined;
  /** The accept button (default "Accept"). */
  accept?: string | undefined;
  /** The checkbox (default "I have read and accept the terms"). */
  checkbox?: string | undefined;
  /** The decline button (default "Decline"). */
  decline?: string | undefined;
  /** The print and download buttons (default "Print", "Download"). */
  print?: string | undefined;
  download?: string | undefined;
  /** The accepted note (default "Accepted on 15 Jun"). */
  accepted?: ((date: string) => string) | undefined;
  /** Said when accepted (default "Terms accepted"). */
  said?: string | undefined;
}

export interface TermsAcceptProps {
  /** The heading (a text or a node), also the region's name. @tr Başlık (metin ya da düğüm); bölgenin adı da olur. */
  title?: unknown;
  /** The terms as sections (`{ title, body }`), when there are no children. @tr Children yokken bölümler hâlinde koşullar (`{ title, body }`). */
  sections?: MaybeFn<readonly TermsSection[] | undefined>;
  /** The terms' content (any nodes). @tr Koşulların içeriği (herhangi düğümler). */
  children?: unknown;
  /** The version of the terms, shown and passed to onAccept. @tr Koşulların sürümü; gösterilir ve onAccept'e verilir. */
  version?: string | undefined;
  /** When the terms were last updated (Date, ms or ISO). @tr Koşulların son güncellendiği zaman (Date, ms ya da ISO). */
  updated?: When | undefined;
  /** "button" (default: an Accept button) or "checkbox" ("I have read and accept the terms", for a sign-up form). @tr "button" (varsayılan: Kabul et düğmesi) ya da "checkbox" ("Koşulları okudum ve kabul ediyorum"; kayıt formu için). */
  mode?: "button" | "checkbox" | undefined;
  /** Accept stays locked until the end was seen (default true). @tr Sona gelinene kadar kabul kilitli kalır (varsayılan true). */
  requireScroll?: MaybeFn<boolean | undefined>;
  /** Already accepted (shows the accepted note; in checkbox mode the box is ticked). @tr Önceden kabul edilmiş (kabul notunu gösterir; onay kutusu kipinde kutu işaretli). */
  accepted?: MaybeFn<boolean | undefined>;
  /** Called with the version when accepted; busy while its promise runs, its error is shown. @tr Kabul edilince sürümle çağrılır; sözü sürerken meşgul, hatası gösterilir. */
  onAccept?: ((version: string | undefined) => unknown) | undefined;
  /** Checkbox mode: called with false when the box is unticked again. @tr Onay kutusu kipi: kutu yeniden boşaltılınca false ile çağrılır. */
  onChange?: ((accepted: boolean) => unknown) | undefined;
  /** A Decline button (button mode). @tr Reddet düğmesi (düğme kipi). */
  onDecline?: (() => unknown) | undefined;
  /** A Print button that calls this. @tr Bunu çağıran Yazdır düğmesi. */
  onPrint?: (() => unknown) | undefined;
  /** A Download button that calls this (a PDF of the terms). @tr Bunu çağıran İndir düğmesi (koşulların PDF'i). */
  onDownload?: (() => unknown) | undefined;
  /** Height of the scroll box, a CSS length (default "18rem"). @tr Kaydırma kutusunun yüksekliği, CSS uzunluğu (varsayılan "18rem"). */
  height?: string | undefined;
  /** The clock (`() => Date | ms`, default the real time) of the accepted date. @tr Kabul tarihinin saati (`() => Date | ms`, varsayılan gerçek zaman). */
  now?: Clock | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TermsAcceptLabels | undefined;
  /** Own icons: `toEnd`, `accepted`, `print`, `download`; `false` hides one. @tr Kendi ikonların: `toEnd`, `accepted`, `print`, `download`; `false` gizler. */
  icons?: { toEnd?: IconProp; accepted?: IconProp; print?: IconProp; download?: IconProp } | undefined;
  /** The unlock and the accepted note: "rise" (default), "fade", "none" / false or `(el, state) => playback`; also whether "Scroll to the end" glides. @tr Kilit açılışı ve kabul notu: "rise" (varsayılan), "fade", "none" / false ya da `(el, state) => playback`; "Sona kaydır" kayarak mı gider, bu da. */
  motion?: MaybeFn<PrivacyMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/**
 * Scroll-to-accept terms: `<TermsAccept title="Terms of Service" version="3.2" updated="2026-12-01" onAccept={(v) => api.acceptTerms(v)}>…</TermsAccept>`
 */
export function TermsAccept(props: TermsAcceptProps): Element {
  const L = (): TermsAcceptLabels => props.labels ?? {};
  const now = (): number => nowMs(props.now);
  const reached = signal(false);
  // unlocked: the end was seen, or reading is not required (live)
  const seen = (): boolean => reached() || val(props.requireScroll) === false;
  const read = signal(0);
  const accepted = signal(!!untrack(() => val(props.accepted)));
  const acceptedAt = signal<number | null>(null);
  const said = signal("");
  const accepting = task();
  const ids = { title: uid("m-terms-title"), lock: uid("m-terms-lock") };
  const checkbox = props.mode === "checkbox";
  effect(() => { const a = val(props.accepted); if (a != null) untrack(() => accepted.set(!!a)); });

  // the reading line and the unlock: how far the box has been scrolled (the furthest point counts)
  const measure = (): void => {
    const room = box.scrollHeight - box.clientHeight;
    const frac = room > 1 ? Math.min(1, Math.max(0, box.scrollTop / room)) : 1;
    if (frac > read.peek()) read.set(frac);
    if (frac >= 0.99) reached.set(true);
  };
  const content = (): unknown => props.children ?? (val(props.sections) ?? []).map((s) => h("section", { class: "m-terms-section" }, s.title ? h("h4", null, s.title) : null, typeof s.body === "string" ? h("p", null, s.body) : s.body));
  const sentinel = h("span", { class: "m-terms-end", "aria-hidden": "true" }) as HTMLElement;
  const box = h("div", {
    class: "m-terms-box", tabindex: "0", role: "region", "aria-label": () => L().text ?? t`Terms text`, onScroll: measure,
  }, h("div", { class: "m-terms-text" }, content()), sentinel) as HTMLElement;
  if (props.height) setStyle(box, { "--m-terms-h": props.height });
  // the end of the text in view (wheel, keys, touch or a short text) unlocks
  whenVisible(sentinel, (on) => { if (on) { reached.set(true); read.set(1); } }, { root: box, threshold: 0.5 });

  const toEnd = (): void => {
    const smooth = !still(props.motion);
    if (typeof box.scrollTo === "function") box.scrollTo({ top: box.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    else box.scrollTop = box.scrollHeight;
    measure();
    box.focus({ preventScroll: true });
  };
  const accept = async (): Promise<void> => {
    if (!untrack(seen) || accepted.peek()) return;
    const r = await accepting.run(() => props.onAccept?.(props.version));
    if (!r.ok) return;
    accepted.set(true);
    acceptedAt.set(now());
    said.set(L().said ?? t`Terms accepted`);
    if (checkbox) props.onChange?.(true);
  };

  const meta = [props.version ? (L().version?.(props.version) ?? t`Version ${props.version}`) : null, props.updated != null ? (L().updated?.(dayText(msOf(props.updated))) ?? t`Updated ${dayText(msOf(props.updated))}`) : null].filter(Boolean).join(" · ");
  const tools = [
    props.onPrint ? h(IconButton, { size: "sm", label: () => L().print ?? t`Print`, icon: ownIcon(props.icons?.print, fileText, null), onClick: () => props.onPrint?.() }) : null,
    props.onDownload ? h(IconButton, { size: "sm", label: () => L().download ?? t`Download`, icon: ownIcon(props.icons?.download, downloadGlyph, null), onClick: () => props.onDownload?.() }) : null,
  ].filter(Boolean);

  // the end row: the hint while locked, then Accept / the checkbox, then the accepted note
  let foot!: HTMLElement;
  const acceptedNote = (): unknown => h("p", { class: "m-terms-done" }, ownIcon(props.icons?.accepted, checkCircle, "m-terms-done-icon"),
    h("span", null, () => { const at = acceptedAt(); return at == null ? (L().said ?? t`Terms accepted`) : L().accepted?.(dayText(at, now())) ?? t`Accepted on ${dayText(at, now())}`; }));
  const root = h("section", { class: () => cx("m-terms", seen() && "is-read", accepted() && "is-accepted", val(props.class)), "aria-labelledby": props.title != null ? ids.title : null, "aria-label": props.title != null ? null : () => L().name ?? t`Terms` },
    props.title != null || meta || tools.length ? h("div", { class: "m-terms-head" },
      h("div", { class: "m-terms-head-text" },
        props.title != null ? h("h3", { class: "m-terms-title", id: ids.title }, props.title) : null,
        meta ? h("span", { class: "m-terms-meta" }, meta) : null),
      tools.length ? h("div", { class: "m-terms-tools" }, tools) : null) : null,
    h(Progress, { class: "m-terms-read", variant: "line", size: "sm", value: () => Math.round(read() * 100), ariaLabel: () => L().read ?? t`Read`, smooth: true }),
    box,
    foot = h("div", { class: "m-terms-foot" },
      () => (seen() || accepted() ? null : h("div", { class: "m-terms-hint" },
        h("span", { id: ids.lock }, () => L().locked ?? t`Read to the end to accept.`),
        h(Button, { size: "sm", variant: "ghost", icon: ownIcon(props.icons?.toEnd, arrowDown, null), onClick: toEnd }, () => L().toEnd ?? t`Scroll to the end`))),
      () => accepting.error() && h(Alert, { tone: "danger" }, accepting.error()),
      checkbox
        ? h(Checkbox, {
          class: "m-terms-check", label: () => L().checkbox ?? t`I have read and accept the terms`, disabled: live(() => (!seen() && !accepted()) || accepting.busy()), value: live(() => accepted()),
          describedby: live(() => (seen() ? null : ids.lock)),
          onChange: (on: boolean) => { if (on) void accept(); else { accepted.set(false); acceptedAt.set(null); props.onChange?.(false); } },
        })
        : () => (accepted() ? acceptedNote() : h("div", { class: "m-terms-actions" },
          props.onDecline ? h(Button, { variant: "ghost", onClick: () => props.onDecline?.() }, () => L().decline ?? t`Decline`) : null,
          h(Button, { class: "m-terms-accept", variant: "primary", loading: () => accepting.busy(), disabled: () => !seen(), "aria-describedby": () => (seen() ? null : ids.lock), onClick: () => void accept() }, () => L().accept ?? t`Accept`))),
      h(LiveStatus, { visible: false, text: said })) as HTMLElement) as HTMLElement;

  // the unlock and the accepted note come in on the motion engine
  let was = { seen: untrack(seen), accepted: accepted.peek() };
  effect(() => {
    const s = seen(), a = accepted();
    untrack(() => {
      if (a && !was.accepted) { swapIn(foot.querySelector(".m-terms-done") ?? foot.querySelector(".m-terms-check"), props.motion, "accepted"); }
      else if (s && !was.seen) swapIn(foot.querySelector(".m-terms-actions") ?? foot.querySelector(".m-terms-check"), props.motion, "unlocked");
      was = { seen: s, accepted: a };
    });
  });
  return root;
}
