import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "QrCode",
  status: "experimental",
  category: "data",
  since: "0.4.0",
  summary: "QR code as SVG from march/qr: square, rounded or dotted modules, finder eyes in their own shape and colour, a logo in a cleared centre (error correction H), a caption; dark on a light card so it scans in dark mode; a new value reveals in a wave from the centre.",
  composedOf: ["Picture"],
  behaviors: ["motion engine (play: wave reveal, leave)", "march/qr (encoder)"],
  hubs: [],
});
