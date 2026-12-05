import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "BadgeDesigner",
  status: "experimental",
  category: "events",
  since: "0.4.0",
  summary: "Name badges and labels for an event: people typed or pasted one per line, a size (card, lanyard, sticker label) in real millimetres, a layout, an accent band, the event's name and a QR code per person; every badge on PrintPreview sheets with cut lines, ready to print or save as PDF.",
  composedOf: ["PrintPreview", "QrCode", "Segmented", "Swatch", "Toggle", "TextInput", "Textarea"],
  behaviors: ["motion engine (play)"],
});
