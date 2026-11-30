`bucket(id, salt)` turns a user id and a flag name into a stable number from 0 to 99. It is the small building block
behind gradual rollouts and A/B tests: "show the new checkout to 25 % of users" means "show it to users whose bucket for
that flag is below 25". The same user and the same salt always give the same number, on every device and every reload,
so a person does not flip between old and new.

## When to use

- You write your own rollout logic outside `flags` (a server-side or analytics split) and want it to match the client's.
- You test which side of a split an id falls on.
- In app code, prefer `flags()` with `{ percent }` or `{ variants }` rules; they call `bucket` for you.

## Parameters and returns

`bucket(id: string, salt: string): number`. `id` is the stable identity (user id, or the random id `flags` keeps in local
storage); `salt` separates experiments: the same user lands in an independent bucket for each salt. By default `flags`
uses the flag's name as the salt; give a rule an explicit `salt` to make two flags share the same split. The function
hashes `"salt:id"` with FNV-1a and returns `hash % 100`. It has no side effects.

In `flags`: `{ percent: 25 }` is on when `bucket < 25`; `{ variants: { control: 50, annual: 50 } }` walks the variants
in order, subtracting each weight from the bucket until it fits.

## Example

```ts
import { bucket } from "march/managers";

bucket("user-42", "newCheckout");   // the same number every time, 0..99

// A deterministic 10 % rollout, same on client and server
const inRollout = (userId: string) => bucket(userId, "newCheckout") < 10;
```

## Common mistakes

- Using a changing id (a session id, a fresh random value): the person moves between buckets. Use a stable one.
- Reusing one salt for different experiments: the same users end up in every test. Give each its own salt.
- Treating it as security: it is a fast, non-cryptographic hash; do not use it to hide anything.
