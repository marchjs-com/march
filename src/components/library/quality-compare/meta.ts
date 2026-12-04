import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "QualityCompare",
  status: "experimental",
  category: "library",
  since: "0.3.0",
  summary: "A / B quality check for images, videos and sounds: split slider, side by side, SSIM heat map and flicker views; PSNR / SSIM (audio: SNR, spectral distance) with a verdict and a gliding meter, SSIM per video frame, level-matched A / B listening and \"same quality, 40% smaller\" advice.",
  composedOf: ["BeforeAfter", "Segmented", "Picture", "Badge", "Sparkline", "Button", "Alert", "Progress"],
  behaviors: ["march/media-tools/quality", "motion engine (play)"],
  hubs: [],
});
