import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SafeEmbed",
  status: "experimental",
  since: "0.3.0",
  summary: "Privacy-friendly video embed in two steps: a poster and a notice first (nothing loads from the provider), the player on its privacy host only after a click; consent manager, CSP fallback link.",
  category: "library",
  composedOf: ["IconButton", "Button", "Checkbox", "Picture", "Spinner"],
  behaviors: ["consent", "fixed-origin frame"],
  hubs: [],
});
