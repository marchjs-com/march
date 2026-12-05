# InviteMembers

Invite teammates. E-mail addresses are typed or pasted as tokens: a pasted list splits at commas, semicolons, spaces
and new lines; addresses that are not valid stay as red tokens and hold Send back with the reason. A role is picked
for the invite (its description shows under the picker), a personal message is optional, and the seats left are shown
("2 of 5 seats left"): more addresses than seats disables Send and says why. Send is a hook; its answer gives a result
per address (sent, already a member, failed), the sent ones leave the field and the failed ones stay. Pending
invitations show how long ago they went out (from an injected `now`) with Resend and Revoke, and an invite link can be
copied with its expiry. UI only: every action is a hook prop; a returned promise shows a busy button, a rejection its
message.

```tsx
import { InviteMembers } from "march/account";

<InviteMembers seatsLeft={2} seatsTotal={5}
  onSend={({ emails, role, message }) => api.invite(emails, role, message)}
  pending={invites} onResend={(i) => api.resend(i.id)} onRevoke={(i) => api.revoke(i.id)}
  inviteLink={{ url: joinUrl, expiresAt: linkExpiry }} onResetLink={() => api.newLink()} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `onSend` | `({ emails, role, message }) => Promise<InviteResult[] \| void>` | | required; results `{ email, status: "sent" \| "member" \| "failed", error }`, nothing = all sent |
| `roles` | `{ value, label, hint }[]` | Admin, Member, Guest | the roles; `hint` shows under the picker |
| `defaultRole` | `string` | `member` | the role picked at first |
| `seatsLeft`, `seatsTotal` | `number` | | "2 of 5 seats left"; more valid addresses than `seatsLeft` disables Send |
| `message` | `boolean` | `true` | the personal message field |
| `validate` | `(email) => boolean \| string` | e-mail shape | a text is the reason shown to screen readers |
| `pending` | `{ id, email, role, sentAt }[]` | | the pending list (not shown without it) |
| `onResend`, `onRevoke` | `(invite) => Promise?` | | buttons on each pending row |
| `now` | `Date` · `number` · accessor | when drawn | "now" for "Sent 3 days ago" and the expiry; inject it (tests, a clock signal) |
| `inviteLink` | `{ url, expiresAt }` | | the link to copy (CopyButton) with "Expires in 5 days" |
| `onResetLink` | `() => Promise?` | | "New link" |
| `onEmailsChange` | `(emails) => void` | | the tokens changed |
| `renderPending` | `(invite) => node` | | a pending row's title |
| `sendIcon`, `resendIcon`, `revokeIcon`, `linkIcon` | icon · `false` | built-in | the icons |
| `labels` | `{ emails, placeholder, role, message, messagePlaceholder, send, seats(l, t), needEmail, invalid(list), overSeats(n, l), sent, member, failedResult, results, pending, sentAgo(w), noPending, resend, revoke, link, expires(w), resetLink, failed }` | translated | every text |
| `motion` | `rise` · `fade` · `pop` · `none` · `false` · `(el) => playback` | `rise` | how the results come in; off also stops the seats bar gliding |
| `class` | | | |

## Accessibility

Each field has a visible label (Field); the role picker is a radio group whose description is the field's help. The
tokens are a list (TagInput: arrows between tokens, Backspace / Delete removes one); an invalid token also says why to
screen readers ("Not a valid e-mail address"). When Send is off, the reason is written next to it, linked with
`aria-describedby` and announced politely. Busy buttons have `aria-busy`; the results are a status region; errors are
alerts. Resend and Revoke are named with the address ("Revoke: eve@example.com"). Ctrl / ⌘ + Enter anywhere inside
sends. With reduced motion or `motion={false}` nothing moves.

## Composed of

TagInput (addresses), ChoicePicker (role), Textarea (message), TextInput (the link), Button, CopyButton, Badge
(results, count), Avatar, ListRow (rows), PanelHeader (headings), Progress (seats), Empty (no pending).
