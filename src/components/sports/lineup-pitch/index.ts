// LineupPitch (march/sports): a team's lineup on the pitch. The formation ("4-3-3") puts the goalkeeper at the back and
// each line across the pitch; every player is a shirt with the number (Avatar in the team's colour) and the name under
// it. Choosing another formation (ChoicePicker) moves the players to their new places: they glide (CSS translate on the
// pitch's own size, compositor only). With `editable`, pressing two players swaps them (bind:players). A pressed player
// is the selected one (bind:selected, onPlayer).
//
// READ prop players (bind), formation (bind), formations, color, selected (bind), editable, labels, motion, onPlayer
// STATE players, formation, selected (local when not bound), the first player of a swap
// DERIVE each player's place from the formation
// COMPOSE Avatar (shirt), ChoicePicker (formation)
// ARIA pressed (selected); FOCUS roving (arrow keys between players)
// ANIMATE players glide to new places (CSS transition on translate, theme duration; off with motion)
// EMIT onPlayer
// TRANSLATE every text
import "./lineup-pitch.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { roving } from "../../../ui/focus.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Avatar } from "../../social/avatar/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A player of the lineup. @tr Kadrodaki bir oyuncu. */
export interface LineupPlayer { number: number; name: string; captain?: boolean | undefined }

/** Own texts. @tr Kendi metinler. */
export interface LineupPitchLabels {
  label?: string | undefined;
  formation?: string | undefined;
  captain?: string | undefined;
  player?: ((p: LineupPlayer, role: string) => string) | undefined;
  goalkeeper?: string | undefined;
  defender?: string | undefined;
  midfielder?: string | undefined;
  forward?: string | undefined;
}

export interface LineupPitchProps {
  /** The players: the goalkeeper first, then defence to attack, each line from the start side; `bind:players`. @tr Oyuncular: önce kaleci, sonra savunmadan hücuma, her hat baş taraftan; `bind:players`. */
  players?: MaybeFn<readonly LineupPlayer[] | undefined>;
  /** Writes the players back (`bind:players`). @tr Oyuncuları geri yazar (`bind:players`). */
  setPlayers?: ((v: LineupPlayer[]) => void) | undefined;
  /** The formation, outfield lines from the back ("4-3-3"); `bind:formation`. @tr Diziliş, arkadan öne saha hatları ("4-3-3"); `bind:formation`. */
  formation?: MaybeFn<string | undefined>;
  /** Writes the formation back (`bind:formation`). @tr Dizilişi geri yazar (`bind:formation`). */
  setFormation?: ((v: string) => void) | undefined;
  /** The formations offered; an empty list hides the picker. @tr Sunulan dizilişler; boş liste seçiciyi gizler. */
  formations?: MaybeFn<readonly string[] | undefined>;
  /** Shirt colour, a theme token (default "brand-blue"). @tr Forma rengi, bir tema jetonu (varsayılan "brand-blue"). */
  color?: MaybeFn<string | undefined>;
  /** The selected player's number; `bind:selected`. @tr Seçili oyuncunun numarası; `bind:selected`. */
  selected?: MaybeFn<number | null | undefined>;
  /** Writes the selection back (`bind:selected`). @tr Seçimi geri yazar (`bind:selected`). */
  setSelected?: ((v: number | null) => void) | undefined;
  /** Pressing two players swaps them. @tr İki oyuncuya basmak yerlerini değiştirir. */
  editable?: MaybeFn<boolean | undefined>;
  /** Called with a pressed player. @tr Basılan oyuncuyla çağrılır. */
  onPlayer?: Handler<[player: LineupPlayer]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: LineupPitchLabels | undefined;
  /** false / "none": players jump to new places (reduced motion does the same). @tr false / "none": oyuncular yeni yerlerine atlar (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** Places for a formation: the goalkeeper and every outfield player as x, y in 0–100 of the pitch (attack at the top). @tr Bir diziliş için yerler: kaleci ve her saha oyuncusu, sahanın 0–100'ü içinde x, y (hücum yukarıda). */
export function formationSpots(formation: string): { x: number; y: number; line: number }[] {
  const lines = formation.split(/[-–\s]+/).map(Number).filter((n) => n > 0);
  const out = [{ x: 50, y: 91, line: 0 }];
  const top = 16, bottom = 72, step = lines.length > 1 ? (bottom - top) / (lines.length - 1) : 0;
  lines.forEach((n, li) => { const y = bottom - li * step; for (let i = 0; i < n; i++) out.push({ x: ((i + 1) / (n + 1)) * 100, y, line: li + 1 }); });
  return out;
}

const DEMO: LineupPlayer[] = [{ number: 1, name: "Kaleci" }, { number: 2, name: "Sağ bek" }, { number: 4, name: "Stoper" }, { number: 5, name: "Stoper" }, { number: 3, name: "Sol bek" },
  { number: 6, name: "Orta saha" }, { number: 8, name: "Orta saha" }, { number: 10, name: "On numara" }, { number: 7, name: "Kanat" }, { number: 9, name: "Santrfor" }, { number: 11, name: "Kanat" }];

/** `<LineupPitch players={eleven} formation="4-3-3" color="brand-orange" />`, `<LineupPitch bind:players={$xi} bind:formation={$f} editable />` */
export function LineupPitch(props: LineupPitchProps): Element {
  const L = (): LineupPitchLabels => props.labels ?? {};
  const [players, setPlayers] = model<readonly LineupPlayer[]>(props, DEMO, "players");
  const [formation, setFormation] = model<string>(props, "4-3-3", "formation");
  const [selected, setSelected] = model<number | null>(props, null, "selected");
  const swapFrom = signal<number | null>(null);
  const spots = computed(() => formationSpots(formation()));
  const lines = computed(() => formation().split(/[-–\s]+/).map(Number).filter((n) => n > 0).length);
  const role = (line: number): string => (line === 0 ? L().goalkeeper ?? t`Goalkeeper` : line === 1 ? L().defender ?? t`Defender` : line === lines() ? L().forward ?? t`Forward` : L().midfielder ?? t`Midfielder`);
  const buttons: HTMLElement[] = [];

  const press = (p: LineupPlayer): void => {
    props.onPlayer?.(p);
    if (val(props.editable)) {
      const from = untrack(swapFrom);
      if (from == null) { swapFrom.set(p.number); setSelected(p.number); return; }
      swapFrom.set(null);
      if (from !== p.number) {
        const list = [...untrack(players)], a = list.findIndex((x) => x.number === from), b = list.findIndex((x) => x.number === p.number);
        if (a >= 0 && b >= 0) { [list[a], list[b]] = [list[b]!, list[a]!]; setPlayers(list); }
      }
      setSelected(p.number);
      return;
    }
    setSelected(untrack(selected) === p.number ? null : p.number);
  };
  const shirt = (row: () => { p: LineupPlayer; i: number }): Element => {
    const spot = (): { x: number; y: number; line: number } => spots()[row().i] ?? { x: 50, y: 50, line: 0 };
    const p = (): LineupPlayer => row().p;
    const b = h("button", {
      type: "button", class: () => cx("m-lineup-player", selected() === p().number && "is-selected", swapFrom() === p().number && "is-swapping", row().i >= spots().length && "is-bench"),
      style: () => ({ "--m-lineup-x": String(spot().x), "--m-lineup-y": String(spot().y) }), tabindex: row().i === 0 ? 0 : -1,
      "aria-pressed": () => String(selected() === p().number),
      "aria-label": () => L().player?.(p(), role(spot().line)) ?? `${p().number} ${p().name}, ${role(spot().line)}${p().captain ? `, ${L().captain ?? t`Captain`}` : ""}`,
      onClick: () => press(p()),
      onKeyDown: (e: KeyboardEvent) => { const to = roving(e, buttons.filter((x) => x.isConnected), { horizontal: true }); if (to) { for (const x of buttons) x.tabIndex = -1; to.tabIndex = 0; } },
    },
      h(Avatar, { class: "m-lineup-shirt", size: "md", text: () => String(p().number), get color() { return (val(props.color) ?? "brand-blue") as never; }, decorative: true }),
      () => (p().captain ? h("span", { class: "m-lineup-c", "aria-hidden": "true" }, "C") : null),
      h("span", { class: "m-lineup-name", "aria-hidden": "true" }, () => p().name)) as HTMLElement;
    buttons.push(b);
    return b;
  };
  const formations = (): readonly string[] => val(props.formations) ?? ["4-4-2", "4-3-3", "4-2-3-1", "3-5-2", "5-3-2", "3-4-3"];

  return h("div", { class: () => cx("m-lineup", still(props.motion) && "is-still", val(props.class)) },
    () => (formations().length ? h(ChoicePicker, { class: "m-lineup-formations", "aria-label": L().formation ?? t`Formation`, value: live(formation), onChange: (v: string | null) => { if (v) setFormation(v); },
      get options() { return formations().map((f) => ({ value: f, label: f })); } }) : null),
    h("div", { class: "m-lineup-pitch", role: "group", "aria-label": () => `${L().label ?? t`Lineup`} · ${formation()}` },
      h("span", { class: "m-lineup-lines", "aria-hidden": "true" }, h("span", { class: "m-lineup-circle" }), h("span", { class: "m-lineup-box is-top" }), h("span", { class: "m-lineup-box is-bottom" })),
      h(For, { each: () => players().map((p, i) => ({ p, i, key: p.number })), key: "key", children: shirt }))) as Element;
}
