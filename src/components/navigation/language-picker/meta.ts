import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "LanguagePicker",
  status: "experimental",
  since: "0.4.0",
  summary: "The language switch of a site or app on March's i18n: lists the languages the app has (or yours) in their own names, applies a choice (lazy pack, <html lang dir>), remembers it and starts a first visit in the browser's language; a top-bar menu, a select, a footer row or a searchable list with the visitor's languages and recent picks on top.",
  category: "navigation",
  composedOf: ["Menu", "Select", "Button", "Popover", "SearchBox", "OptionList"],
  behaviors: [],
  hubs: [],
});
