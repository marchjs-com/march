// AccountSwitcher (march/account): the account and workspace switcher of an app's sidebar or top bar. A trigger shows
// who and where you are (Avatar, name, workspace; only the Avatar on a rail) and opens a Popover with every signed-in
// account (Avatar, name, e-mail) and its workspaces (icon or initials, plan Badge, unread count), the current one
// checked. Many entries bring a search field; arrows, Home / End and type-ahead move between the rows, Enter switches.
// "Add account", "Create workspace", "Sign out" per account and "Sign out of all" are hook props. UI only: every action
// is a hook; a returned promise shows a short busy state on its row and its error in the panel.
import "./account-switcher.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, later, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { roving } from "../../../ui/focus.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import type { Placement } from "../../../ui/popover.ts";
import type { Tone } from "../../../ui/display-base.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { PlainListRow } from "../../data/list-row/core.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import { chevronsUpDown } from "../../../icons/glyphs/chevronsUpDown.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { logOut } from "../../../icons/glyphs/logOut.ts";
import type { IconProp } from "../../../icons/types.ts";
import { hookState } from "../hook-state.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One workspace (team, organisation, project) of an account. */
export interface SwitcherWorkspace {
  /** Stable key. */
  id: string;
  /** Its name ("Acme Design"). */
  name: string;
  /** A logo address; without it the initials (or `icon`) show. */
  image?: string | undefined;
  /** An icon instead of the initials when there is no image. */
  icon?: IconProp;
  /** The plan, shown as a Badge ("Pro", "Free"). */
  plan?: string | undefined;
  /** The plan Badge's tone (default neutral). */
  planTone?: Tone | undefined;
  /** Unread notifications in it: a count Badge. */
  unread?: number | undefined;
}
/** One signed-in account. */
export interface SwitcherAccount {
  /** Stable key. */
  id: string;
  /** The person's name. */
  name: string;
  /** The e-mail address shown under the name. */
  email?: string | undefined;
  /** The picture's address (initials while it loads or without one). */
  avatar?: string | undefined;
  /** Its workspaces; without any, the account row itself is what you switch to. */
  workspaces?: readonly SwitcherWorkspace[] | undefined;
}
/** Where you are: an account and (when it has workspaces) one of them. */
export interface AccountSelection { account: string; workspace?: string | null | undefined }

/** Own texts (each default is the translated built-in). */
export interface AccountSwitcherLabels {
  /** Accessible name of the trigger: `(account, workspace)` (default "Switch account. Ada Lovelace, Acme"). */
  trigger?: ((account: string, workspace: string | null) => string) | undefined;
  /** Name of the panel (default "Accounts"). */
  panel?: string | undefined;
  /** Placeholder and name of the search field (default "Search accounts"). */
  search?: string | undefined;
  /** Shown when the search finds nothing (default "No account or workspace matches"). */
  empty?: string | undefined;
  /** The add-account button (default "Add account"). */
  addAccount?: string | undefined;
  /** The create-workspace row of an account (default "Create workspace"). */
  createWorkspace?: string | undefined;
  /** Name of an account's sign-out button (default "Sign out of Ada Lovelace"). */
  signOut?: ((account: string) => string) | undefined;
  /** The sign-out-of-all button (default "Sign out of all accounts"). */
  signOutAll?: string | undefined;
  /** Spoken name of an unread count (default "3 unread"). */
  unread?: ((count: number) => string) | undefined;
  /** Announced while switching (default "Switching to Acme…"). */
  switching?: ((name: string) => string) | undefined;
  /** Announced after switching (default "Switched to Acme"). */
  switched?: ((name: string) => string) | undefined;
  /** The error when a hook fails without a message (default "That did not work. Try again."). */
  failed?: string | undefined;
}

/** How the trigger shows a finished switch: "pop" (default), "fade", "slide", "none" / false, or your own `(avatar) => playback`. */
export type AccountSwitcherMotion = "pop" | "fade" | "slide" | "none" | false | ((el: HTMLElement) => Played | void);

export interface AccountSwitcherProps {
  /** The signed-in accounts and their workspaces. @tr Oturum açık hesaplar ve çalışma alanları. */
  accounts: MaybeFn<readonly SwitcherAccount[]>;
  /** Where you are now: `{ account, workspace }` (a signal, a value or `bind:value`). @tr Şu an bulunduğun yer: `{ account, workspace }` (sinyal, değer ya da `bind:value`). */
  value?: AccountSelection | null | undefined;
  /** Writes the value back (set by `bind:value`). @tr Değeri geri yazar (`bind:value` bunu verir). */
  setValue?: ((v: AccountSelection) => void) | undefined;
  /** Called with the new place after a switch. @tr Geçişten sonra yeni yerle çağrılır. */
  onChange?: Handler<[v: AccountSelection]> | undefined;
  /** The switch itself (a hook): its promise shows the busy row; a rejection keeps you where you were and shows its message. @tr Geçişin kendisi (kanca): sözü satırı meşgul gösterir; reddedilirse yerinde kalırsın ve iletisi gösterilir. */
  onSwitch?: Handler<[to: AccountSelection, account: SwitcherAccount, workspace: SwitcherWorkspace | null]> | undefined;
  /** "Add account" (hook); without it the button is not shown. @tr "Hesap ekle" (kanca); verilmezse düğme görünmez. */
  onAddAccount?: Handler<[]> | undefined;
  /** "Create workspace" under each account (hook). @tr Her hesabın altında "Çalışma alanı oluştur" (kanca). */
  onCreateWorkspace?: Handler<[account: SwitcherAccount]> | undefined;
  /** "Sign out" of one account (hook). @tr Bir hesaptan "Çıkış yap" (kanca). */
  onSignOut?: Handler<[account: SwitcherAccount]> | undefined;
  /** "Sign out of all accounts" (hook). @tr "Tüm hesaplardan çıkış yap" (kanca). */
  onSignOutAll?: Handler<[]> | undefined;
  /** Only the Avatar on the trigger (a narrow rail). @tr Tetikleyicide yalnız Avatar (dar bir ray için). */
  compact?: MaybeFn<boolean | undefined>;
  /** The search field: `true` always, `false` never, a number: from that many rows on (default 7). @tr Arama alanı: `true` her zaman, `false` asla, bir sayı: o kadar satırdan itibaren (varsayılan 7). */
  search?: boolean | number | undefined;
  /** Side of the panel (default bottom-start). @tr Panelin yönü (varsayılan bottom-start). */
  placement?: Placement | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: AccountSwitcherLabels | undefined;
  /** Draws the trigger's content yourself: `(account, workspace) => node`. @tr Tetikleyicinin içeriğini kendin çizersin: `(account, workspace) => node`. */
  renderTrigger?: ((account: SwitcherAccount | null, workspace: SwitcherWorkspace | null) => unknown) | undefined;
  /** Draws a workspace row's title yourself: `(workspace, account) => node`. @tr Bir çalışma alanı satırının başlığını kendin çizersin: `(workspace, account) => node`. */
  renderWorkspace?: ((workspace: SwitcherWorkspace, account: SwitcherAccount) => unknown) | undefined;
  /** The trigger's up-down icon (false: none). @tr Tetikleyicinin aşağı-yukarı ikonu (false: yok). */
  chevronIcon?: IconProp;
  /** Icon of "Add account" and "Create workspace" (false: none). @tr "Hesap ekle" ve "Çalışma alanı oluştur" ikonu (false: yok). */
  addIcon?: IconProp;
  /** Icon of the sign-out buttons (false: none). @tr Çıkış düğmelerinin ikonu (false: yok). */
  signOutIcon?: IconProp;
  /** How a finished switch shows on the trigger: "pop" (default), "fade", "slide", "none" / false, or `(avatar) => playback`; off also stills the panel. @tr Biten geçişin tetikleyicide görünüşü: "pop" (varsayılan), "fade", "slide", "none" / false ya da `(avatar) => playback`; kapalıyken panel de hareketsiz açılır. */
  motion?: MaybeFn<AccountSwitcherMotion | undefined>;
  /** Extra classes on the trigger. @tr Tetikleyiciye eklenen sınıflar. */
  class?: ClassProp;
  /** Extra classes on the panel. @tr Panele eklenen sınıflar. */
  panelClass?: string | undefined;
}

const SEARCH_FROM = 7;

/**
 * The account and workspace switcher: `<AccountSwitcher accounts={accounts} bind:value={$where} onSwitch={(to) =>
 * api.switchTo(to)} onAddAccount={…} onSignOut={(a) => …} />`
 */
export function AccountSwitcher(props: AccountSwitcherProps): Element {
  const [get, set] = model<AccountSelection | null>(props, null);
  const L = (): AccountSwitcherLabels => props.labels ?? {};
  const failed = (): string => L().failed ?? t`That did not work. Try again.`;
  const hooks = hookState(failed);
  const open = signal(false), query = signal(""), said = signal("");
  const list = (): readonly SwitcherAccount[] => val(props.accounts) ?? [];
  const say = (s: string): void => { said.set(""); said.set(s); };

  // where you are: the given value, else the first account (and its first workspace)
  const here = computed((): { account: SwitcherAccount | null; workspace: SwitcherWorkspace | null } => {
    const all = list(), v = get();
    const account = all.find((a) => a.id === v?.account) ?? all[0] ?? null;
    const ws = account?.workspaces ?? [];
    const workspace = ws.find((w) => w.id === v?.workspace) ?? (v?.account === account?.id && v?.workspace == null ? null : ws[0] ?? null);
    return { account, workspace };
  });
  const isHere = (a: SwitcherAccount, w: SwitcherWorkspace | null): boolean => { const x = here(); return x.account?.id === a.id && (x.workspace?.id ?? null) === (w?.id ?? null); };
  const keyOf = (a: SwitcherAccount, w: SwitcherWorkspace | null): string => `switch:${a.id}:${w?.id ?? ""}`;

  // ---- the trigger
  let avatarBox: HTMLElement | undefined;
  const triggerName = (): string => {
    const { account, workspace } = here();
    if (!account) return L().panel ?? t`Accounts`;
    return L().trigger?.(account.name, workspace?.name ?? null) ?? (workspace ? t`Switch account. ${account.name}, ${workspace.name}` : t`Switch account. ${account.name}`);
  };
  const triggerBody = (): unknown => {
    const { account, workspace } = here();
    if (props.renderTrigger) return props.renderTrigger(account, workspace);
    return [
      h("span", { class: "m-acct-trigger-avatar", ref: (x: HTMLElement) => { avatarBox = x; } },
        h(Avatar, { name: account?.name ?? "?", src: account?.avatar, size: "sm", decorative: true })),
      val(props.compact) ? null : h("span", { class: "m-acct-trigger-text" },
        h("span", { class: "m-acct-trigger-name" }, account?.name ?? ""),
        workspace || account?.email ? h("span", { class: "m-acct-trigger-sub" }, workspace?.name ?? account?.email ?? "") : null),
      val(props.compact) ? null : ownIcon(props.chevronIcon, chevronsUpDown, "m-acct-trigger-chevron"),
    ];
  };
  const trigger = h(Button, {
    variant: "ghost", class: () => cx("m-acct-trigger", val(props.compact) && "is-compact", hooks.any() && "is-busy", val(props.class)),
    "aria-label": triggerName,
    onKeyDown: (e: KeyboardEvent) => { if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !untrack(open)) { e.preventDefault(); open.set(true); } },
  }, () => triggerBody()) as HTMLElement;

  const switched = (): void => {
    const m = untrack(() => val(props.motion)) ?? "pop";
    const el = avatarBox;
    if (!el || still(m)) return;
    if (typeof m === "function") { m(el); return; }
    const [from, to] = motionPreset(m === "slide" ? "slide" : m === "fade" ? "fade" : "pop");
    play(el, [from, to], { duration: 280, easing: "back", fill: "none" });
  };

  // ---- the switch, and the other hooks
  const pick = async (a: SwitcherAccount, w: SwitcherWorkspace | null, close: (refocus?: boolean) => void): Promise<void> => {
    if (untrack(() => isHere(a, w))) { close(true); return; }
    const to: AccountSelection = { account: a.id, workspace: w?.id ?? null };
    const name = w?.name ?? a.name;
    say(L().switching?.(name) ?? t`Switching to ${name}…`);
    const r = await hooks.run(keyOf(a, w), () => props.onSwitch?.(to, a, w));
    if (!r.ok) { if (!r.skipped) say(untrack(() => hooks.error(keyOf(a, w))) ?? failed()); return; }
    set(to);
    close(true);
    say(L().switched?.(name) ?? t`Switched to ${name}`);
    queueMicrotask(switched);
  };
  const lastError = computed((): string | null => {
    for (const a of list()) {
      for (const w of [null, ...(a.workspaces ?? [])]) { const e = hooks.error(keyOf(a, w)); if (e) return e; }
      for (const k of [`out:${a.id}`, `new:${a.id}`]) { const e = hooks.error(k); if (e) return e; }
    }
    return hooks.error("add") ?? hooks.error("all");
  });

  // ---- the rows: ListRow elements (PlainListRow: no scrolling text), buttons where they switch or create
  const fold = (s: string): string => s.toLocaleLowerCase(untrack(locale));
  const shown = computed((): { account: SwitcherAccount; workspaces: readonly SwitcherWorkspace[] }[] => {
    const q = fold(query().trim());
    return list().flatMap((a) => {
      const ws = a.workspaces ?? [];
      if (!q || fold(`${a.name} ${a.email ?? ""}`).includes(q)) return [{ account: a, workspaces: ws }];
      const hit = ws.filter((w) => fold(w.name).includes(q));
      return hit.length ? [{ account: a, workspaces: hit }] : [];
    });
  });
  const rowCount = (): number => list().reduce((n, a) => n + Math.max(1, a.workspaces?.length ?? 0), 0);
  const searchOn = (): boolean => (props.search === true ? true : props.search === false ? false : rowCount() >= (typeof props.search === "number" ? props.search : SEARCH_FROM));

  const busyMark = (key: string, current: () => boolean): unknown => () =>
    hooks.busy(key) ? h(Spinner, { size: "sm", decorative: true, class: "m-acct-spin" })
      : current() ? h(CheckMark, { variant: "bare", label: false, class: "m-acct-check" }) : null;
  const signOutButton = (a: SwitcherAccount): unknown => (props.onSignOut ? h(IconButton, {
    class: "m-acct-out", size: "sm", variant: "ghost",
    label: () => L().signOut?.(a.name) ?? t`Sign out of ${a.name}`,
    "aria-busy": () => (hooks.busy(`out:${a.id}`) ? "true" : null),
    icon: () => (hooks.busy(`out:${a.id}`) ? h(Spinner, { size: "sm", decorative: true }) : ownIcon(props.signOutIcon, logOut, "m-acct-icon")),
    onClick: () => { void hooks.run(`out:${a.id}`, () => props.onSignOut?.(a)); },
  }) : null);
  const workspaceRow = (a: SwitcherAccount, w: SwitcherWorkspace, close: (refocus?: boolean) => void): unknown => h(PlainListRow, {
    class: "m-acct-row m-acct-ws", size: "sm", "data-name": w.name, tabindex: "-1",
    "aria-current": () => (isHere(a, w) ? "true" : null), "aria-busy": () => (hooks.busy(keyOf(a, w)) ? "true" : null),
    active: () => isHere(a, w),
    lead: h(Avatar, { name: w.name, src: w.image, icon: w.icon, shape: "square", size: "sm", decorative: true }),
    title: props.renderWorkspace ? () => props.renderWorkspace!(w, a) : w.name,
    trail: [
      w.plan ? h(Badge, { tone: w.planTone ?? "neutral", class: "m-acct-plan" }, w.plan) : null,
      w.unread ? h(Badge, { count: w.unread, tone: "primary", ariaLabel: L().unread?.(w.unread) ?? t`${w.unread} unread` }) : null,
      busyMark(keyOf(a, w), () => isHere(a, w)),
    ],
    onClick: () => { void pick(a, w, close); },
  });
  const accountBlock = (a: SwitcherAccount, ws: readonly SwitcherWorkspace[], close: (refocus?: boolean) => void): unknown => {
    const solo = !(a.workspaces?.length);
    const head = h(PlainListRow, {
      class: cx("m-acct-account", solo && "m-acct-row"), size: "sm", align: "center",
      ...(solo ? {
        "data-name": a.name, tabindex: "-1", onClick: () => { void pick(a, null, close); },
        "aria-current": () => (isHere(a, null) ? "true" : null), "aria-busy": () => (hooks.busy(keyOf(a, null)) ? "true" : null), active: () => isHere(a, null),
      } : {}),
      lead: h(Avatar, { name: a.name, src: a.avatar, size: "sm", decorative: true }),
      title: a.name, ...(a.email ? { sub: a.email } : {}),
      trail: solo ? busyMark(keyOf(a, null), () => isHere(a, null)) : null,
      actions: signOutButton(a),
    });
    return h("div", { class: "m-acct-group", role: "group", "aria-label": a.name },
      head,
      ws.map((w) => workspaceRow(a, w, close)),
      props.onCreateWorkspace ? h(PlainListRow, {
        class: "m-acct-row m-acct-new", size: "sm", tabindex: "-1", "data-name": L().createWorkspace ?? t`Create workspace`,
        "aria-busy": () => (hooks.busy(`new:${a.id}`) ? "true" : null),
        lead: () => (hooks.busy(`new:${a.id}`) ? h(Spinner, { size: "sm", decorative: true }) : ownIcon(props.addIcon, plus, "m-acct-icon")),
        title: () => L().createWorkspace ?? t`Create workspace`,
        onClick: () => { void hooks.run(`new:${a.id}`, () => props.onCreateWorkspace?.(a)); },
      }) : null);
  };

  // ---- keys: arrows / Home / End among the rows (roving), type-ahead by name, Enter is the row's own click
  let panel: HTMLElement | undefined, search: HTMLInputElement | undefined;
  const rows = (): HTMLElement[] => (panel ? Array.from(panel.querySelectorAll<HTMLElement>(".m-acct-row, .m-acct-out, .m-acct-foot button")).filter((x) => !(x as HTMLButtonElement).disabled) : []);
  let typed = "", typedAt: ReturnType<typeof setTimeout> | undefined;
  const typeAhead = (ch: string, from: Element | null): boolean => {
    clearTimeout(typedAt);
    typed += fold(ch);
    typedAt = later(() => { typed = ""; }, 600);
    const all = rows().filter((x) => x.dataset["name"]), at = all.indexOf(from as HTMLElement);
    for (let k = 1; k <= all.length; k++) {
      const el = all[(at + k - (typed.length > 1 ? 1 : 0) + all.length) % all.length]!;
      if (fold(el.dataset["name"] ?? "").startsWith(typed)) { el.focus(); return true; }
    }
    return false;
  };
  const onPanelKey = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement;
    if (target === search) {
      if (e.key === "ArrowDown") { e.preventDefault(); rows()[0]?.focus(); }
      return;
    }
    if (e.key === "ArrowUp" && search && rows()[0] === target) { e.preventDefault(); search.focus(); return; }
    if (roving(e, rows())) return;
    if (e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey && typeAhead(e.key, target)) e.preventDefault();
  };
  const focusStart = (): void => queueMicrotask(() => {
    if (!panel) return;
    if (search) { search.focus(); return; }
    (panel.querySelector<HTMLElement>('.m-acct-row[aria-current="true"]') ?? rows()[0])?.focus();
  });

  const body = (close: (refocus?: boolean) => void): unknown => {
    query.set("");
    search = undefined;
    focusStart();
    return h("div", { class: "m-acct-panel", ref: (x: HTMLElement) => { panel = x; }, onKeyDown: onPanelKey },
      untrack(searchOn) ? h(SearchBox, {
        class: "m-acct-search", size: "sm", debounce: 0, clear: true,
        placeholder: () => L().search ?? t`Search accounts`, label: () => L().search ?? t`Search accounts`,
        inputRef: (x: HTMLInputElement) => { search = x; }, onInput: (q: string) => query.set(q),
      }) : null,
      () => (lastError() ? h(Alert, { tone: "danger", class: "m-acct-error", body: lastError() }) : null),
      h("div", { class: "m-acct-list" }, () => {
        const groups = shown();
        return groups.length
          ? untrack(() => groups.map((g) => accountBlock(g.account, g.workspaces, close)))
          : h(Empty, { size: "sm", title: L().empty ?? t`No account or workspace matches`, class: "m-acct-empty" });
      }),
      props.onAddAccount || props.onSignOutAll ? h("div", { class: "m-acct-foot" },
        props.onAddAccount ? h(Button, {
          variant: "ghost", size: "sm", class: "m-acct-add", loading: () => hooks.busy("add"),
          icon: ownIcon(props.addIcon, plus, "m-acct-icon"), onClick: () => { void hooks.run("add", () => props.onAddAccount?.()); },
        }, () => L().addAccount ?? t`Add account`) : null,
        props.onSignOutAll ? h(Button, {
          variant: "ghost", size: "sm", class: "m-acct-all", loading: () => hooks.busy("all"),
          icon: ownIcon(props.signOutIcon, logOut, "m-acct-icon"), onClick: () => { void hooks.run("all", () => props.onSignOutAll?.()); },
        }, () => L().signOutAll ?? t`Sign out of all accounts`) : null) : null);
  };

  return h("span", { class: "m-acct" },
    h(Popover, {
      trigger, open, placement: props.placement ?? "bottom-start", flush: true, autoFocus: false,
      label: () => L().panel ?? t`Accounts`, motion: untrack(() => still(val(props.motion))) ? "none" : "scale",
      panelClass: cx("m-acct-pop", props.panelClass), children: body,
    }),
    h("span", { class: "m-sr-only", role: "status", "aria-live": "polite" }, said)) as Element;
}
