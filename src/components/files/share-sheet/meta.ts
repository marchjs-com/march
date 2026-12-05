import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ShareSheet",
  status: "experimental",
  category: "files",
  since: "0.4.0",
  summary: "Share done well everywhere: the system share sheet first where it exists (files too), and where it does not or fails, a bottom sheet of our own with a preview card, the link with Copy, e-mail, text message, a QR code to scan with another device and your own targets; share() is the same without the sheet. No third-party scripts or brand buttons: targets are links you choose.",
  composedOf: ["Drawer", "CopyButton", "QrCode", "Button"],
});
