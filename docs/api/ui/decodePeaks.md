`decodePeaks(url, count?)` downloads an audio file, decodes it in the browser and boils it down to the numbers a
waveform needs: `count` peak heights from 0 to 1 and the file's duration in seconds. It is what `Waveform` does
internally when you give it `src`; call it yourself when you want the peaks without drawing them yet, for example to
store them next to a voice message on upload so later views can pass `peaks` and skip the download.

## Parameters

- `url` — address of the audio file. It is fetched with `fetch`, so it must be same-origin or served with CORS.
  Any format the browser can decode works (MP3, AAC/M4A, Ogg/Opus, WAV, FLAC in most browsers).
- `count` — how many peaks to compute. Default `1024`. Waveform resamples them to however many bars it draws, so
  1024 is enough for any width; use fewer to store less.

## Returns

A `Promise<{ peaks: Float32Array; duration: number }>`. Each peak is the highest absolute sample in its slice of the
file, over all channels, then the whole array is scaled so the loudest peak is exactly 1 (a silent file stays all
zeros). The promise rejects with `Error("unsupported")` when the browser has no `OfflineAudioContext` or `fetch`,
with `Error("HTTP 404")` (and so on) for a failed response, or with the decoder's error for a broken file.

## How it works

Decoding uses an `OfflineAudioContext`: it needs no user gesture, plays nothing and does not touch the shared
AudioContext. Results are cached per `count` and URL for the life of the page, and concurrent calls share one
download. A failed attempt is removed from the cache, so a later call tries again.

## Example

```ts
import { decodePeaks } from "march/ui";

async function attachVoice(file: File, upload: (f: File) => Promise<string>) {
  const url = await upload(file);
  // 200 numbers are plenty for a chat bubble; store them with the message
  const { peaks, duration } = await decodePeaks(url, 200);
  return { url, duration, peaks: Array.from(peaks, (p) => Math.round(p * 100) / 100) };
}
```

## Common mistakes

- Decoding very long files: the whole file is decoded into memory first. For hour-long recordings compute the
  peaks on the server and pass `peaks` to Waveform.
- Calling it with a cross-origin URL that has no CORS headers: the fetch fails, the promise rejects.
- Expecting absolute loudness: the peaks are normalized, so a quiet and a loud file look equally tall.
