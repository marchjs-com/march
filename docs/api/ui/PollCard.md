`PollCard` is a poll in a card: a question, its answers and the votes. Before you vote the answers are choices; after it
every answer becomes a result bar that grows to its share while the percent rolls up, your choice gets a check and the
leading answer stands out. It also does multiple choice, changing your vote, an end time, final results and quizzes.

## When to use

- A question for a group or a community: where to meet, which date, which design.
- A quiz question with one right answer: set `correct`.
- Star ratings or a single like: use **Rating** or **LikeButton** instead.

## How it works

`options` is `{ id, label, votes, emoji?, voters? }[]`, read live: when others vote and the counts change, the bars
glide to the new shares. `voted` holds your vote ids (`bind:voted`, a signal, or kept inside).

- **Voting.** One tap votes (radio choices). With `multiple` the choices are checkboxes and a Vote button sends them.
  The vote shows at once (your counts go up), `onVote(ids)` is called, and a rejected promise rolls it back.
- **Results.** `results="after-vote"` (default) hides the bars until you voted; `"always"` shows them from the start;
  `"never"` shows only the total. `changeable` (default true) offers "Change vote".
- **Ending.** `closed` or a passed `endsAt` stops voting and shows "Final results"; before that the status line says
  when it ends.
- **Quiz.** With `correct`, your answer is final; the right answer turns green and a wrong pick red.

## Props

- `question`, `options`, `voted`, `setVoted`, `onVote`, `multiple`, `changeable`, `results`.
- `closed`, `endsAt`, `correct`, `author`, `anonymous`, `voters`, `color`, `footer`.
- `labels` — every text (`total(n)`, `left(date)`, `voted(labels)` …); `motion`, `reveal` — animations.

## Example

```tsx
import { PollCard } from "march/ui";

function MeetupPoll() {
  let $options = [{ id: "park", label: "Park", votes: 4 }, { id: "cafe", label: "Café", votes: 2, emoji: "☕" }];
  let $mine: string[] = [];
  return <PollCard question="Where do we meet on Saturday?" options={$options} bind:voted={$mine}
    onVote={(ids) => api.vote("meetup", ids)} endsAt={nextFriday()} />;
}
```

## Common mistakes

- Adding your own vote to `options` and also letting PollCard count it: PollCard adds your vote optimistically and drops
  that layer as soon as `options` changes, so send counts that include your vote once the server has it.
- Using it for a rating scale: a poll compares answers; for 1–5 stars use Rating.
