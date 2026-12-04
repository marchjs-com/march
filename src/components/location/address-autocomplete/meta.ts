import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "AddressAutocomplete",
  status: "experimental",
  since: "0.4.0",
  summary: "Address search on a Combobox with your service as a hook: debounced, stale requests aborted, matched text highlighted, recent picks first.",
  category: "location",
  composedOf: ["Combobox", "Spinner"],
  behaviors: [],
  hubs: [],
});
