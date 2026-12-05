import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "InviteMembers",
  status: "experimental",
  category: "account",
  since: "0.4.0",
  summary: "Invite teammates: e-mail tokens typed or pasted (invalid ones marked), a role with its description, an optional message, seats left (over the limit disables Send and says why), Send with a result per address, pending invitations with Resend / Revoke and how long ago, and an invite link to copy with its expiry; every action a hook.",
  composedOf: ["TagInput", "ChoicePicker", "Textarea", "TextInput", "Button", "CopyButton", "Badge", "Avatar", "ListRow", "PanelHeader", "Progress", "Empty"],
  behaviors: ["motion engine", "hook props (UI only)"],
});
