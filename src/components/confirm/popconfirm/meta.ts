import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Popconfirm",
  status: "experimental",
  category: "confirm",
  since: "0.4.0",
  summary: "A small confirm popover beside the button it guards: a question, an optional line, Cancel / Confirm (Delete in the danger tone, Cancel focused first), async onConfirm that stays open and busy, then closes or shows the error; Escape and an outside press cancel, focus moves in and back, any placement.",
  composedOf: ["Popover", "Button"],
  behaviors: ["Popover (floating, dismiss, focus in and back)"],
});
