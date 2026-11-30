// Spacer (march/ui): its own module so a top bar does not pull in the rest of app.ts (menus, dialogs).
import "./spacer.css";
import { h } from "../../../dom/h.ts";

/** An empty element that takes the free space of a flex row or column, pushing the items after it to the end. */
export function Spacer(_props: Record<string, never> = {}): Element {
  return h("span", { class: "m-spacer", "aria-hidden": "true" });
}
