import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { AspectRatioOption, StudioScene } from '../shared/modelCapabilities';

interface SceneCardProps {
  scene: StudioScene;
  aspectRatio: AspectRatioOption;
  isGeneratingImage: boolean;
  isGeneratingVideo: boolean;
  imageError?: string;
  videoError?: string;
  onUpdatePrompt: (sceneId: string, field: 'imagePrompt' | 'videoPrompt', value: string) => void;
  onGenerateImage: (scene: StudioScene) => void;
  onRequestVideo: (scene: StudioScene) => void;
}

export const SceneCard: React.FC<SceneCardProps> = ({
  scene,
  aspectRatio,
  isGeneratingImage,
  isGeneratingVideo,
  imageError,
  videoError,
  onUpdatePrompt,
  onGenerateImage,
  onRequestVideo,
}) => {
  const [copiedField, setCopiedField] = useState<'image' | 'video' | null>(null);

  const handleCopy = async (text: string, field: 'image' | 'video') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const ratioClass =
    aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[420px]'
      : aspectRatio === '4:5'
        ? 'aspect-[4/5] max-h-[400px]'
        : aspectRatio === '1:1'
          ? 'aspect-square max-h-[360px]'
          : 'aspect-[16/9]';

  return (
    <article className="rounded-3xl bg-white border border-[#1D2230]/8 p-5 space-y-4">
      {/* Unboxed editorial header */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#767D8E] tabular-nums">
          <span className="font-semibold text-[#D94B63]">မြင်ကွင်း {scene.sceneNumber}</span>
          <span aria-hidden="true">·</span>
          <span>{scene.durationSec} စက္ကန့်</span>
          {scene.cameraLabelMy && (
            <>
              <span aria-hidden="true">·</span>
              <span>{scene.cameraLabelMy}</span>
            </>
          )}
        </div>
        <h3 className="text-base font-semibold text-[#1D2230] leading-snug">
          {scene.titleMy}
        </h3>
        {scene.summaryMy && (
          <p className="text-sm text-[#535B6D] leading-relaxed">{scene.summaryMy}</p>
        )}
        {scene.asmrCueMy && (
          <p className="text-xs text-[#2C3E63] pt-0.5">
            ASMR အသံ · {scene.asmrCueMy}
          </p>
        )}
      </div>

      {/* Media previews if generated */}
      {(scene.generatedImageUrl || scene.generatedVideoUrl) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {scene.generatedImageUrl && (
            <div className="space-y-2">
              <div className={`relative w-full mx-auto overflow-hidden rounded-2xl bg-[#F3ECE4] ${ratioClass}`}>
                <img
                  src={scene.generatedImageUrl}
                  alt={scene.titleMy}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#535B6D]">
                <span className="truncate">{scene.generatedImageNoteMy || 'Gemini ပုံ ဖန်တီးပြီး'}</span>
                <a
                  href={scene.generatedImageUrl}
                  download={`asmrvip-scene-${scene.sceneNumber}.png`}
                  className="inline-flex items-center gap-1 text-[#2C3E63] font-medium hover:underline whitespace-nowrap shrink-0 min-h-[36px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>သိမ်းမည်</span>
                </a>
              </div>
            </div>
          )}

          {scene.generatedVideoUrl && (
            <div className="space-y-2">
              <div className={`relative w-full mx-auto overflow-hidden rounded-2xl bg-[#1D2230] ${ratioClass}`}>
                <video
                  src={scene.generatedVideoUrl}
                  controls
                  playsInline
                  loop
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#535B6D]">
                <span className="truncate">
                  {scene.usedVideoSettings
                    ? `${scene.usedVideoSettings.resolution.toUpperCase()} · ${scene.usedVideoSettings.aspectRatio} · ${scene.usedVideoSettings.durationSec}s · ${scene.usedVideoSettings.fps}fps`
                    : scene.generatedVideoNoteMy || 'Veo ဗီဒီယို ဖန်တီးပြီး'}
                </span>
                <a
                  href={scene.generatedVideoUrl}
                  download={`asmrvip-scene-${scene.sceneNumber}.mp4`}
                  className="inline-flex items-center gap-1 text-[#2C3E63] font-medium hover:underline whitespace-nowrap shrink-0 min-h-[36px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>သိမ်းမည်</span>
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Editable Image Prompt */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`img-prompt-${scene.id}`}
            className="text-xs font-semibold text-[#1D2230]"
          >
            Image Prompt (Gemini ပုံအတွက်)
          </label>
          <button
            type="button"
            onClick={() => handleCopy(scene.imagePrompt, 'image')}
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-[#535B6D] hover:bg-[#F3ECE4] transition whitespace-nowrap"
          >
            {copiedField === 'image' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#1F7A4D]" />
                <span className="text-[#1F7A4D]">ကူးပြီး</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>ကူးယူ</span>
              </>
            )}
          </button>
        </div>
        <textarea
          id={`img-prompt-${scene.id}`}
          rows={3}
          value={scene.imagePrompt}
          onChange={(e) => onUpdatePrompt(scene.id, 'imagePrompt', e.target.value)}
          className="w-full rounded-xl bg-[#FAF6F1] border border-[#1D2230]/10 p-3 text-xs leading-relaxed text-[#1D2230] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B63]/40 resize-y"
        />
      </div>

      {/* Editable Video Prompt */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`vid-prompt-${scene.id}`}
            className="text-xs font-semibold text-[#1D2230]"
          >
            Video Prompt (Veo ဗီဒီယိုအတွက်)
          </label>
          <button
            type="button"
            onClick={() => handleCopy(scene.videoPrompt, 'video')}
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-[#535B6D] hover:bg-[#F3ECE4] transition whitespace-nowrap"
          >
            {copiedField === 'video' ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#1F7A4D]" />
                <span className="text-[#1F7A4D]">ကူးပြီး</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>ကူးယူ</span>
              </>
            )}
          </button>
        </div>
        <textarea
          id={`vid-prompt-${scene.id}`}
          rows={3}
          value={scene.videoPrompt}
          onChange={(e) => onUpdatePrompt(scene.id, 'videoPrompt', e.target.value)}
          className="w-full rounded-xl bg-[#FAF6F1] border border-[#1D2230]/10 p-3 text-xs leading-relaxed text-[#1D2230] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B63]/40 resize-y"
        />
      </div>

      {/* Error messages */}
      {imageError && (
        <div className="rounded-xl bg-[#FFF0F2] border border-[#D94B63]/30 p-3 flex items-start gap-2 text-xs text-[#9E233A]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{imageError}</span>
        </div>
      )}
      {videoError && (
        <div className="rounded-xl bg-[#FFF0F2] border border-[#D94B63]/30 p-3 flex items-start gap-2 text-xs text-[#9E233A]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{videoError}</span>
        </div>
      )}

      {/* Action buttons */}
      <div className="pt-1 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={isGeneratingImage || isGeneratingVideo}
          onClick={() => onGenerateImage(scene)}
          className="flex-1 min-w-[140px] min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-[#2C3E63]/20 bg-white text-sm font-medium text-[#2C3E63] hover:bg-[#F3ECE4] active:scale-[0.98] transition disabled:opacity-50 whitespace-nowrap"
        >
          {isGeneratingImage ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>ပုံဖန်တီးနေသည်...</span>
            </>
          ) : (
            <>
              <ImageIcon className="w-4 h-4" />
              <span>{scene.generatedImageUrl ? 'ပုံအသစ်ဖန်တီး' : 'ပုံဖန်တီးမည်'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isGeneratingVideo || isGeneratingImage}
          onClick={() => onRequestVideo(scene)}
          className="flex-1 min-w-[150px] min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#D94B63] text-sm font-medium text-white hover:bg-[#BE3950] active:scale-[0.98] transition disabled:opacity-50 whitespace-nowrap"
        >
          {isGeneratingVideo ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>ဗီဒီယို ဖန်တီးနေ...</span>
            </>
          ) : (
            <>
              <Film className="w-4 h-4" />
              <span>{scene.generatedVideoUrl ? 'ဗီဒီယို အသစ်ဖန်တီး' : 'ဗီဒီယို ဖန်တီးမည်'}</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
};
