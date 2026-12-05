import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "Itinerary",
  status: "experimental",
  category: "life",
  since: "0.4.0",
  summary: "A trip day by day: each day a Disclosure with its date and stop count, the stops on a Timeline with kind icons (flight, train, stay, food, sight), place buttons for a map, notes and the way to the next stop; with now, past stops go quiet, the current one pulses and today opens; stops wave in.",
  composedOf: ["Disclosure", "Timeline", "Button", "Badge"],
  behaviors: ["motion engine (play)"],
});
