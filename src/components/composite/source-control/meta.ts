import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SourceControl",
  status: "experimental",
  category: "composite",
  barrel: false,
  since: "0.1.0",
  summary: "The git panel of an IDE on march/git: changes with hunk staging, commit / amend, conflict resolver, history graph, branches, tags, stashes, sync and GitHub (repo creation, pull requests).",
  composedOf: ["Button", "IconButton", "Menu", "Textarea", "TextInput", "PasswordInput", "Checkbox", "Badge", "Empty", "Spinner", "Skeleton", "Tabs"],
  behaviors: ["march/git", "openDialog / confirm / toast (overlays)", "march/vault tokens", "keyed list (For)", "Ctrl+Enter commit"],
  hubs: [],
});
