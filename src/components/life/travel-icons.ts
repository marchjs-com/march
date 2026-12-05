// Travel glyphs shared by the everyday components of march/life (Itinerary, BoardingPass): a plane, a train, a bed, a
// fork and knife, a camera. Drawn on the 24 × 24 stroke grid of March's own icons (defineIcon), not taken from a pack,
// so a page that shows a boarding pass does not download an icon set.
import { defineIcon, type IconDef } from "../../icons/svg.ts";

export const planeIcon: IconDef = defineIcon("travel-plane", ["M2.5 13.5 21 8.5a1.6 1.6 0 0 1 .8 3L4.5 16.5Z", "M9 11.6 7 4.5h2.5l5 5.5", "M11 15l2 4.5h2.5l1-6.2", "M4.4 12.9 3 9h2l2.4 3.3"]);
export const trainIcon: IconDef = defineIcon("travel-train", ["M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z", "M4 11h16", "M12 3v8", "M8 21l2-3", "M16 21l-2-3", "o:8,15,0.6", "o:16,15,0.6"]);
export const bedIcon: IconDef = defineIcon("travel-bed", ["M3 19V6", "M3 14h18v5", "M21 14v-2a3 3 0 0 0-3-3h-7v5", "o:7,11,1.6"]);
export const foodIcon: IconDef = defineIcon("travel-food", ["M6 3v7a2 2 0 0 0 4 0V3", "M8 10v11", "M17 21V3c-2 1.5-3 4-3 7a3 3 0 0 0 3 3"]);
export const cameraIcon: IconDef = defineIcon("travel-camera", ["M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z", "o:12,13,3.5"]);
