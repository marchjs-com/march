// A manager's event reporter: publisher("undo")("change", detail) is emit("undo", "change", detail), which publishes
// to the `managers` channel (topic "undo:change") and to "managers.undo" (manager.ts).
import { emit } from "./manager.ts";
export { managerChannelOf, type ManagerChannelMessage } from "./manager.ts";

/** Returns a reporter for one manager: `publisher("cart")("add", detail)` publishes `cart:add` on the `managers` channel and `{ type, detail }` on `managers.cart`. Use it when you write your own manager. */
export function publisher(name: string): (type: string, detail?: unknown) => void {
  return (type, detail) => emit(name, type, detail);
}
