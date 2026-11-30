// DevicePicker (march/layout): choose a device to preview on — dozens of phones, tablets and desktop screens (the
// DevicePreview catalog), each with its silhouette, size and pixel ratio; search, groups, portrait / landscape, and your
// own devices (name, width × height, pixel ratio, touch), saved in this browser.
//   <DevicePicker value={$device} landscape={$land} fit />          // "" is "fit the panel" (with `fit`)
import "./device-picker.css";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { signal, computed, untrack, type Signal } from "../../../core/reactive.ts";
import { cx, val, icon, type ClassProp, type MaybeFn } from "../../../ui/util.ts";
import { model, type ControlProps } from "../../../forms/util.ts";
import { Field } from "../../../forms/field.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { SectionLabel } from "../../typography/section-label/index.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { maximize } from "../../../icons/glyphs/maximize.ts";
import { allDevices, addDevice, removeDevice, isTouch, dprOf, type DeviceSpec, type DeviceKind } from "../device-preview/devices.ts";

messages("tr", {
  "Devices": "Cihazlar", "Desktop and screens": "Masaüstü ve ekranlar", "Search devices": "Cihaz ara", "All": "Tümü", "Phones": "Telefon", "Tablets": "Tablet", "Desktop": "Masaüstü", "Mine": "Benim",
  "Portrait": "Dikey", "Landscape": "Yatay", "Fit the panel": "Panele sığdır", "Fills the space it has": "Bulunduğu yeri doldurur",
  "Your own device": "Kendi cihazın", "Name": "Ad", "Width": "Genişlik", "Height": "Yükseklik", "Pixel ratio": "Piksel oranı", "Kind": "Tür",
  "Touch screen": "Dokunmatik ekran", "Save": "Kaydet", "Cancel": "Vazgeç", "Remove {0}": "{0} cihazını sil", "No device matches": "Eşleşen cihaz yok",
  "Phone": "Telefon", "Tablet": "Tablet", "Screen": "Ekran", "touch": "dokunmatik", "no touch": "dokunmasız", "My device": "Cihazım",
});

export type DevicePickerGroup = "all" | DeviceKind | "mine";
export interface DevicePickerProps extends ControlProps<string> {
  /** Portrait / landscape (a signal keeps it); the picker shows its switch when given. @tr Dikey / yatay (bir sinyal tutar); verilince seçici anahtarını gösterir. */
  landscape?: Signal<boolean> | boolean | undefined;
  /** Writes `landscape` back (set by `bind:landscape`). @tr `landscape` değerini geri yazar (`bind:landscape` bunu verir). */
  setLandscape?: ((v: boolean) => void) | undefined;
  /** Offer "Fit the panel" first (its value is ""): true, or your own text. @tr Başta "Panele sığdır" seçeneği (değeri ""): true ya da kendi metnin. */
  fit?: MaybeFn<boolean | string | undefined>;
  /** The devices (default: the whole catalog and your own devices). @tr Cihazlar (varsayılan: bütün katalog ve kendi cihazların). */
  devices?: MaybeFn<readonly DeviceSpec[] | undefined>;
  /** The group shown first (default "all"). @tr İlk gösterilen grup (varsayılan "all"). */
  group?: Signal<DevicePickerGroup> | DevicePickerGroup | undefined;
  /** The search field (default true). @tr Arama alanı (varsayılan true). */
  search?: MaybeFn<boolean | undefined>;
  /** The "your own device" form (default true): it saves the device in this browser. @tr "Kendi cihazın" formu (varsayılan true): cihazı bu tarayıcıya kaydeder. */
  create?: MaybeFn<boolean | undefined>;
  /** Accessible name of the list (default "Devices"). @tr Listenin erişilebilir adı (varsayılan "Devices"). */
  label?: MaybeFn<string | undefined>;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

/** A small drawing of the device: its proportions, corners and camera. */
export function deviceSilhouette(d: DeviceSpec, landscape = false): Element {
  const w = landscape ? d.height : d.width, hh = landscape ? d.width : d.height, k = 30 / Math.max(w, hh);
  return h("span", { class: cx("m-dpick-shape", `is-${d.kind ?? "phone"}`, landscape && "is-landscape"), "aria-hidden": "true",
    style: { "--w": `${Math.max(8, w * k)}px`, "--h": `${Math.max(8, hh * k)}px`, "--r": `${Math.min(6, (d.radius ?? 20) * k * 1.4)}px` } });
}
const sizeText = (d: DeviceSpec, land: boolean): string => `${land ? d.height : d.width} × ${land ? d.width : d.height} · ${dprOf(d)}x`;

/** A panel for choosing the device to preview on: the DevicePreview catalog and the user's own devices with search,
 *  groups, portrait / landscape and a form for new devices. Its value is a device id ("" for "fit the panel"). */
export function DevicePicker(props: DevicePickerProps): Element {
  const [get, set] = model<string>(props, "");
  // landscape as a value model of its own (a signal, bind:landscape or a start value); given at all: the switch shows
  const lp = Object.getOwnPropertyDescriptor(props, "landscape");
  const hasLand = !!lp && (!!lp.get || lp.value !== undefined);
  const [isLand, setLand] = model<boolean>(lp ? Object.defineProperty({ setLandscape: props.setLandscape }, "landscape", lp) : {}, false, "landscape");
  const g0 = props.group;
  const group: Signal<DevicePickerGroup> = typeof g0 === "function" ? g0 : signal<DevicePickerGroup>(g0 ?? "all");
  const q = signal("");
  const making = signal(false);
  const list = (): readonly DeviceSpec[] => val(props.devices) ?? allDevices();
  const match = (d: DeviceSpec): boolean => {
    const s = q().trim().toLocaleLowerCase("tr");
    if (s && !`${d.name} ${d.width}x${d.height} ${d.width} ${d.height}`.toLocaleLowerCase("tr").includes(s)) return false;
    const g = group();
    // the Desktop tab is "Desktop and screens", as its section
    const k = d.kind ?? "phone";
    return g === "all" || (g === "mine" ? !!d.own : (k === g || (g === "desktop" && k === "screen")) && !d.own);
  };
  const shown = computed(() => list().filter(match));
  const groups = (): { value: DevicePickerGroup; label: string }[] => [
    { value: "all", label: t`All` }, { value: "phone", label: t`Phones` }, { value: "tablet", label: t`Tablets` }, { value: "desktop", label: t`Desktop` },
    ...(list().some((d) => d.own) ? [{ value: "mine" as const, label: t`Mine` }] : []),
  ];
  const fitText = (): string | null => { const f = val(props.fit); return f ? (typeof f === "string" ? f : t`Fit the panel`) : null; };
  const pick = (id: string): void => set(id);

  const row = (d: DeviceSpec): Element => h(ListRow, {
    as: "button", size: "sm", class: "m-dpick-item", selected: () => get() === d.id, onClick: () => pick(d.id ?? ""),
    lead: () => deviceSilhouette(d, isLand()), title: d.name,
    // "touch" only where the kind does not say it (a touch kiosk, a phone without touch): phones and tablets are
    sub: () => `${sizeText(d, isLand())}${isTouch(d) !== (d.kind === "phone" || d.kind === "tablet" || d.kind == null) ? ` · ${isTouch(d) ? t`touch` : t`no touch`}` : ""}`,
    trail: d.own ? h(IconButton, { icon: xIcon, size: "xs", variant: "ghost", label: t`Remove ${d.name}`, onClick: (e: MouseEvent) => { e.stopPropagation(); if (get() === d.id) set(""); removeDevice(d.id ?? ""); } }) : null,
  }) as Element;

  // your own device
  const name = signal(""), w = signal<number | null>(400), hh = signal<number | null>(860), dpr = signal<number | null>(3), kind = signal<DeviceKind>("phone"), touch = signal<boolean | null>(true);
  const form = (): Element => h("div", { class: "m-dpick-form" },
    h(Field, { label: () => t`Name` }, h(TextInput, { value: name, placeholder: t`My device`, size: "sm" })),
    h("div", { class: "m-dpick-form-row" },
      h(Field, { label: () => t`Width` }, h(NumberInput, { value: w, min: 120, max: 7680, step: 1, decimals: 0, size: "sm", suffix: "px" })),
      h(Field, { label: () => t`Height` }, h(NumberInput, { value: hh, min: 120, max: 7680, step: 1, decimals: 0, size: "sm", suffix: "px" })),
      h(Field, { label: () => t`Pixel ratio` }, h(NumberInput, { value: dpr, min: 1, max: 5, step: 0.25, decimals: 2, size: "sm", suffix: "x" }))),
    h(Field, { label: () => t`Kind` }, h(Segmented, { value: kind, size: "sm" as const, options: () => [{ value: "phone", label: t`Phone` }, { value: "tablet", label: t`Tablet` }, { value: "desktop", label: t`Desktop` }, { value: "screen", label: t`Screen` }],
      onChange: (k: unknown) => touch.set(k === "phone" || k === "tablet") })),
    h(Toggle, { value: touch, label: () => t`Touch screen` }),
    h("div", { class: "m-dpick-form-row is-end" },
      h(Button, { size: "sm", variant: "ghost", onClick: () => making.set(false) }, () => t`Cancel`),
      h(Button, { size: "sm", variant: "primary", disabled: () => !(w() && hh()), onClick: () => {
        const k = kind.peek();
        const id = addDevice({ name: name.peek().trim() || t`My device`, width: w.peek() ?? 400, height: hh.peek() ?? 860, dpr: dpr.peek() ?? 1, kind: k, touch: !!touch.peek(),
          radius: k === "phone" ? 36 : k === "tablet" ? 18 : k === "desktop" ? 10 : 0, camera: k === "phone" ? "punch" : "none" });
        making.set(false); group.set("mine"); pick(id);
      } }, () => t`Save`)));

  // the devices in sections by kind (each a grid that takes the room it needs: the list never scrolls by itself)
  const SECTIONS: { key: string; label: () => string; has: (d: DeviceSpec) => boolean }[] = [
    { key: "phone", label: () => t`Phones`, has: (d) => !d.own && (d.kind ?? "phone") === "phone" },
    { key: "tablet", label: () => t`Tablets`, has: (d) => !d.own && d.kind === "tablet" },
    { key: "desktop", label: () => t`Desktop and screens`, has: (d) => !d.own && (d.kind === "desktop" || d.kind === "screen") },
    { key: "mine", label: () => t`Mine`, has: (d) => !!d.own },
  ];
  return h("div", { class: () => cx("m-dpick", val(props.class)) },
    h("div", { class: "m-dpick-top" },
      () => (val(props.search) === false ? null : untrack(() => h(SearchBox, { value: q, size: "sm", label: () => t`Search devices`, placeholder: () => t`Search devices`, debounce: 0 }))),
      h(Segmented, { class: "m-dpick-groups", size: "sm" as const, indicator: "slide" as const, value: group, options: groups }),
      hasLand ? h(Segmented, { size: "sm" as const, indicator: "slide" as const, get value() { return isLand() ? "l" : "p"; }, onChange: (v: unknown) => setLand(v === "l"), options: () => [{ value: "p", label: t`Portrait` }, { value: "l", label: t`Landscape` }] }) : null,
      // "fit the panel" and your own device sit in the top row: the list below is only devices
      () => (fitText() ? untrack(() => h(Button, { size: "sm", variant: "ghost", class: "m-dpick-fit-btn", icon: maximize, pressed: () => get() === "", onClick: () => pick("") }, fitText)) : null),
      () => (val(props.create) === false ? null : untrack(() => h(Button, { size: "sm", variant: "ghost", class: "m-dpick-add", icon: plus, pressed: making, onClick: () => making.set(!making.peek()) }, () => t`Your own device`)))),
    () => (making() ? untrack(form) : null),
    h("div", { class: "m-dpick-list", role: "list", "aria-label": () => val(props.label) ?? t`Devices` },
      () => {
        const ds = shown();
        if (!ds.length) return untrack(() => h(Empty, { size: "sm", title: () => t`No device matches` }));
        return untrack(() => SECTIONS.map((s) => { const own = ds.filter(s.has); return own.length
          ? h("section", { class: "m-dpick-section" }, h(SectionLabel, { size: "sm", label: s.label, count: own.length }), h("div", { class: "m-dpick-grid" }, own.map(row)))
          : null; }));
      }),
  );
}
