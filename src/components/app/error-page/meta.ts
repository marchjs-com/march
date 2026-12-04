import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ErrorPage",
  status: "experimental",
  since: "0.4.0",
  summary: "Full-page error states (404, 500, maintenance, offline, forbidden): a drawn illustration per kind that moves a little, code, title, text, next steps, a search box, a maintenance countdown and error details with a request id to copy.",
  category: "app",
  composedOf: ["Empty", "Button", "SearchBox", "Disclosure", "CodeView", "CopyButton"],
  behaviors: ["motion engine"],
  hubs: [],
});
