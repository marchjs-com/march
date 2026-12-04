// march/capture: the camera, the screen, the microphone and the device's tilt as reactive sources (./core.ts, also
// march/capture/core without the components), and the capture components (Camera, StoryCamera, PhotoBooth,
// ScreenRecorder, BroadcastStudio, Teleprompter and the viewfinder parts). More entries: march/capture/record (the one
// recorder, from march/media-out), /compose (the scene mixer), /peer (guests over WebRTC), /demo, /filters.
export * from "./core.ts";
// components of the "capture" category (src/components/capture, generated barrel)
export * from "../components/capture/index.ts";
