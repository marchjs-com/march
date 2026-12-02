// Browser APIs the editor uses that the TypeScript DOM library does not describe (yet): the
// prefixed Web Audio constructor of older Safari, and the EyeDropper API (Chromium). Each is optional:
// the code checks that it exists before using it.

interface EyeDropperResult { sRGBHex: string }
interface EyeDropperApi { open(options?: { signal?: AbortSignal }): Promise<EyeDropperResult> }

interface Window {
  webkitAudioContext?: typeof AudioContext;
  EyeDropper?: new () => EyeDropperApi;
}
