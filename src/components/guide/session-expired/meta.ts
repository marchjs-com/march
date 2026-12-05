import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SessionExpired",
  status: "experimental",
  category: "guide",
  since: "0.4.0",
  summary: "The \"your session has expired\" screen: a small drawn illustration that moves on the motion engine, the reason (expired, signed in elsewhere, revoked), who was signed in, a note that unsaved work is kept and a Sign in again hook (promise, busy, error); full page, overlay Dialog or inline card; can appear by itself when the session manager says the session expired.",
  composedOf: ["Empty", "Button", "Alert", "Card", "Dialog"],
  behaviors: ["motion engine (drawing loops, entrance)", "march/managers/session (watch, loaded lazily)"],
});
