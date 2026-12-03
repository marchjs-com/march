import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "AudioPlayer",
  status: "experimental",
  since: "0.3.0",
  summary: "Audio player in twelve looks: full, compact, mini (docked, keeps playing across routes, opens now-playing), voice message (ducks the music), vinyl (a JogWheel record with a tonearm), cassette (two reels trading tape), now-playing (blurred cover, breathing art, lyrics), island (springs open), stack (swipe to the next track), widget s/m/l, story (segments, tap the sides, hold to pause) and audiobook (chapters, bookmarks with notes, sleep timer with a rewind, speed per book). Colours from the cover; keys, Media Session, resume, gapless / crossfade by props; every region a slot.",
  category: "player",
  composedOf: ["PlayButton", "Seekbar", "TimeDisplay", "VolumeControl", "SpeedControl", "JogWheel", "Playlist", "LyricsView", "IconButton", "Button", "Menu", "Popover", "Drawer", "Picture", "Overlay", "OverflowText", "ListRow", "Chip", "Badge", "Avatar", "TextInput", "StoryProgress"],
  behaviors: ["swipe (stack, story)", "motion engine (play, FLIP morph, CSS variable transition)", "AudioManager (exclusive / mix / duck)", "announcer (track changes)", "march/av/playback (keys, session, resume, sleep, gapless, crossfade)", "march/av/palette (cover colours)"],
  hubs: [],
});
