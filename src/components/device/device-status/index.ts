// DeviceStatus (march/device): the battery and the connection at a glance, like a phone's status bar. Signal bars
// show the connection (Wi-Fi and wired full, 4G three, 3G two, 2G one, a slashed icon offline) with its name and a
// data-saver mark; a BatteryGauge shows the level, charging and low states. The values come from the device manager
// (navigator.getBattery, navigator.connection, online / offline) or from your props (a native shell, a demo); where
// the browser does not tell, it says "unknown" instead of guessing. `variant="detail"` lists speed and latency too.
//
// READ prop show, battery, network, online, variant, labels, size
// DERIVE battery (props or device().battery()), network (props or device().network()), online, bars (0–4), name
// LISTEN window online / offline
// COMPOSE BatteryGauge
// ANIMATE the bars fill with a token transition; BatteryGauge springs its level
// TRANSLATE every text
import "./device-status.css";
import { signal, computed, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { device, type BatteryInfo, type NetworkInfo } from "../../../managers/device/index.ts";
import { BatteryGauge } from "../../data/battery-gauge/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. @tr Kendi metinler. */
export interface DeviceStatusLabels {
  wifi?: string | undefined;
  wired?: string | undefined;
  cellular?: string | undefined;
  offline?: string | undefined;
  online?: string | undefined;
  unknown?: string | undefined;
  saveData?: string | undefined;
  battery?: string | undefined;
  charging?: string | undefined;
  speed?: string | undefined;
  latency?: string | undefined;
  connection?: string | undefined;
}

export interface DeviceStatusProps {
  /** Which parts: "network", "battery" (default both). @tr Hangi parçalar: "network", "battery" (varsayılan ikisi). */
  show?: MaybeFn<readonly ("network" | "battery")[] | undefined>;
  /** The battery yourself (a native shell, a demo); null: unknown. Default: the device's. @tr Pili kendin ver (yerel kabuk, deneme); null: bilinmiyor. Varsayılan: aygıtınki. */
  battery?: MaybeFn<BatteryInfo | null | undefined>;
  /** The connection yourself. Default: the device's. @tr Bağlantıyı kendin ver. Varsayılan: aygıtınki. */
  network?: MaybeFn<Partial<NetworkInfo> | undefined>;
  /** Online yourself. Default: the browser's. @tr Çevrimiçi durumunu kendin ver. Varsayılan: tarayıcınınki. */
  online?: MaybeFn<boolean | undefined>;
  /** "pill" (default: icons and short texts in a row) or "detail" (a list with speed and latency). @tr "pill" (varsayılan: bir sırada simgeler ve kısa metinler) ya da "detail" (hız ve gecikmeli liste). */
  variant?: MaybeFn<"pill" | "detail" | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: DeviceStatusLabels | undefined;
  /** false / "none": the battery and the bars change without animation. @tr false / "none": pil ve çubuklar animasyonsuz değişir. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** Signal bars (0–4) for a connection: 0 offline, 1 2G, 2 3G, 3 4G, 4 Wi-Fi / wired. @tr Bir bağlantı için sinyal çubukları (0–4): 0 çevrimdışı, 1 2G, 2 3G, 3 4G, 4 Wi-Fi / kablolu. */
export function signalBars(n: Partial<NetworkInfo> | null | undefined, online = true): number {
  if (!online) return 0;
  const type = n?.type ?? "unknown", eff = n?.effectiveType ?? "unknown";
  if (type === "wifi" || type === "ethernet") return 4;
  return eff === "4g" ? 3 : eff === "3g" ? 2 : eff === "2g" || eff === "slow-2g" ? 1 : type === "cellular" ? 2 : 4;
}

/** `<DeviceStatus />`, `<DeviceStatus variant="detail" />`, `<DeviceStatus battery={{ level: 0.18, charging: false }} network={{ effectiveType: "3g" }} />` */
export function DeviceStatus(props: DeviceStatusProps): Element {
  const L = (): DeviceStatusLabels => props.labels ?? {};
  const browserOnline = signal(globalThis.navigator?.onLine !== false);
  onCleanup(on(globalThis.window, "online", () => browserOnline.set(true)));
  onCleanup(on(globalThis.window, "offline", () => browserOnline.set(false)));
  const shows = (part: "network" | "battery"): boolean => (val(props.show) ?? ["network", "battery"]).includes(part);
  const online = computed(() => val(props.online) ?? browserOnline());
  const net = computed<Partial<NetworkInfo>>(() => (props.network !== undefined ? val(props.network) ?? {} : device().network()));
  const battery = computed<BatteryInfo | null>(() => (props.battery !== undefined ? val(props.battery) ?? null : device().battery()));
  const bars = computed(() => signalBars(net(), online()));
  const known = computed(() => { const n = net(); return !online() || (n.type ?? "unknown") !== "unknown" || (n.effectiveType ?? "unknown") !== "unknown"; });
  const name = computed(() => {
    if (!online()) return L().offline ?? t`Offline`;
    const n = net(), type = n.type ?? "unknown";
    if (type === "wifi") return L().wifi ?? "Wi-Fi";
    if (type === "ethernet") return L().wired ?? t`Wired`;
    const eff = n.effectiveType ?? "unknown";
    if (eff !== "unknown") return eff === "slow-2g" ? "2G" : eff.toUpperCase();
    return type === "cellular" ? L().cellular ?? t`Mobile data` : L().online ?? t`Online`;
  });

  const barsIcon = h("svg", { class: () => cx("m-dstat-bars", `is-${bars()}`, !online() && "is-off"), viewBox: "0 0 20 16", "aria-hidden": "true" },
    ...[0, 1, 2, 3].map((i) => h("rect", { class: () => cx("m-dstat-bar", i < bars() && "is-on"), x: String(1 + i * 5), y: String(12 - i * 3.5), width: "3.4", height: String(3.5 + i * 3.5), rx: "1" })),
    h("path", { class: "m-dstat-slash", d: "M2 1l16 14" }));
  const netPart = (): unknown => h("span", { class: "m-dstat-net", title: () => (known() ? name() : L().unknown ?? t`The browser does not tell the connection`) },
    barsIcon, h("span", { class: "m-dstat-name" }, name),
    () => (net().saveData ? h("span", { class: "m-dstat-save" }, L().saveData ?? t`Data saver`) : null));
  const pct = (b: BatteryInfo): string => `${Math.round(b.level * 100)}%`;
  const batPart = (): unknown => () => {
    const b = battery();
    if (!b) return h("span", { class: "m-dstat-bat is-unknown", title: L().unknown ?? t`The browser does not tell the battery level` }, h(BatteryGauge, { value: null, readout: false, size: 30, label: L().battery ?? t`Battery`, get motion() { return val(props.motion); } }), h("span", null, "—"));
    return h("span", { class: "m-dstat-bat" }, h(BatteryGauge, { value: () => battery()?.level ?? 0, charging: () => !!battery()?.charging, readout: "outside", size: 30, label: L().battery ?? t`Battery`, get motion() { return val(props.motion); } }));
  };
  const detail = (): unknown => {
    const row = (k: string, v: () => string): unknown => h("div", { class: "m-dstat-row" }, h("dt", null, k), h("dd", null, v));
    return h("dl", { class: "m-dstat-list" },
      shows("network") ? [
        row(L().connection ?? t`Connection`, () => name()),
        row(L().speed ?? t`Speed`, () => { const d = net().downlink; return online() && d != null ? `≈ ${d} Mbit/s` : "—"; }),
        row(L().latency ?? t`Latency`, () => { const r = net().rtt; return online() && r != null ? `${r} ms` : "—"; }),
        row(L().saveData ?? t`Data saver`, () => (net().saveData ? t`On` : t`Off`)),
      ] : null,
      shows("battery") ? [
        row(L().battery ?? t`Battery`, () => { const b = battery(); return b ? pct(b) : L().unknown ?? t`Unknown`; }),
        row(L().charging ?? t`Charging`, () => { const b = battery(); return b ? (b.charging ? t`Yes` : t`No`) : "—"; }),
      ] : null);
  };
  // spoken as one sentence: "Wi-Fi, battery 82%, charging"
  const spoken = (): string => [shows("network") ? name() : null, shows("battery") ? (() => { const b = battery(); return b ? `${L().battery ?? t`Battery`} ${pct(b)}${b.charging ? `, ${L().charging ?? t`Charging`}` : ""}` : null; })() : null].filter(Boolean).join(", ");
  return h("div", { class: () => cx("m-dstat", `is-${val(props.variant) ?? "pill"}`, !online() && "is-offline", val(props.class)), role: "group", "aria-label": t`Device status` },
    h("span", { class: "m-sr-only", role: "status" }, spoken),
    () => (val(props.variant) === "detail" ? [h("div", { class: "m-dstat-top", "aria-hidden": "true" }, shows("network") ? netPart() : null, shows("battery") ? batPart() : null), detail()]
      : h("div", { class: "m-dstat-top", "aria-hidden": "true" }, shows("network") ? netPart() : null, shows("battery") ? batPart() : null))) as Element;
}
