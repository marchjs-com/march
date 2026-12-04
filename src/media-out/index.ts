// march/media-out: getting media out of the browser. WAV in and out (encodeWav / decodeWav), animated GIF (encodeGif),
// WebM files frame by frame with WebCodecs (encodeVideo) or live (recordCanvas, and recorder() / replayBuffer() for any
// MediaStream), a WebM muxer, frames out of a video
// (grabFrames, bestCover, loopPoints) and a whole sound through an effect chain faster than real time (renderOffline).
// Each part is also its own entry (march/media-out/wav, /gif, /webm, /encode, /frames, /offline, /record), so an app that only
// writes WAV files loads only that. To hand a result to the browser's download, use march/image's download(blob, name).
//   import { encodeWav } from "march/media-out/wav";
//   download(new Blob([encodeWav(buffer)], { type: "audio/wav" }), "take.wav");
export { encodeWav, decodeWav, pcmOf, type PcmData, type AudioBufferLike } from "./wav.ts";
export { encodeGif, medianCut, quantize, lzw, type GifFrame, type GifOptions } from "./gif.ts";
export { webmMuxer, opusHead, type WebmMuxer, type WebmOptions, type WebmChunk, type WebmVideoTrack, type WebmAudioTrack } from "./webm.ts";
export {
  encodeVideo, recordCanvas, recordType, supports,
  type EncodeVideoOptions, type RecordCanvasOptions, type CanvasRecording, type MediaOutSupport, type FrameSource, type FrameImage, type VideoCodecName,
} from "./encode.ts";
export { grabFrames, pixelsOf, coverMetrics, coverScore, bestCover, loopPoints, type Pixels, type GrabOptions, type CoverMetrics, type LoopPoint } from "./frames.ts";
export { renderOffline, type RenderOfflineOptions } from "./offline.ts";
export { recorder, replayBuffer, RECORD_TYPES, AUDIO_RECORD_TYPES, type Recorder, type RecorderOptions, type RecorderState, type ReplayBuffer, type ReplayOptions, type ReplayClip } from "./record.ts";
