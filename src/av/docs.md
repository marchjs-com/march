# march/av

One controller over an `<audio>` / `<video>` element (or a stand-in without one), the play queue and time helpers.
Every media control (PlayButton, Seekbar, VolumeControl, SpeedControl, TimeDisplay, JogWheel) takes `player` and
reads only the `MediaPlayer` interface (`src/av/types.ts`), so it works the same in every player and alone.

```ts
import { mediaPlayer, queue, connectQueue, formatTime, parseMoment, momentUrl, repeatEach, isMediaPlayer } from "march/av";
const player = mediaPlayer("/media/song.mp3");                 // <audio ref={player.attach} />
const q = queue(items, { repeat: "all" });
const link = connectQueue(player, q);                           // ended → next, repeat one → restart; link.prev() restarts after 3 s
player.play()  player.pause()  player.toggle()  player.seek(83)  player.skip(-10)
player.time()  player.duration()  player.buffered()  player.playing()  player.waiting()  player.live()
player.setVolume(1.5)            // only with { boost: true }: element.volume stays ≤ 1, player.gain() = 1.5 for march/av/fx
player.setLoop()                 // A, then B, then off; or player.setLoop(10, 20)
player.on("ended", fn)           // play, pause, ended, seeked, timeupdate, loadedmetadata, item, volumechange, ratechange
formatTime(83) → "1:23"   formatTime(3723) → "1:02:03"   formatTime(161, { remaining: true }) → "-2:41"
parseMoment("https://x.test/ep#t=1:23") → 83   momentUrl("/ep/4", 83) → "/ep/4#t=1:23"
```

## mediaPlayer(source?, options?)

`source`: an element, a `MediaItem`, a URL, or nothing (attach the element later with `player.attach(el)`; `attach(null)`
detaches). Signals: `element`, `playing`, `waiting`, `ended`, `time`, `duration` (0 when unknown or live), `live`,
`buffered`, `volume`, `muted`, `rate`, `preservePitch`, `loop`, `error` (translated text), `item`, `chapters`.

- **Time on the motion clock.** While playing, `time()` is read from the element every frame (an essential `onFrame`,
  so it keeps running when motion is paused), not only on `timeupdate`: seekbars glide.
- **Virtual mode.** Without an element `virtual()` is true and `play()` advances time by itself (scaled by `rate`) up
  to `duration` (from `options.duration` or `item.duration`), then `ended`. For demos, tests and component previews.
- **Items with `start` / `end`** (CUE sheet tracks): `load()` seeks to `start`; reaching `end` counts as ended.
- **Volume layers.** `attenuate(key, scale, fadeMs?)` multiplies the element volume by a named layer without touching
  `volume()` (crossfade, sleep fade, ducking, background mute use it); `level()` is what the element really gets.
- **Options:** `duration`, `volume`, `muted`, `rate`, `preservePitch`, `boost` (`true` = up to 2, or a maximum),
  `autoplay`, `manager` (`false`, or AudioManager register options `{ mix, duck, background }`).
- Registers with the AudioManager (`march/managers/audio`) unless `manager: false`: one sound at a time, remembered
  volume / mute / speed (options given here win), ducking, hidden-tab behaviour.
- Listeners end with the owner (component) or `player.dispose()`.
- `isMediaPlayer(x)` tells a player (brand `Symbol.for("march.mediaPlayer")`) from an element.

## queue(items?, options?)

`items`, `index`, `current`, `shuffle`, `repeat` (`"off" | "one" | "all"`), `order` (play order as indexes), `upNext`;
`set(items, start?)`, `add(item, at?)` (`"next"`, `"end"` default, or an index), `remove(i)`, `move(from, to)`, `goto(i)`,
`next()` / `prev()` (wrap with repeat all; false at the end), `setShuffle(on)` (the current item stays first),
`setRepeat(mode)`. `options.random` replaces `Math.random` (a seeded one in tests). An item object appears once: adding
the same object again adds a copy. `next()` ignores repeat one (that is the player's job: `connectQueue`).

## repeatEach(player, cues, n, { gap? })

Language practice ("each line 3×"): every cue plays `n` times before the next. When the time passes the end of the cue
being repeated, the player goes back to its start (after `gap` seconds of pause). Seeking into another cue starts its
count. Returns `{ cue, count, dispose }` (`cue()` is the index, `count()` 1…n).

```ts
const track = await parse(vttText);              // march/captions
const drill = repeatEach(player, track.cues, 3, { gap: 1 });
drill.cue()  drill.count()
```

# march/av/playback

```ts
import { gapless, crossfade, fadeCurve, sleepTimer, resumePosition, mediaKeys, mediaSession } from "march/av/playback";
gapless(player, q, { preload: 5 })                          // use instead of connectQueue
crossfade(player, q, { duration: 6, curve: "equal-power" })  // use instead of connectQueue; .fading() 0–1 | null
const s = sleepTimer(player, { minutes: 30, fade: 10 });    // or { endOfItem: true }; s.remaining() s.active() s.extend(10) s.cancel()
resumePosition(player, { minimum: 30 })                     // per item id in local storage ("av.resume"); .saved() .forget()
mediaKeys(player, { target: box, onFullscreen: toggleFs, keys: { mute: false, toggle: ["space"] } })
mediaSession(player, q)
```

- **gapless**: a hidden element of the same kind loads the next item `preload` seconds before the end; on `ended` it is
  attached to the player and plays at once. The player's element changes, so use it for audio (an `<audio>` that is not
  in the page, or one the player owns), not a visible `<video>`.
- **crossfade**: in the last `duration` seconds the next item starts in a second element; the outgoing one fades with
  `fadeCurve(curve, 1 - p)`, the incoming one with `fadeCurve(curve, p)` (curves: `linear`, `equal-power` (steady
  loudness), `s-curve`, `exp`). Seeking back or skipping cancels the fade. Items shorter than two fades play on.
- **sleepTimer**: wall-clock minutes, or the end of the current item (stops 0.25 s before the end so the queue does not
  move on). The volume fades over the last `fade` seconds (default 10) and is restored after the pause.
- **resumePosition**: saves on pause, every `every` seconds (default 5) while playing and on `pagehide`; restores on
  load. Positions under `minimum` seconds (default 10) or that close to the end are not kept; a finished item is
  forgotten; at most `max` items (default 200, oldest dropped).
- **mediaKeys** (through the HotkeyManager: typing in fields is ignored, a modal layer wins, help screens list them in
  the "Media" group): Space / K play-pause, ← → 5 s (`step`), J / L 10 s (`longStep`), ↑ ↓ volume (`volumeStep`),
  M mute, F `onFullscreen` (only bound when given), `,` `.` one frame (`frameRate`, pauses first), `<` `>` speed
  through `rates`, 0–9 jump to 0–90 %. `target` limits them to focus inside an element. A focused button / link keeps
  Space; a focused slider, list, menu, tabs or grid keeps the arrows. `keys` changes or turns off (`false`) each action
  (`toggle back forward backLong forwardLong volumeUp volumeDown mute fullscreen prevFrame nextFrame slower faster jump`).
- **mediaSession**: metadata (title, artist, album, cover as artwork), `playbackState`, handlers play / pause / stop /
  seekbackward / seekforward / seekto and, with a queue, previoustrack (restarts after 3 s) / nexttrack;
  `setPositionState` on load, seek, rate and play / pause. A no-op without `navigator.mediaSession`.

Every helper ends with the owner, or with `dispose()`.

# march/av/palette

```ts
import { coverPalette, paletteVars, paletteFromPixels, FALLBACK_PALETTE } from "march/av/palette";
const p = await coverPalette(item.cover);         // { bg, fg, accent, muted, onAccent, dark }
<div class="m-player" style={paletteVars(p)} />   // --m-cover-bg --m-cover-fg --m-cover-accent --m-cover-muted --m-cover-on-accent
```

The image is shrunk onto a small canvas (`size`, default 24 px); pixels are grouped in OKLab; the most common group is
the background, the most vivid (not too dark or light, not the background) the accent. Guarantees: fg and muted ≥ 4.5:1
on bg, accent ≥ 3:1 on bg, onAccent (black or white) ≥ 4.5:1 on the accent. It never rejects: a failed load, no canvas,
or a cross-origin image without CORS (tainted canvas) gives `FALLBACK_PALETTE` merged with `options.fallback`.
Results are cached per URL. `paletteFromPixels(rgba)` is the pure part (workers, tests).

# march/av/sync

```ts
import { listenTogether, roomFromUrl } from "march/av/sync";
const room = listenTogether(player, { room: "friday-mix", name: "Ada" });          // the site's other tabs (BroadcastChannel)
listenTogether(player, { room, transport: "wss://example.test/live" });             // across devices (march/net socket)
listenTogether(player, { room, transport: myChannel })                              // a march/channel channel, or { send, listen }
room.listeners()  room.hostId()  room.isHost()  room.status()  room.drift()  room.offset()  room.rtt()  room.blocked()
room.setHostOnly(true)  room.claimHost()  room.react("🔥")  room.onReaction(fn)  room.inviteUrl()  room.dispose()
roomFromUrl("https://x.test/?listen=friday-mix") → "friday-mix"
```

- **Host**: the first listener in the room (or `host: true`); when it leaves (`bye`, or silent for 3.5 heartbeats) the
  smallest id takes over. A newer claim wins (claim counter; a tie goes to the smaller id).
- **State**: the host sends `{ at, pos, playing, rate, item, hostOnly }` on every play / pause / seek / rate / item
  change, every `heartbeat` (default 1000 ms) and to every newcomer.
- **Clock**: followers ping the host; offset = midpoint of the round trip minus the host's clock, the sample with the
  shortest round trip of the last 8 wins (NTP-like).
- **Drift**: every quarter heartbeat the follower compares its time with where the host is now: within `tolerance`
  (40 ms) nothing; up to `hardSeek` (300 ms) the rate is nudged (±`nudge`, 0.97–1.03×, closing the gap in about 2 s);
  beyond it, a seek. Paused followers seek when off by more than `tolerance`.
- **Control**: a follower's play / pause / seek / new item (beyond `hardSeek`) is sent to the host, which applies and
  broadcasts it; with `setHostOnly(true)` the follower is pulled back instead. `blocked()` is true when the browser
  refused to start playing without a tap (call `player.play()` from a click).
- **Presence**: listeners are set as PresenceManager peers `"<room>:<id>"` (`presence: false` to skip).
- **WebSocket**: subscribes to topic `av.sync:<room>`, sends `{ type: "publish", topic, data }`; the server relays
  `data` to the topic's subscribers as `{ topic, data }`. march/net is loaded only when a URL is given.
- Two virtual players in one page (a demo) share the room through the same channel: give them `manager: false` so the
  AudioManager does not pause one for the other.
