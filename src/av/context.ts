// march/av context: the player a part sits in. VideoPlayer (and the other players) provide their handle, so a part
// drawn inside one of their slots finds it without a prop:
//
//   function SkipIntro() { const p = usePlayer(); return p ? <Button on:click={() => p.seek(90)}>Skip intro</Button> : null }
//   <VideoPlayer src="/ep1.webm" overlay={() => <SkipIntro />} />   // a function: it runs inside the player
import { context, useContext, type Context } from "../core/reactive.ts";
import type { MediaPlayer, VideoHandle } from "./types.ts";

/** The player around this code (VideoPlayer provides its VideoHandle). @tr Bu kodun içinde durduğu oynatıcı. */
export const playerContext: Context<MediaPlayer | null> = context<MediaPlayer | null>(null);

/**
 * The player whose slot this component is drawn in (null outside one). Typed as VideoHandle by default; inside an
 * audio player pass its handle type.
 * @tr Bu bileşenin içinde çizildiği oynatıcı (dışında null).
 */
export function usePlayer<T extends MediaPlayer = VideoHandle>(): T | null {
  return useContext(playerContext) as T | null;
}
