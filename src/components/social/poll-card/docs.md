# PollCard

A poll in a Card. Before you vote the options are choices: one tap votes, or with `multiple` you pick several and press
Vote. After it every option turns into a result bar that grows to its share while the percent rolls up, your choice
gets a check, the leader stands out, voter avatars sit on the bar, and the total rolls too. Quiz mode (`correct`) marks
the right answer and yours. Votes show at once and roll back when `onVote` rejects; others' votes (a live `options`
change) glide the bars. Voting ends at `endsAt` ("Ends in 2 days") or when `closed`.

```tsx
<PollCard question="Where do we meet on Saturday?" options={$options} bind:voted={$mine}
  onVote={(ids) => api.vote(pollId, ids)} endsAt={friday} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `question` | string / node | — | |
| `options` | `{ id, label, votes, emoji?, voters? }[]` | — | live: the bars glide |
| `voted` | string[] | — | your votes (`bind:voted` or kept here) |
| `onVote` | `(ids) => unknown` | — | optimistic, rolled back on reject; `[]` takes it back |
| `multiple` | boolean | false | pick several, then Vote |
| `changeable` | boolean | true | "Change vote" |
| `results` | `after-vote` `always` `never` | `after-vote` | when the bars show |
| `closed` | boolean | false | "Final results", no voting |
| `endsAt` | Date | — | "Ends in 2 days"; closes by itself then |
| `correct` | option id | — | quiz: right answer shown after you answer |
| `author` | `{ name, src?, color? }` | — | who asks |
| `anonymous` | boolean | false | "Anonymous" |
| `voters` | boolean | true | voter avatars on each result |
| `color` | ColorToken | primary | the bars |
| `footer` | node | — | under the card |
| `labels` | PollLabels | — | vote, change, final, quiz, anonymous, pick, `total(n)`, `left(date)`, `voted(labels)` |
| `motion` | boolean / `"none"` | true | |
| `reveal` | NamedMotion | rise, staggered | results appearing; false: at once |
| `class` | string | — | on the root (`m-poll`; parts `m-poll-question`, `-option`, `-bar`, `-pct`, `-foot`) |

## Accessibility

The options are a `radiogroup` (or a group of `checkbox`es with `multiple`) named by the question, moved with the arrow
keys (roving focus) and chosen with Enter or Space. Results are a list; each percent says "12 votes, 40%". Your vote is
announced; the status line (total, end time) is a polite live region.

## Motion

Bars grow from zero with a stagger and the percents roll when the results first show; later changes glide. The card
bounces softly when your vote lands. `reveal` is replaceable or off; reduced motion, global speed and pause apply.

## Composed of

Card, Progress, CountRoll, Avatar, AvatarGroup, Button, Badge.
