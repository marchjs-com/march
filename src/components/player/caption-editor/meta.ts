import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "CaptionEditor",
  status: "experimental",
  since: "0.3.0",
  summary: "A lyrics / caption editor: a zoomable timeline under the media with cue blocks you drag to move and whose edges you drag to retime (snapping to neighbours, the playhead and a beat grid; Alt frees it), word handles for karaoke, a waveform slot or peaks, an editable list (start, end, text, speaker, reading-speed meter, inline validation with one-click fixes), tap-to-sync with Space (lines or words), split / merge / insert / delete, batch shift / scale / 25 ↔ 23.976 fps, find and replace, undo, export to any march/captions format, copy, drop / paste / open files with charset detection, and a speech-to-text hook.",
  category: "player",
  composedOf: ["PlayButton", "TimeDisplay", "SpeedControl", "Seekbar", "TimeRuler", "Media", "Button", "IconButton", "CopyButton", "Menu", "Badge", "Segmented", "TextInput", "Textarea", "NumberInput", "Toolbar"],
  behaviors: ["drag (draggable: blocks, edges, word grips)", "dropzone (files, paste)", "undoHistory (march/managers/undo)", "motion engine (play)", "march/captions (parse, write, validate, fix)", "march/av (mediaPlayer)", "march/net (src)"],
  hubs: [],
});
