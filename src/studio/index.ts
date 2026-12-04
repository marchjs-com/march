// march/studio: the editing core shared by the video editor, the audio timeline, the mixer and the recording studio.
// A project is plain JSON (model.ts); `studio()` holds one with undo / redo, a selection, a playhead and an operation
// log (co-editing replays the same operations elsewhere); `transport()` is the play clock.
//
//   const s = studio(emptyProject())
//   s.do("addTrack", { kind: "audio" }); s.do("split", clipId, 4.2); s.undo()
//   s.onOp((op) => channel.send(op))  …  s.apply(remoteOp)          // co-editing
//   const tp = transport({ duration: () => projectDuration(s.project()) }); tp.play(); tp.time()
//
// Engine modules, each its own entry: march/studio/audio (mixing graph, playback, offline render), /render (frames,
// export), /view (timeline maths), /clock (musical scheduler), /synth (synth, sampler, MIDI), /sounds (procedural
// sounds, ambiences, granular), /ui-sounds (the optional UI sound kit). The studio components (Mixer, MediaTimeline,
// VideoEditor, EffectChain…) are exported here too.
export * from "./core.ts";
// components of the "studio" category (src/components/studio, generated barrel)
export * from "../components/studio/index.ts";
