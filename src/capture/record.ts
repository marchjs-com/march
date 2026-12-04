// march/capture/record: recording for the capture components. One recorder in March: this is march/media-out/record
// (recorder over any MediaStream, replayBuffer for the last N seconds, recordType), re-exported here so a camera page
// imports its inputs and its recording from one place.
//   const rec = recorder(cam.stream()!); rec.start(); … const file = await rec.stop()
export { recorder, replayBuffer, recordType, RECORD_TYPES, AUDIO_RECORD_TYPES, type Recorder, type RecorderOptions, type RecorderState, type ReplayBuffer, type ReplayOptions, type ReplayClip } from "../media-out/record.ts";
