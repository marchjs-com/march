import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TermsAccept",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "Scroll-to-accept terms: the text in a focusable scroll box (children or sections), a reading line, a \"Scroll to the end\" button, Accept (or a checkbox) unlocked once the end was seen (IntersectionObserver sentinel and scroll position, so keyboard scrolling counts), version and date, print / download hooks; accepting is announced and calls onAccept(version).",
  composedOf: ["Button", "IconButton", "Checkbox", "Progress", "Alert", "LiveStatus"],
  behaviors: ["motion engine", "IntersectionObserver (whenVisible)", "injected clock (now)"],
});
