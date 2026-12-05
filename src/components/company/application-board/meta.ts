import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ApplicationBoard",
  status: "experimental",
  category: "company",
  since: "0.4.0",
  summary: "The hiring pipeline on a Kanban: stages as columns with counts, candidate cards (Avatar, name, position, a read-only Rating, days in the stage, tags); drag or Alt + arrows moves a card, writing bind:candidates and calling onMove; a search and a position filter narrow the board.",
  composedOf: ["Kanban", "Avatar", "Rating", "Badge", "SearchBox", "ChoicePicker"],
  behaviors: ["Kanban drag and keyboard moves"],
});
