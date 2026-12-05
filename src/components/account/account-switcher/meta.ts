import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "AccountSwitcher",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "The account and workspace switcher: a trigger (Avatar, name, workspace; Avatar only on a rail) opens every signed-in account with its workspaces (plan, unread count, current one checked), search when there are many, arrows and type-ahead; switching, adding, creating and signing out are hooks with a busy state.",
  composedOf: ["Popover", "Button", "IconButton", "Avatar", "Badge", "ListRow", "SearchBox", "Spinner", "Alert", "Empty", "CheckMark"],
  behaviors: ["roving focus", "type-ahead", "motion engine", "hook props (UI only)"],
});
