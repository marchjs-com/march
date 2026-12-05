import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "SpriteAnimation",
  status: "experimental",
  category: "animation",
  since: "0.4.0",
  summary: "Frame-by-frame animation from a sprite sheet (frames in a grid): the sheet moves under a frame-sized window with a transform on the motion clock (global speed and Stop all apply); loop, ping-pong or once, at any frame rate; plays while on screen, on hover, always or when you say; bind:frame scrubs it; pixel-art scaling stays crisp.",
  composedOf: [],
  behaviors: ["motion engine (onFrame)"],
});
