import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ListenTogether",
  status: "experimental",
  since: "0.3.0",
  summary: "Listen in sync with others (march/av/sync): who is listening, \"In sync\" or how many ms off, an invite link, the host's \"only I control\" switch and reactions that burst up for everyone; across tabs by default, a WebSocket across devices.",
  category: "social",
  composedOf: ["AvatarGroup", "ReactionPicker", "MomentShare", "Badge", "Toggle", "Button"],
  behaviors: ["motion engine"],
  hubs: [],
});
