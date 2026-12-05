import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BoardingPass",
  status: "experimental",
  category: "life",
  since: "0.4.0",
  summary: "A ticket for the gate: a coloured band with the carrier, number and status (boarding pulses), the big codes joined by a dashed arc the plane, train or bus flies along to its progress, the facts (gate, boarding, seat, zone), a perforated stub with a QR code; it flips to its back for details; add-to-wallet is a hook.",
  composedOf: ["QrCode", "Badge", "Button", "IconButton", "KeyValue"],
  behaviors: ["motion engine (play)"],
});
