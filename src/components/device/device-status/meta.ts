import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "DeviceStatus",
  status: "experimental",
  category: "device",
  since: "0.4.0",
  summary: "The battery and the connection at a glance, like a phone's status bar: signal bars with the connection's name (Wi-Fi, wired, 4G … offline with a slash) and a data-saver mark beside a BatteryGauge that springs to the level and shows charging; values from the device manager or your props, \"unknown\" where the browser does not tell; a detail view lists speed and latency.",
  composedOf: ["BatteryGauge"],
  behaviors: ["march/managers/device"],
});
