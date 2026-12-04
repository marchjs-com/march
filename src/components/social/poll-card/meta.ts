import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "PollCard",
  status: "experimental",
  category: "social",
  since: "0.4.0",
  summary: "A poll in a Card: choices before the vote (one tap, or pick several then Vote), result bars that grow to their share with rolling percents after it, your choice and the leader marked, voter avatars, change vote, an end time or closed state, quiz mode with the right answer; optimistic votes with rollback, live votes glide.",
  composedOf: ["Card", "Progress", "CountRoll", "Avatar", "AvatarGroup", "Button", "Badge"],
  behaviors: ["motion engine (play: reveal, vote bounce)", "roving focus", "announcer (your vote)"],
  hubs: [],
});
