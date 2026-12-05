import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "ContactForm",
  status: "experimental",
  category: "company",
  since: "0.4.0",
  summary: "Get in touch with the office beside it: name, e-mail, optional phone, a topic, the message and privacy consent, checked on send (errors under fields, the first wrong one focused and shaken); onSubmit as a promise with busy, failure and a thank-you with a drawn check; a MapView with the office marker (your tiles), address, hours and links.",
  composedOf: ["Field", "TextInput", "Textarea", "ChoicePicker", "Checkbox", "Button", "Alert", "CheckMark", "MapView"],
  behaviors: ["motion engine (play)"],
});
