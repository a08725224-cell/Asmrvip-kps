export type ResolutionOption = '360p' | '480p' | '720p' | '1080p' | '2K' | '4K';
export type FpsOption = 24 | 30 | 48 | 60;
export type AspectRatioOption = '1:1' | '4:5' | '16:9' | '9:16';

export type ImageModelId = 'gemini-nano-banana-3';
export type VideoModelId = 'gemini-omni-1.2-flash';
export type PromptModelId = 'gemini-helium';

export const IMAGE_MODEL_ID: ImageModelId = 'gemini-nano-banana-3';
export const VIDEO_MODEL_ID: VideoModelId = 'gemini-omni-1.2-flash';
export const PROMPT_MODEL_ID: PromptModelId = 'gemini-helium';

export const RESOLUTION_OPTIONS: { value: ResolutionOption; label: string; sub: string }[] = [
  { value: '360p', label: '360p', sub: 'အမြန်စမ်းသပ်' },
  { value: '480p', label: '480p', sub: 'ပေါ့ပါး' },
  { value: '720p', label: '720p', sub: 'HD' },
  { value: '1080p', label: '1080p', sub: 'Full HD' },
  { value: '2K', label: '2K', sub: 'အရည်အသွေးမြင့်' },
  { value: '4K', label: '4K', sub: 'အကြည်လင်ဆုံး' },
];

export const FPS_OPTIONS: FpsOption[] = [24, 30, 48, 60];

export const ASPECT_RATIO_OPTIONS: { value: AspectRatioOption; label: string; desc: string }[] = [
  { value: '1:1', label: '1:1', desc: 'စတုရန်း' },
  { value: '4:5', label: '4:5', desc: 'ပိုစတာ / IG' },
  { value: '16:9', label: '16:9', desc: 'YouTube / TV' },
  { value: '9:16', label: '9:16', desc: 'TikTok / Reels' },
];

export interface SettingAdjustment {
  field: 'resolution' | 'aspectRatio' | 'duration' | 'fps';
  requested: string;
  applied: string;
  messageMy: string;
}

export interface ImageSettingsResolution {
  model: ImageModelId;
  aspectRatio: AspectRatioOption;
  imageSize: '1K' | '2K' | '4K';
  adjustments: SettingAdjustment[];
}

export interface VideoSettingsResolution {
  model: VideoModelId;
  aspectRatio: '16:9' | '9:16';
  resolution: '360p' | '720p' | '1080p' | '4k';
  durationSec: number;
  durationParam: `${number}s`;
  fps: 24;
  cropHint?: string;
  adjustments: SettingAdjustment[];
}

export function clampSceneLength(value: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 5;
  return Math.min(10, Math.max(1, n));
}

export function clampSceneCount(value: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 4;
  return Math.min(20, Math.max(1, n));
}

export function resolveImageSettings(
  resolution: ResolutionOption,
  aspectRatio: AspectRatioOption
): ImageSettingsResolution {
  const adjustments: SettingAdjustment[] = [];
  let imageSize: '1K' | '2K' | '4K' = '1K';

  if (resolution === '4K') {
    imageSize = '4K';
  } else if (resolution === '2K') {
    imageSize = '2K';
  } else {
    imageSize = '1K';
    adjustments.push({
      field: 'resolution',
      requested: resolution,
      applied: '1K',
      messageMy: `ပုံမော်ဒယ် (${IMAGE_MODEL_ID}) သည် ${resolution} ကို တိုက်ရိုက်မပံ့ပိုးပါ။ အနီးစပ်ဆုံး 1K ဖြင့် ဖန်တီးပါမည်။`,
    });
  }

  return {
    model: IMAGE_MODEL_ID,
    aspectRatio,
    imageSize,
    adjustments,
  };
}

export function resolveVideoSettings(params: {
  resolution: ResolutionOption;
  aspectRatio: AspectRatioOption;
  sceneLengthSec: number;
  fps: FpsOption;
}): VideoSettingsResolution {
  const adjustments: SettingAdjustment[] = [];

  // Resolution: gemini-omni-1.2-flash supports "360p", "720p", "1080p", "4k"
  let resolution: '360p' | '720p' | '1080p' | '4k' = '720p';
  if (params.resolution === '360p') {
    resolution = '360p';
  } else if (params.resolution === '480p') {
    resolution = '720p';
    adjustments.push({
      field: 'resolution',
      requested: '480p',
      applied: '720p',
      messageMy: `ဗီဒီယိုမော်ဒယ်သည် 480p မပံ့ပိုးပါ။ အနီးစပ်ဆုံး HD 720p သို့ ပြောင်းလဲပါမည်။`,
    });
  } else if (params.resolution === '720p') {
    resolution = '720p';
  } else if (params.resolution === '1080p') {
    resolution = '1080p';
  } else if (params.resolution === '2K') {
    resolution = '1080p';
    adjustments.push({
      field: 'resolution',
      requested: '2K',
      applied: '1080p',
      messageMy: `ဗီဒီယိုမော်ဒယ်သည် 2K မပံ့ပိုးပါ။ အနီးစပ်ဆုံး 1080p သို့ ပြောင်းလဲပါမည်။`,
    });
  } else if (params.resolution === '4K') {
    resolution = '4k';
  }

  // Aspect ratio: gemini-omni-1.2-flash supports "16:9" and "9:16"
  let aspectRatio: '16:9' | '9:16' = '16:9';
  let cropHint: string | undefined;
  if (params.aspectRatio === '16:9') {
    aspectRatio = '16:9';
  } else if (params.aspectRatio === '9:16') {
    aspectRatio = '9:16';
  } else if (params.aspectRatio === '4:5') {
    aspectRatio = '9:16';
    cropHint = 'Keep main subject centered inside a 4:5 vertical safe frame for clean cropping.';
    adjustments.push({
      field: 'aspectRatio',
      requested: '4:5',
      applied: '9:16',
      messageMy: `ဗီဒီယိုမော်ဒယ်သည် 4:5 မပံ့ပိုးပါ။ အနီးစပ်ဆုံး 9:16 (အလယ်ဗဟို ချိန်ညှိပြီး) သို့ ပြောင်းလဲပါမည်။`,
    });
  } else if (params.aspectRatio === '1:1') {
    aspectRatio = '16:9';
    cropHint = 'Keep main subject centered inside a 1:1 square safe frame for clean cropping.';
    adjustments.push({
      field: 'aspectRatio',
      requested: '1:1',
      applied: '16:9',
      messageMy: `ဗီဒီယိုမော်ဒယ်သည် 1:1 မပံ့ပိုးပါ။ အနီးစပ်ဆုံး 16:9 (အလယ်ဗဟို ချိန်ညှိပြီး) သို့ ပြောင်းလဲပါမည်။`,
    });
  }

  // Duration: 3s to 15s in 1s increments
  const clamped = clampSceneLength(params.sceneLengthSec);
  let durationSec = clamped;
  if (clamped < 3) {
    durationSec = 3;
    adjustments.push({
      field: 'duration',
      requested: `${clamped}s`,
      applied: '3s',
      messageMy: `ဗီဒီယိုမော်ဒယ်သည် အနည်းဆုံး 3s မှ စတင်ထုတ်ပေးနိုင်ပါသည်။ ${clamped}s အစား 3s သို့ ပြောင်းလဲပါမည်။`,
    });
  }

  // FPS: gemini-omni-1.2-flash renders natively at 24 fps
  if (params.fps > 24) {
    adjustments.push({
      field: 'fps',
      requested: `${params.fps} fps`,
      applied: '24 fps',
      messageMy: `ဗီဒီယိုမော်ဒယ်သည် ပုံမှန် 24 fps ဖြင့်သာ ထုတ်ပေးနိုင်ပါသည်။ ${params.fps} fps အစား 24 fps (ချောမွေ့သော လှုပ်ရှားမှု) ဖြင့် ဖန်တီးပါမည်။`,
    });
  }

  return {
    model: VIDEO_MODEL_ID,
    aspectRatio,
    resolution,
    durationSec,
    durationParam: `${durationSec}s` as `${number}s`,
    fps: 24,
    cropHint,
    adjustments,
  };
}

export interface StudioScene {
  id: string;
  sceneNumber: number;
  titleMy: string;
  summaryMy: string;
  durationSec: number;
  asmrCueMy: string;
  cameraLabelMy: string;
  imagePrompt: string;
  videoPrompt: string;
  generatedImageUrl?: string;
  generatedImageNoteMy?: string;
  generatedVideoUrl?: string;
  generatedVideoMimeType?: string;
  generatedVideoNoteMy?: string;
  usedVideoSettings?: {
    resolution: string;
    aspectRatio: string;
    durationSec: number;
    fps: number;
  };
}

export interface StudioProject {
  id: string;
  title: string;
  createdAt: string;
  resolution: ResolutionOption;
  fps: FpsOption;
  sceneLengthSec: number;
  sceneCount: number;
  aspectRatio: AspectRatioOption;
  selectedSounds: string[];
  selectedStyle: string;
  selectedMoment: string;
  selectedCamera: string;
  selectedLibraryItems: string[];
  scenes: StudioScene[];
}
