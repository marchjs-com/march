// ProfilePicker (march/video): the "Who's watching?" screen of a streaming app. Big rounded-square avatars in the
// profile's colour pop in one after another; a kids profile wears a playful multi-colour ring and a "Kids" tag; a locked
// profile asks for its PIN (CodeInput in a small Dialog) and a wrong code shakes and is announced. In manage mode every
// avatar shows a pencil and a press edits instead of picking. Arrows move across the avatars (one Tab stop), Enter picks;
// the picked one grows and the others fade before `onPick` (`motion={false}` or reduced motion: at once).
//
// READ prop profiles, onPick, onAdd, manage, onEdit, verifyPin, heading, labels, size, motion, class
// STATE active (roving stop), asking (profile waiting for its PIN), code, wrong, own manage (when not bound)
// COMPOSE Avatar, Button, Badge, Dialog, CodeInput, LiveStatus
// FOCUS roving                       [roving()]
// EMIT pick, add, edit ; WRITE manage
// ANIMATE pop-in stagger, pick grow / fade, wrong-PIN shake    [play()]
// RESPECT reduced-motion             [still(props.motion)]
// ARIA live wrong PIN                [LiveStatus] ; TRANSLATE text
import "./profile-picker.css";
import { h } from "../../../dom/h.ts";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, icon, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import { roving } from "../../../ui/focus.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Dialog } from "../../overlays/dialog/index.ts";
import { CodeInput } from "../../forms/code-input/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { lock as lockIcon } from "../../../icons/glyphs/lock.ts";
import { edit as editIcon } from "../../../icons/glyphs/edit.ts";
import { plus as plusIcon } from "../../../icons/glyphs/plus.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import type { Handler } from "../../../core/util.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One viewer profile. @tr Bir izleyici profili. */
export interface ViewerProfile {
  /** Stable id. @tr Kalıcı kimlik. */
  id: string;
  /** Shown under the avatar. @tr Avatarın altında gösterilir. */
  name: string;
  /** Picture URL (initials when missing). @tr Resim adresi (yoksa baş harfler). */
  avatar?: string | undefined;
  /** Theme colour of the avatar. @tr Avatarın tema rengi. */
  color?: ColorToken | undefined;
  /** A kids profile: multi-colour ring and a "Kids" tag. @tr Çocuk profili: çok renkli halka ve "Kids" etiketi. */
  kids?: boolean | undefined;
  /** Locked with a PIN (`verifyPin` checks it). @tr PIN ile kilitli (`verifyPin` denetler). */
  locked?: boolean | undefined;
  /** Highest age rating this profile may watch (shown in manage mode). @tr Bu profilin izleyebileceği en yüksek yaş sınırı (yönetim kipinde gösterilir). */
  maxRating?: string | undefined;
}

export interface ProfilePickerLabels {
  heading?: string; add?: string; manage?: string; done?: string; kids?: string; edit?: string; locked?: string;
  pinTitle?: string; pinHint?: string; wrongPin?: string; maxRating?: string;
}

export interface ProfilePickerProps {
  /** The profiles. @tr Profiller. */
  profiles: MaybeFn<readonly ViewerProfile[]>;
  /** Called with the picked profile (after the PIN, after the pick animation). @tr Seçilen profille çağrılır (PIN'den ve seçim animasyonundan sonra). */
  onPick?: Handler<[profile: ViewerProfile]> | undefined;
  /** Shows an "Add profile" tile; called when it is pressed. @tr "Profil ekle" kutusunu gösterir; basılınca çağrılır. */
  onAdd?: Handler<[]> | undefined;
  /** Manage mode: avatars show a pencil and a press calls onEdit (`bind:manage` works). @tr Yönetim kipi: avatarlarda kalem görünür ve basınca onEdit çağrılır (`bind:manage` çalışır). */
  manage?: MaybeFn<boolean | undefined>;
  /** Writes manage mode back (set by `bind:manage`). @tr Yönetim kipini geri yazar (`bind:manage` bunu verir). */
  setManage?: ((v: boolean) => void) | undefined;
  /** The "Manage profiles" / "Done" toggle under the avatars. Default true. @tr Avatarların altındaki "Manage profiles" / "Done" düğmesi. Varsayılan true. */
  manageButton?: MaybeFn<boolean | undefined>;
  /** Called with a profile pressed in manage mode. @tr Yönetim kipinde basılan profille çağrılır. */
  onEdit?: Handler<[profile: ViewerProfile]> | undefined;
  /** Checks the PIN of a locked profile; true lets it in. Without it a locked profile is picked at once. @tr Kilitli profilin PIN'ini denetler; true içeri alır. Yoksa kilitli profil hemen seçilir. */
  verifyPin?: ((profile: ViewerProfile, code: string) => boolean | Promise<boolean>) | undefined;
  /** Digits of the PIN (default 4). @tr PIN'in hane sayısı (varsayılan 4). */
  pinLength?: number | undefined;
  /** The heading ("Who's watching?"); false: none. @tr Başlık ("Who's watching?"); false: yok. */
  heading?: MaybeFn<string | false | undefined>;
  /** The "Kids" tag on kids profiles. Default true. @tr Çocuk profillerindeki "Kids" etiketi. Varsayılan true. */
  kidsTag?: MaybeFn<boolean | undefined>;
  /** The multi-colour ring around kids avatars. Default true. @tr Çocuk avatarlarının çevresindeki çok renkli halka. Varsayılan true. */
  kidsRing?: MaybeFn<boolean | undefined>;
  /** The lock mark on locked profiles. Default true. @tr Kilitli profillerdeki kilit işareti. Varsayılan true. */
  lockMark?: MaybeFn<boolean | undefined>;
  /** Avatar size: "md", "lg" (default) or "xl". @tr Avatar boyutu: "md", "lg" (varsayılan) ya da "xl". */
  size?: MaybeFn<"md" | "lg" | "xl" | undefined>;
  /** Motion: "pop" (default: pop in with a stagger, the pick grows), "fade" or false (nothing moves). @tr Hareket: "pop" (varsayılan: sırayla belirir, seçilen büyür), "fade" ya da false (hiçbir şey hareket etmez). */
  motion?: MaybeFn<"pop" | "fade" | false | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: ProfilePickerLabels | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const SHAKE: Keyframe[] = [0, -10, 9, -7, 5, -2, 0].map((x) => ({ transform: `translateX(${x}px)` }));

/** `<ProfilePicker profiles={profiles} onPick={(p) => go(p)} verifyPin={(p, code) => api.pin(p.id, code)} onAdd={add} />` */
export function ProfilePicker(props: ProfilePickerProps): Element {
  const L = (): ProfilePickerLabels => props.labels ?? {};
  const list = computed(() => val(props.profiles) ?? []);
  const ownManage = signal(false);
  const managing = (): boolean => (props.manage !== undefined ? !!val(props.manage) : ownManage());
  const setManaging = (v: boolean): void => { ownManage.set(v); props.setManage?.(v); };
  const active = signal<string | null>(null);
  const stop = (): string | null => { const a = active(), all = list(); return a && all.some((p) => p.id === a) ? a : all[0]?.id ?? null; };
  const asking = signal<ViewerProfile | null>(null);
  const code = signal("");
  const wrong = signal("");
  const busy = signal(false);
  const moving = (): boolean => !still(props.motion);
  let grid: HTMLElement | undefined, codeBox: HTMLElement | undefined;
  const tiles = (): HTMLElement[] => (grid ? Array.from(grid.querySelectorAll<HTMLElement>(".m-profile-tile")) : []);

  // the pick: the chosen tile grows, the others fade, then onPick
  const finish = (p: ViewerProfile): void => {
    if (!moving() || !grid) { props.onPick?.(p); return; }
    let mine: Played | null = null;
    for (const el of Array.from(grid.querySelectorAll<HTMLElement>(".m-profile-item"))) {
      if (el.dataset.id === p.id) mine = play(el, [{ transform: "none" }, { transform: "scale(1.18)" }], { duration: 380, easing: "back", fill: "forwards" });
      else play(el, [{ opacity: 1 }, { opacity: 0, transform: "scale(.9)" }], { duration: 280, easing: "out", fill: "forwards" });
    }
    const done = (): void => { props.onPick?.(p); };
    if (mine) void (mine as Played).finished.then(done, done); else done();
  };
  const choose = (p: ViewerProfile): void => {
    if (managing()) { props.onEdit?.(p); return; }
    if (p.locked && props.verifyPin) { code.set(""); wrong.set(""); asking.set(p); return; }
    finish(p);
  };
  const check = async (c: string): Promise<void> => {
    const p = untrack(asking);
    if (!p || !props.verifyPin || busy.peek()) return;
    busy.set(true);
    let ok = false;
    try { ok = await props.verifyPin(p, c); } catch { ok = false; }
    busy.set(false);
    if (ok) { asking.set(null); finish(p); return; }
    wrong.set(L().wrongPin ?? t`Wrong PIN. Try again.`);
    code.set("");
    if (codeBox) {
      if (moving()) play(codeBox, SHAKE, { duration: 420, easing: "out" });
      codeBox.querySelector<HTMLInputElement>("input")?.focus();
    }
  };

  const tile = (p: ViewerProfile, i: number): Element => h("li", {
    class: "m-profile-item", "data-id": p.id,
    ref: (el: HTMLElement) => {
      if (!moving()) return;
      const m = val(props.motion);
      const frames: Keyframe[] = m === "fade" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(18px) scale(.7)" }, { opacity: 1, transform: "none" }];
      play(el, frames, { duration: 460, delay: i * 70, easing: "back" });
    },
  },
  h(Button, {
    variant: "ghost", class: () => cx("m-profile-tile", p.kids && "is-kids", p.locked && "is-locked"),
    tabindex: () => (stop() === p.id ? "0" : "-1"),
    "aria-label": () => {
      const parts = [p.name];
      if (p.kids) parts.push(L().kids ?? t`Kids`);
      if (p.locked && val(props.lockMark) !== false) parts.push(L().locked ?? t`PIN locked`);
      return managing() ? `${L().edit ?? t`Edit`} ${parts.join(", ")}` : parts.join(", ");
    },
    onFocus: () => active.set(p.id),
    onClick: () => choose(p),
    children: [
      h("span", { class: () => cx("m-profile-face", p.kids && val(props.kidsRing) !== false && "m-profile-ring") },
        h(Avatar, { name: p.name, src: p.avatar, color: p.color, shape: "square", size: "xl", decorative: true, class: "m-profile-avatar", loading: "eager" }),
        p.locked && val(props.lockMark) !== false ? icon(lockIcon, "m-profile-lock") : null,
        () => (managing() ? icon(editIcon, "m-profile-edit") : null)),
      h("span", { class: "m-profile-name" }, p.name),
      p.kids && val(props.kidsTag) !== false ? h(Badge, { class: "m-profile-kids", tone: "info", size: "xs", children: L().kids ?? t`Kids` }) : null,
      () => (managing() && p.maxRating ? h("span", { class: "m-profile-max" }, `${L().maxRating ?? t`Up to`} ${p.maxRating}`) : null),
    ],
  }));

  return h("section", {
    class: () => cx("m-profiles", `m-profiles-${val(props.size) ?? "lg"}`, managing() && "is-managing", val(props.class)),
    "aria-label": () => { const hd = val(props.heading); return hd === false ? L().heading ?? t`Who's watching?` : null; },
  },
  () => { const hd = val(props.heading); return hd === false ? null : h("h1", { class: "m-profiles-title" }, hd ?? L().heading ?? t`Who's watching?`); },
  h("ul", {
    class: "m-profiles-grid", ref: (el: HTMLElement) => { grid = el; },
    onKeyDown: (e: KeyboardEvent) => { roving(e, tiles(), { horizontal: true }); },
  },
  () => list().map((p, i) => untrack(() => tile(p, i))),
  () => (props.onAdd ? h("li", { class: "m-profile-item m-profile-add-item" },
    h(Button, {
      variant: "ghost", class: "m-profile-tile m-profile-add", tabindex: () => (stop() ? "-1" : "0"), onClick: () => props.onAdd?.(),
      children: [h("span", { class: "m-profile-face m-profile-add-face" }, icon(plusIcon, "m-profile-plus")), h("span", { class: "m-profile-name" }, L().add ?? t`Add profile`)],
    })) : null)),
  () => (val(props.manageButton) === false ? null : h(Button, {
    class: "m-profiles-manage", variant: "secondary", pressed: managing, onClick: () => setManaging(!managing()),
    children: () => (managing() ? L().done ?? t`Done` : L().manage ?? t`Manage profiles`),
  })),
  h(Dialog, {
    open: () => !!asking(), onClose: () => asking.set(null), size: "sm", class: "m-profile-pin",
    title: () => L().pinTitle ?? t`Enter your PIN`,
    children: () => {
      const p = asking();
      if (!p) return null;
      return untrack(() => [
        h("div", { class: "m-profile-pin-who" },
          h(Avatar, { name: p.name, src: p.avatar, color: p.color, shape: "square", size: "md", decorative: true }),
          h("span", { class: "m-profile-pin-name" }, p.name)),
        h("p", { class: "m-profile-pin-hint" }, L().pinHint ?? t`This profile is locked.`),
        h("div", { class: "m-profile-pin-code", ref: (el: HTMLElement) => { codeBox = el; } },
          h(CodeInput, { length: props.pinLength ?? 4, value: code, mask: true, numeric: true, autofocus: true, colors: "brand", "aria-label": L().pinTitle ?? t`Enter your PIN`,
            onComplete: (c: string) => { void check(c); } })),
        h(LiveStatus, { class: "m-profile-pin-error", politeness: "assertive", text: wrong }),
      ]);
    },
  }));
}
