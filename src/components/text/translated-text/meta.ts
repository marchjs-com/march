import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TranslatedText",
  status: "experimental",
  category: "text",
  since: "0.4.0",
  summary: "Text in the reader's language with a Show original switch: the translation given or from your hook (nothing sent anywhere by default), loading skeleton, failure with retry, each version with its own lang and direction, crossfade.",
  composedOf: ["Button", "Skeleton"],
  behaviors: ["translate hook", "motion engine"],
});
