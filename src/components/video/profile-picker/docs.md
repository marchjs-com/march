# ProfilePicker

The "Who's watching?" screen of a streaming app. Each profile is a big rounded-square avatar in its own theme colour;
they pop in one after another. A kids profile wears a playful ring in the HADİ colours and a "Kids" tag; a locked
profile shows a lock and asks for its PIN in a small dialog (a `CodeInput`): a wrong code shakes the boxes and is
announced, the right one lets the profile in. Manage mode puts a pencil on every avatar and a press calls `onEdit`.
On a pick the chosen avatar grows and the others fade, then `onPick` runs.

```tsx
<ProfilePicker
  profiles={[{ id: "1", name: "Deniz", color: "brand-blue" }, { id: "2", name: "Minik", kids: true },
             { id: "3", name: "Ece", locked: true, maxRating: "16+" }]}
  verifyPin={(p, code) => api.checkPin(p.id, code)}
  onPick={(p) => router.go(`/browse?profile=${p.id}`)}
  onAdd={() => $adding = true} onEdit={(p) => $editing = p} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `profiles` | `{ id, name, avatar?, color?, kids?, locked?, maxRating? }[]` | — | `color` is a theme token |
| `onPick` | `(profile) => void` | — | after the PIN and the pick animation |
| `onAdd` | `() => void` | — | shows the "Add profile" tile |
| `manage` | boolean (`bind:manage`) | own state | manage mode: pencils, a press calls `onEdit` |
| `manageButton` | boolean | `true` | the "Manage profiles" / "Done" toggle |
| `onEdit` | `(profile) => void` | — | a press in manage mode |
| `verifyPin` | `(profile, code) => boolean \| Promise<boolean>` | — | without it a locked profile is picked at once |
| `pinLength` | number | `4` | digits of the PIN |
| `heading` | string or `false` | "Who's watching?" | `false`: the section is named by it instead |
| `kidsTag` / `kidsRing` / `lockMark` | boolean | `true` | turn each part off |
| `size` | md, lg, xl | lg | avatar size |
| `motion` | pop, fade, `false` | pop | pop-in stagger, pick grow, wrong-PIN shake; reduced motion: none |
| `labels` | `{ heading, add, manage, done, kids, edit, locked, pinTitle, pinHint, wrongPin, maxRating }` | `t` texts | |
| `class` | class | — | parts: `m-profiles-title`, `m-profiles-grid`, `m-profile-tile`, `m-profile-face`, `m-profile-ring`, `m-profile-avatar`, `m-profile-name`, `m-profile-kids`, `m-profile-lock`, `m-profile-edit`, `m-profile-add`, `m-profiles-manage`, `m-profile-pin` |

## Accessibility

The avatars are real buttons in a list with one Tab stop; arrows (mirrored in RTL), Home and End move between them,
Enter or Space picks. Each name includes "Kids" / "PIN locked" and, in manage mode, "Edit". The PIN dialog traps
focus, Escape closes it, its code boxes are labelled, and a wrong code is said at once (an assertive live region).
