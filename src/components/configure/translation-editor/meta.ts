import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TranslationEditor",
  status: "experimental",
  category: "configure",
  since: "0.4.0",
  summary: "Translate an app's texts key by key: rows of key, source and an in-place translation; a progress bar per language; all / missing / plural filters and a search; plural messages list the categories the target language needs (Intl.PluralRules) and the ones missing; a preview formats the text for sample numbers, right to left where the language is.",
  composedOf: ["ChoicePicker", "Segmented", "SearchBox", "Textarea", "Progress", "Badge"],
  behaviors: ["Intl.PluralRules", "motion engine (play)"],
});
