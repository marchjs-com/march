// InviteMembers (march/account): invite teammates. E-mail addresses are typed or pasted as tokens (TagInput: a pasted
// list splits at commas, spaces and new lines; addresses that are not valid stay as red tokens and hold Send back), a
// role for the invite (ChoicePicker, the role's description under it), an optional personal message, the seats left
// ("2 of 5 seats left": more addresses than seats disables Send and says why), Send (a hook) with a result per address
// (sent / already a member / failed), the pending invitations with how long ago they went out (an injected `now`) and
// Resend / Revoke (hooks), and an invite link to copy (CopyButton) with its expiry. UI only: every action is a hook;
// a returned promise shows a busy button and a rejection its message.
import "./invite-members.css";
import { signal, computed, untrack, effect } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { Field } from "../../../forms/field.ts";
import { TagInput } from "../../entry/tag-input/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Button } from "../../actions/button/index.ts";
import { CopyButton } from "../../actions/copy-button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { PlainListRow } from "../../data/list-row/core.ts";
import { PanelHeader } from "../../layout/panel-header/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { send as sendGlyph } from "../../../icons/glyphs/send.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import { x as xGlyph } from "../../../icons/glyphs/x.ts";
import { link as linkGlyph } from "../../../icons/glyphs/link.ts";
import type { IconProp } from "../../../icons/types.ts";
import type { Tone } from "../../../ui/display-base.ts";
import { hookState } from "../hook-state.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A role an invite can give. */
export interface InviteRole {
  /** The value sent with the invite ("admin"). */
  value: string;
  /** Its name ("Admin"). */
  label: string;
  /** What people with this role can do, shown under the picker. */
  hint?: string | undefined;
}
/** What Send hands to `onSend`. */
export interface InviteRequest {
  /** The valid addresses, lower-cased and trimmed. */
  emails: string[];
  /** The chosen role's value. */
  role: string;
  /** The personal message ("" when none). */
  message: string;
}
/** The answer for one address: "sent", "member" (already a member) or "failed" (with `error`). */
export interface InviteResult { email: string; status: "sent" | "member" | "failed"; error?: string | undefined }
/** An invitation that has not been accepted yet. */
export interface PendingInvite {
  /** Stable key. */
  id: string;
  /** Who it went to. */
  email: string;
  /** The role's value. */
  role?: string | undefined;
  /** When it was sent (Date, epoch ms or ISO text): "Sent 3 days ago". */
  sentAt: Date | number | string;
}
/** The shareable invite link. */
export interface InviteLink { url: string; expiresAt?: Date | number | string | undefined }

/** Own texts (each default is the translated built-in). */
export interface InviteMembersLabels {
  emails?: string | undefined;
  placeholder?: string | undefined;
  role?: string | undefined;
  message?: string | undefined;
  messagePlaceholder?: string | undefined;
  send?: string | undefined;
  /** "2 of 5 seats left" (`total` null when not given). */
  seats?: ((left: number, total: number | null) => string) | undefined;
  /** Why Send is off: no address yet. */
  needEmail?: string | undefined;
  /** Why Send is off: addresses that are not valid (the list). */
  invalid?: ((emails: string) => string) | undefined;
  /** Why Send is off: more addresses than seats. */
  overSeats?: ((count: number, left: number) => string) | undefined;
  /** The result words. */
  sent?: string | undefined;
  member?: string | undefined;
  failedResult?: string | undefined;
  /** Heading of the results. */
  results?: string | undefined;
  /** Heading of the pending list. */
  pending?: string | undefined;
  /** "Sent 3 days ago" (`when` is the relative time). */
  sentAgo?: ((when: string) => string) | undefined;
  /** The pending list when it is empty. */
  noPending?: string | undefined;
  resend?: string | undefined;
  revoke?: string | undefined;
  /** Heading of the link. */
  link?: string | undefined;
  /** "Expires in 7 days" (`when` is the relative time). */
  expires?: ((when: string) => string) | undefined;
  /** The new-link button. */
  resetLink?: string | undefined;
  /** The error when a hook fails without a message. */
  failed?: string | undefined;
}

/** How the results come in: "rise" (default), "fade", "pop", "none" / false, or your own `(el) => playback`. */
export type InviteMembersMotion = "rise" | "fade" | "pop" | "none" | false | ((el: HTMLElement) => Played | void);

export interface InviteMembersProps {
  /** Send the invites (hook): return a result per address (`{ email, status: "sent" | "member" | "failed", error }`) or nothing (all sent). @tr Davetleri gönderir (kanca): her adres için bir sonuç (`{ email, status: "sent" | "member" | "failed", error }`) ya da hiçbir şey (hepsi gönderildi) döndürür. */
  onSend: Handler<[request: InviteRequest]>;
  /** The roles to pick from (`{ value, label, hint }`; default Admin, Member, Guest). @tr Seçilebilen roller (`{ value, label, hint }`; varsayılan Yönetici, Üye, Konuk). */
  roles?: MaybeFn<readonly InviteRole[] | undefined>;
  /** The role picked at first (default "member", else the first). @tr Başta seçili rol (varsayılan "member", yoksa ilki). */
  defaultRole?: string | undefined;
  /** Seats still free (null / undefined: no limit shown). @tr Boştaki koltuklar (null / undefined: sınır gösterilmez). */
  seatsLeft?: MaybeFn<number | null | undefined>;
  /** All seats of the plan, for "2 of 5 seats left". @tr "5 koltuktan 2'si boş" için planın bütün koltukları. */
  seatsTotal?: MaybeFn<number | null | undefined>;
  /** The personal message field (default true). @tr Kişisel mesaj alanı (varsayılan true). */
  message?: boolean | undefined;
  /** Is this a valid address? `true` / `false`, or a text that says why not (default: a plain e-mail check). @tr Bu adres geçerli mi? `true` / `false` ya da nedenini söyleyen bir metin (varsayılan: basit bir e-posta denetimi). */
  validate?: ((email: string) => boolean | string) | undefined;
  /** The invitations not accepted yet; without it the list is not shown. @tr Henüz kabul edilmemiş davetler; verilmezse liste görünmez. */
  pending?: MaybeFn<readonly PendingInvite[] | undefined>;
  /** Resend one pending invitation (hook). @tr Bekleyen bir daveti yeniden gönderir (kanca). */
  onResend?: Handler<[invite: PendingInvite]> | undefined;
  /** Revoke one pending invitation (hook). @tr Bekleyen bir daveti geri alır (kanca). */
  onRevoke?: Handler<[invite: PendingInvite]> | undefined;
  /** "Now" for "Sent 3 days ago" and the link's expiry (default: the time it is drawn); a clock signal keeps them fresh. @tr "3 gün önce gönderildi" ve bağlantının süresi için "şimdi" (varsayılan: çizildiği an); bir saat sinyali onları güncel tutar. */
  now?: MaybeFn<Date | number | undefined>;
  /** The invite link to copy (`{ url, expiresAt }`). @tr Kopyalanacak davet bağlantısı (`{ url, expiresAt }`). */
  inviteLink?: MaybeFn<InviteLink | null | undefined>;
  /** Make a new invite link (hook): the old one stops working. @tr Yeni bir davet bağlantısı oluşturur (kanca): eskisi çalışmaz olur. */
  onResetLink?: Handler<[]> | undefined;
  /** Called after the addresses change. @tr Adresler değişince çağrılır. */
  onEmailsChange?: Handler<[emails: string[]]> | undefined;
  /** Draws a pending row's title yourself: `(invite) => node`. @tr Bekleyen bir satırın başlığını kendin çizersin: `(invite) => node`. */
  renderPending?: ((invite: PendingInvite) => unknown) | undefined;
  /** Icon of Send (false: none). @tr Gönder düğmesinin ikonu (false: yok). */
  sendIcon?: IconProp;
  /** Icon of Resend (false: none). @tr Yeniden gönder ikonu (false: yok). */
  resendIcon?: IconProp;
  /** Icon of Revoke (false: none). @tr Geri al ikonu (false: yok). */
  revokeIcon?: IconProp;
  /** Icon before the link (false: none). @tr Bağlantının önündeki ikon (false: yok). */
  linkIcon?: IconProp;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: InviteMembersLabels | undefined;
  /** How the results come in: "rise" (default), "fade", "pop", "none" / false, or `(el) => playback`. @tr Sonuçların gelişi: "rise" (varsayılan), "fade", "pop", "none" / false ya da `(el) => playback`. */
  motion?: MaybeFn<InviteMembersMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

// a plain shape check: one @, something before it, a dot in the domain, no spaces (the server decides the rest)
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DELIMITERS = [",", ";", " ", "\t", "\n"];

/**
 * Invite teammates by e-mail with a role: `<InviteMembers onSend={(r) => api.invite(r)} seatsLeft={2} seatsTotal={5}
 * pending={invites} onResend={…} onRevoke={…} inviteLink={{ url, expiresAt }} />`
 */
export function InviteMembers(props: InviteMembersProps): Element {
  const L = (): InviteMembersLabels => props.labels ?? {};
  const failed = (): string => L().failed ?? t`That did not work. Try again.`;
  const hooks = hookState(failed);
  const roles = computed((): readonly InviteRole[] => val(props.roles) ?? [
    { value: "admin", label: t`Admin`, hint: t`Manages members, billing and every setting.` },
    { value: "member", label: t`Member`, hint: t`Creates and edits the work of the team.` },
    { value: "guest", label: t`Guest`, hint: t`Sees only what is shared with them.` },
  ]);
  const emails = signal<string[]>([]);
  const role = signal<string | null>(props.defaultRole ?? untrack(() => (roles().some((r) => r.value === "member") ? "member" : roles()[0]?.value ?? null)));
  const note = signal("");
  const results = signal<readonly InviteResult[]>([]);
  const reasonId = uid("m-invite-why");
  const now = (): number => { const n = val(props.now); return n == null ? drawnAt : typeof n === "number" ? n : n.getTime(); };
  const drawnAt = Date.now();
  const roleName = (v: string | undefined): string => roles().find((r) => r.value === v)?.label ?? v ?? "";

  // ---- validity, seats and why Send is off
  const check = (e: string): true | string => {
    const r = props.validate ? props.validate(e) : EMAIL.test(e);
    return r === true ? true : typeof r === "string" ? r : t`Not a valid e-mail address`;
  };
  const bad = computed(() => emails().filter((e) => check(e) !== true));
  const good = computed(() => emails().filter((e) => check(e) === true));
  const left = (): number | null => { const n = val(props.seatsLeft); return n == null ? null : Math.max(0, n); };
  const total = (): number | null => val(props.seatsTotal) ?? null;
  const reason = computed((): string | null => {
    if (!emails().length) return L().needEmail ?? t`Add at least one e-mail address`;
    if (bad().length) { const list = bad().join(", "); return L().invalid?.(list) ?? t`Fix or remove: ${list}`; }
    const n = good().length, s = left();
    if (s != null && n > s) return L().overSeats?.(n, s) ?? t`Not enough seats: ${n} to invite, ${s} left`;
    return null;
  });

  // ---- send
  let resultsBox: HTMLElement | undefined;
  const showResults = (): void => {
    const m = untrack(() => val(props.motion)) ?? "rise", el = resultsBox;
    if (!el || still(m)) return;
    if (typeof m === "function") { m(el); return; }
    const [from, to] = motionPreset(m === "pop" ? "pop" : m === "fade" ? "fade" : "rise");
    play(el, [from, to], { duration: 260, easing: "out", fill: "none" });
  };
  const send = async (): Promise<void> => {
    if (untrack(reason) || untrack(() => hooks.busy("send"))) return;
    const req: InviteRequest = { emails: untrack(good), role: untrack(role) ?? "", message: untrack(note).trim() };
    const r = await hooks.run("send", () => props.onSend(req));
    if (!r.ok) return;
    const got = Array.isArray(r.value) ? (r.value as InviteResult[]) : req.emails.map((email) => ({ email, status: "sent" as const }));
    results.set(got);
    // the sent ones and the members leave the field; failed ones stay to be tried again
    const done = new Set(got.filter((x) => x.status !== "failed").map((x) => x.email));
    setEmails(untrack(emails).filter((e) => !done.has(e)));
    if (!untrack(emails).length) note.set("");
    queueMicrotask(showResults);
  };
  const setEmails = (v: string[]): void => { emails.set(v); props.onEmailsChange?.(v); };

  // ---- parts: results and pending invitations are ListRow elements (PlainListRow) in a list
  const resultTone: Record<InviteResult["status"], Tone> = { sent: "success", member: "info", failed: "danger" };
  const resultWord = (x: InviteResult): string => x.status === "sent" ? L().sent ?? t`Sent` : x.status === "member" ? L().member ?? t`Already a member` : x.error ?? L().failedResult ?? t`Failed`;
  const resultsPart = (): unknown => {
    const list = results();
    if (!list.length) return null;
    return untrack(() => h("div", { class: "m-invite-results", role: "status", ref: (x: HTMLElement) => { resultsBox = x; } },
      h(PanelHeader, { size: "sm", titleAs: "h3", title: L().results ?? t`Results` }),
      h("ul", { class: "m-invite-list" }, list.map((x) => h(PlainListRow, {
        as: "li", size: "sm", class: cx("m-invite-result", `is-${x.status}`),
        lead: h(Avatar, { name: x.email, size: "xs", decorative: true }), title: x.email,
        trail: h(Badge, { tone: resultTone[x.status] }, resultWord(x)),
      })))));
  };
  const ago = (when: Date | number | string): string => String(applyPipe("relative", when, now()));
  const pendingRow = (inv: PendingInvite): unknown => h(PlainListRow, {
    as: "li", size: "sm", class: "m-invite-pending-row", align: "center",
    lead: h(Avatar, { name: inv.email, size: "sm", decorative: true }),
    title: props.renderPending ? () => props.renderPending!(inv) : inv.email,
    sub: () => {
      const err = hooks.error(`resend:${inv.id}`) ?? hooks.error(`revoke:${inv.id}`);
      if (err) return err;
      const when = ago(inv.sentAt), sent = L().sentAgo?.(when) ?? t`Sent ${when}`;
      return inv.role ? `${roleName(inv.role)} · ${sent}` : sent;
    },
    actions: h("span", { class: "m-invite-row-actions" },
      props.onResend ? h(Button, {
        size: "sm", variant: "ghost", class: "m-invite-resend", loading: () => hooks.busy(`resend:${inv.id}`),
        icon: ownIcon(props.resendIcon, refresh, "m-invite-icon"), onClick: () => { void hooks.run(`resend:${inv.id}`, () => props.onResend?.(inv)); },
        "aria-label": () => `${L().resend ?? t`Resend`}: ${inv.email}`,
      }, () => L().resend ?? t`Resend`) : null,
      props.onRevoke ? h(Button, {
        size: "sm", variant: "ghost", class: "m-invite-revoke", loading: () => hooks.busy(`revoke:${inv.id}`),
        icon: ownIcon(props.revokeIcon, xGlyph, "m-invite-icon"), onClick: () => { void hooks.run(`revoke:${inv.id}`, () => props.onRevoke?.(inv)); },
        "aria-label": () => `${L().revoke ?? t`Revoke`}: ${inv.email}`,
      }, () => L().revoke ?? t`Revoke`) : null),
  });
  const pendingPart = (): unknown => (props.pending === undefined ? null : h("section", { class: "m-invite-pending" },
    h(PanelHeader, { size: "sm", titleAs: "h3", title: L().pending ?? t`Pending invitations`, meta: () => { const n = val(props.pending)?.length ?? 0; return n ? h(Badge, { tone: "neutral" }, String(n)) : null; } }),
    () => {
      const list = val(props.pending) ?? [];
      return list.length
        ? h("ul", { class: "m-invite-list" }, untrack(() => list.map(pendingRow)))
        : h(Empty, { size: "sm", title: L().noPending ?? t`No pending invitations`, class: "m-invite-empty" });
    }));
  const linkPart = (): unknown => {
    const link = val(props.inviteLink);
    if (!link) return null;
    return untrack(() => h("section", { class: "m-invite-link" },
      h(PanelHeader, { size: "sm", titleAs: "h3", icon: ownIcon(props.linkIcon, linkGlyph, "m-invite-icon"), title: L().link ?? t`Invite link` }),
      h("div", { class: "m-invite-link-row" },
        h(TextInput, { class: "m-invite-link-url", value: link.url, readonly: true, ariaLabel: L().link ?? t`Invite link`, onFocus: (e: FocusEvent) => (e.target as HTMLInputElement).select?.() }),
        h(CopyButton, { text: link.url, icon: true }),
        props.onResetLink ? h(Button, { size: "sm", variant: "ghost", class: "m-invite-reset", loading: () => hooks.busy("link"), onClick: () => { void hooks.run("link", () => props.onResetLink?.()); } }, () => L().resetLink ?? t`New link`) : null),
      link.expiresAt != null ? h("p", { class: "m-invite-expires" }, () => { const when = String(applyPipe("relative", link.expiresAt, now())); return L().expires?.(when) ?? t`Expires ${when}`; }) : null,
      () => (hooks.error("link") ? h("p", { class: "m-invite-error", role: "alert" }, hooks.error("link")) : null)));
  };

  // the seats line: "2 of 5 seats left" with a thin bar of the used seats; the bar turns warn when the addresses do not fit
  const seatsPart = (): unknown => {
    const s = left();
    if (s == null) return null;
    const all = total();
    return untrack(() => h("div", { class: "m-invite-seats" },
      h("span", { class: "m-invite-seats-text" }, () => { const n = left() ?? 0; return L().seats?.(n, total()) ?? (total() != null ? t`${n} of ${total()} seats left` : t`Seats left: ${n}`); }),
      all ? h(Progress, { class: "m-invite-seats-bar", size: "sm", decorative: true, max: all, value: () => Math.min(all, all - (left() ?? 0) + good().length), tone: () => (good().length > (left() ?? 0) ? "warn" : "primary"), smooth: !still(untrack(() => val(props.motion))) }) : null));
  };

  // keep the role valid when the roles change
  effect(() => { const list = roles(), r = untrack(role); if (r != null && !list.some((x) => x.value === r)) role.set(list[0]?.value ?? null); });
  const roleHint = (): string | null => roles().find((r) => r.value === role())?.hint ?? null;

  return h("div", { class: () => cx("m-invite", val(props.class)), onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send(); } } },
    h(Field, { label: () => L().emails ?? t`E-mail addresses`, class: "m-invite-emails" },
      h(TagInput, {
        value: emails, onChange: (v: string[]) => { props.onEmailsChange?.(v); results.set([]); },
        delimiters: DELIMITERS, transform: (s: string) => s.trim().toLowerCase(), addOnBlur: true,
        placeholder: L().placeholder ?? t`name@company.com, …`,
        colorOf: (tag: string) => (check(tag) === true ? null : "danger"),
        renderTag: (tag: string) => (check(tag) === true ? tag : h("span", { class: "m-invite-bad" }, tag, h("span", { class: "m-sr-only" }, ` (${check(tag)})`))),
      })),
    h(Field, { label: () => L().role ?? t`Role`, group: true, class: "m-invite-role", help: () => roleHint() },
      h(ChoicePicker, { value: role, options: () => roles().map((r) => ({ value: r.value, label: r.label })), "aria-label": L().role ?? t`Role` })),
    props.message === false ? null : h(Field, { label: () => L().message ?? t`Personal message (optional)`, class: "m-invite-message" },
      h(Textarea, { value: note, rows: 2, autosize: true, placeholder: L().messagePlaceholder ?? t`Say why you are inviting them` })),
    h("div", { class: "m-invite-foot" },
      () => seatsPart(),
      h("p", { id: reasonId, class: () => cx("m-invite-why", (bad().length || (left() != null && good().length > (left() ?? 0))) && "is-warn"), "aria-live": "polite" }, () => (emails().length ? reason() ?? "" : "")),
      h(Button, {
        variant: "primary", class: "m-invite-send", loading: () => hooks.busy("send"), disabled: () => !!reason(),
        "aria-describedby": () => (reason() ? reasonId : null), icon: ownIcon(props.sendIcon, sendGlyph, "m-invite-icon"), onClick: () => { void send(); },
      }, () => L().send ?? t`Send invites`)),
    () => (hooks.error("send") ? h("p", { class: "m-invite-error", role: "alert" }, hooks.error("send")) : null),
    () => resultsPart(),
    () => linkPart(),
    pendingPart()) as Element;
}
