## AudioManager — `march/managers/audio`

Every media player of the app in one place: one sound at a time, ducking, what a hidden tab does, and the user's
volume / mute / speed remembered across visits. `mediaPlayer()` (march/av) registers itself unless `manager: false`.

```ts
import { audio, configureAudio } from "march/managers/audio";
configureAudio({ exclusive: true, background: "pause" });          // at app start, before players exist
const voice = mediaPlayer(url, { manager: { duck: { level: 0.2, fade: 300 } } });   // lowers the music while it plays
const radio = mediaPlayer(url, { manager: { mix: true, background: "play" } });     // plays along, keeps playing hidden
audio().players()  audio().playing()  audio().current()            // reactive
audio().volume()   audio().muted()    audio().rate()               // the remembered preferences (reactive)
audio().setVolume(0.5)  audio().setMuted(true)  audio().setRate(1.25)   // every player + remembered
audio().pauseAll()  const off = audio().duck(player, { level: 0.3 })     // duck an already registered player
onManager("audio:*", (m) => …)                                     // register, play, pause, duck ({ on }), background ({ visible })
```

| Config | Default | |
|---|---|---|
| `exclusive` | `true` | starting a player pauses the others (players registered with `mix` or `duck` are left alone and never pause others) |
| `background` | `"play"` | hidden tab: `"play"`, `"pause"` (resumed when the tab is visible again) or `"mute"`; a player's own `background` wins |
| `remember` | `true` | keep volume, mute and speed in local storage (`persisted`, key `m.audio`); a player's own options win at start |
| `key` | `"audio"` | storage key of the preferences |
| `visible` | `null` | page visibility source (default: ViewportManager `visible`) |

- Ducking ramps the other players' volume on the motion clock through `player.attenuate("duck", level, fade)`; the
  volume the user set is never changed. Players without `attenuate` (own MediaPlayer implementations) are not ducked.
- A user's volume or speed change on any player is remembered (when `remember`), so the next player starts with it.
- `configureAudio()` restarts the manager: players registered before it are forgotten; configure at app start.
