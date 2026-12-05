import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ImageHotspots",
  status: "experimental",
  category: "photo",
  since: "0.4.0",
  summary: "A picture with tappable spots: shop-the-look product tags, machine parts, places on a map, people in a photo; pins sit at a share of the picture's size (they stay on their thing at any width), pulse on the motion engine or show as small tags with title and price; a press opens a Popover card with a picture, title, price, a line and a link; Show tags reveals every label; arrows walk the pins.",
  composedOf: ["Popover", "Picture", "Button"],
  behaviors: ["motion engine (play, endless pulse)", "ui/focus roving"],
});
