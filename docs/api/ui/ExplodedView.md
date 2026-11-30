`ExplodedView` takes the content it holds apart, like an exploded drawing in a manual, and puts it back together. It
tilts the content in 3D and lifts parts of it into floating plates with name tags, so a viewer can see what a
component is made of: the avatar, the text and the like button of a post card, or the shadow, surface, content and
focus ring of a single button. Nothing is drawn twice: the very elements on screen move, so their state, focus and
listeners stay as they were.

## When to use

- Documentation, a design-system site or an onboarding tour that explains how a component is built.
- A component inspector: let people press a plate to select that part (`onPick`) and highlight it (`active`).
- Showing two states side by side, or animating a component's own transitions: that is not this; use the component
  itself, or the motion APIs.

## How it works

ExplodedView has two modes, chosen by `parts`:

- **Parts mode** (`parts` given): every element inside the content that matches a part's `selector` becomes a plate
  with a dashed edge and a shadow, lifted `level` steps above the plate it sits on; a plate inside a plate rises on top
  of it. A part with a `label` gets a name tag.
- **Layers mode** (no `parts`): one element (the first child, or the one `target` selects) opens into its layers:
  shadow, surface, content and focus ring. The shadow, surface and ring plates are plain boxes that copy the element's
  computed shadow, background, border and radius; the element itself becomes the content plate. The rest of the
  content fades back.

When `open` turns true the plates are marked with `data-m-xv` attributes (not classes, so a component that rewrites its
class keeps them), measured, and then lifted with CSS `translate` while the box tilts (`rotateX` / `rotateZ`); turning it
false lowers them and removes the marks when they have landed. While apart the content is scaled down to `fit`, and the
box grows margins so the tilted stack does not cover its neighbours. A change of the content, of `parts` / `target`, or
a resize while apart triggers a new measurement. The MutationObserver, the size observer and the timer are cleaned up
with the component.

## Props

- `open` / `bind:open` — apart (`true`) or together. A value, a signal or an accessor. Default `false`. ExplodedView
  never changes it itself: you open and close it.
- `parts` — `{ selector, label?, id?, level? }[]`; reactive. `id` (default: the label, else the selector) is what
  `onPick` reports and `active` compares; `level` (default 1) is how many steps the plate rises.
- `target` — layers mode: a selector for the element to take apart. Default: the first element of the content.
- `layers` — layers mode: `{ shadow?, surface?, content?, ring? }`, a name per layer or `false` to leave it out.
  Defaults: Shadow, Surface, Content, Focus ring (translated). The shadow plate appears only when the element has one.
- `tags` — `false` hides the name tags. Default `true`.
- `gap` — px between two plates. Default `26`.
- `tilt` — `{ x?, z? }` in degrees: `x` leans it back (default `52`), `z` turns it (default `-30`, mirrored in
  right-to-left pages).
- `fit` — while apart, the content is scaled so its longer side is at most this many px. Default `420`; `false`: never.
- `motion` — `"smooth"` (default), `"spring"` (overshoots a little), `"none"` or `false` (instant).
- `active` — the id of the plate to show as chosen (a solid accent outline); reactive. In layers mode the ids are
  `"shadow"`, `"surface"`, `"content"`, `"ring"`.
- `label` — accessible name while apart. Default "Exploded view" (translated).
- `class` — extra class on the root (`.m-xv`).
- `children` — the content to take apart.

## Events

`onPick(id, element)` fires when a plate is pressed while apart. Presses do not reach the content then: a click on a
button inside does not run its handler, it only picks the plate.

## Example

```tsx
import { ExplodedView, PostCard, Toggle, Badge, type Post } from "march/ui";

function HowAPostIsBuilt(props: { post: Post }) {
  let $apart = false;
  let $picked: string | null = null;
  return <div class="anatomy">
    <Toggle bind:value={$apart} label="Take it apart" />
    <ExplodedView bind:open={$apart} active={$picked} onPick={(id) => { $picked = id; }}
      parts={[
        { selector: ".m-avatar", label: "Avatar" },
        { selector: ".m-post-body", label: "Text" },
        { selector: ".m-like", label: "LikeButton", level: 2 },
      ]}>
      <PostCard post={props.post} />
    </ExplodedView>
    {/* the part chosen on the plates */}
    <Badge>{$picked ?? "Press a plate"}</Badge>
  </div>;
}
```

## Accessibility and keyboard

Together, ExplodedView adds nothing: the content is exactly as accessible as before. Apart, the root becomes a `group`
named by `label`; the ghost plates and the name tags are hidden from assistive technology, because they repeat what the
content says. Keyboard focus stays in the content; plates are picked with the pointer. The movement is CSS transitions,
so the reduced-motion setting makes it instant.

## Common mistakes

- A selector that matches nothing (a class the component does not use): no plate rises and nothing warns. Check the
  component's classes in the browser's inspector, or its docs' list of parts.
- Expecting the content to stay usable while apart: presses only pick plates. Close the view to use it.
- Putting it in a container with `overflow: hidden`: the tilted stack needs room above and to the side and gets cut.
- Taking apart content that animates its own `translate`: ExplodedView moves the plates with that property, so the two
  fight while apart.
