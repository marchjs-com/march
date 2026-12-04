import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ProfilePicker",
  status: "experimental",
  since: "0.4.0",
  summary: "The \"Who's watching?\" screen: rounded-square avatars in each profile's colour pop in with a stagger, a kids profile wears a multi-colour HADİ ring and a tag, a locked profile asks for its PIN (a wrong code shakes and is announced), manage mode edits; arrows move, Enter picks.",
  category: "video",
  composedOf: ["Avatar", "Button", "Badge", "Dialog", "CodeInput", "LiveStatus"],
  behaviors: ["roving focus", "motion engine"],
  hubs: [],
});
