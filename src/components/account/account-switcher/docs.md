# AccountSwitcher

The account and workspace switcher of a sidebar or top bar. The trigger shows who and where you are (Avatar, name,
workspace); `compact` leaves only the Avatar for a narrow rail. It opens a Popover with every signed-in account
(Avatar, name, e-mail) and its workspaces (logo or initials, plan Badge, unread count), the current one checked. With
many rows a search field filters accounts and workspaces. UI only: switching, adding an account, creating a workspace
and signing out are hook props; a returned promise shows a spinner on its row and a rejection shows its message.

```tsx
import { AccountSwitcher } from "march/account";

let $where = { account: "ada", workspace: "acme" }
<AccountSwitcher bind:value={$where}
  accounts={[
    { id: "ada", name: "Ada Lovelace", email: "ada@example.com", workspaces: [
      { id: "acme", name: "Acme", plan: "Pro", unread: 3 },
      { id: "lab", name: "Lab", plan: "Free" },
    ] },
    { id: "alan", name: "Alan Turing", email: "alan@example.com" },
  ]}
  onSwitch={(to) => api.switchTo(to)}
  onAddAccount={() => openSignIn()} onCreateWorkspace={(a) => openNewWorkspace(a.id)}
  onSignOut={(a) => api.signOut(a.id)} onSignOutAll={() => api.signOutAll()} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `accounts` | `SwitcherAccount[]` / accessor | | `{ id, name, email, avatar, workspaces: [{ id, name, image, icon, plan, planTone, unread }] }` |
| `value` | `{ account, workspace }` | first account | where you are (`bind:value`, a signal or a value); `setValue`, `onChange` |
| `onSwitch` | `(to, account, workspace) => Promise?` | | the switch; busy row while it runs, the error on reject (you stay where you were) |
| `onAddAccount` | `() => Promise?` | | "Add account" in the foot |
| `onCreateWorkspace` | `(account) => Promise?` | | "Create workspace" under each account |
| `onSignOut` | `(account) => Promise?` | | a sign-out button on each account |
| `onSignOutAll` | `() => Promise?` | | "Sign out of all accounts" in the foot |
| `compact` | `boolean` | `false` | the trigger shows only the Avatar (a rail) |
| `search` | `boolean` · `number` | `7` | the search field: always, never, or from that many rows |
| `placement` | placement | `bottom-start` | side of the panel |
| `labels` | `{ trigger(a, w), panel, search, empty, addAccount, createWorkspace, signOut(a), signOutAll, unread(n), switching(n), switched(n), failed }` | translated | every text |
| `renderTrigger` | `(account, workspace) => node` | | the trigger's content |
| `renderWorkspace` | `(workspace, account) => node` | | a workspace row's title |
| `chevronIcon`, `addIcon`, `signOutIcon` | icon · `false` | built-in | the icons |
| `motion` | `pop` · `fade` · `slide` · `none` · `false` · `(avatar) => playback` | `pop` | how the trigger shows a finished switch; off also opens the panel without movement |
| `class`, `panelClass` | | | |

## Accessibility

The trigger is a button with `aria-haspopup="dialog"` and `aria-expanded`, named "Switch account. Ada Lovelace,
Acme" (`labels.trigger`); ArrowDown / ArrowUp open it. The panel is a dialog named "Accounts"; each account is a
named group. Focus starts in the search field when there is one, otherwise on the current row. ArrowUp / ArrowDown,
Home and End move between the rows and buttons, typing letters jumps to the next row whose name starts with them
(type-ahead), Enter or Space switches, Escape closes and returns focus to the trigger. The current row has
`aria-current="true"` and a check; a busy row has `aria-busy="true"` and a spinner. "Switching to Acme…" and "Switched
to Acme" are announced in a polite live region; a failure is shown as an alert in the panel. Unread counts are
spoken as "3 unread". With reduced motion or `motion={false}` nothing moves.

## Composed of

Popover (the panel), Button (trigger, foot), IconButton (sign out), Avatar (people and workspaces), Badge (plan, unread),
ListRow (rows), SearchBox, Spinner (busy), Alert (errors), Empty (no match), CheckMark (the current one).
