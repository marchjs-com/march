import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CertificateMaker",
  status: "experimental",
  category: "events",
  since: "0.4.0",
  summary: "Participation certificates for a list of names: one design (classic double frame, modern band or minimal; accent; a turning seal), the words and up to three signers; one landscape page per name in PrintPreview, printed or saved as PDF at once; an optional verification QR code per name.",
  composedOf: ["PrintPreview", "QrCode", "Segmented", "Swatch", "TextInput", "Textarea"],
  behaviors: ["motion engine (play)"],
});
