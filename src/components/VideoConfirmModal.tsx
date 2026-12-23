import React, { useState } from 'react';
import { AlertTriangle, Film, Image as ImageIcon, X } from 'lucide-react';
import {
  AspectRatioOption,
  FpsOption,
  ResolutionOption,
  StudioScene,
  resolveVideoSettings,
} from '../shared/modelCapabilities';

interface VideoConfirmModalProps {
  open: boolean;
  scene: StudioScene | null;
  resolution: ResolutionOption;
  aspectRatio: AspectRatioOption;
  sceneLengthSec: number;
  fps: FpsOption;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: (useGeneratedImageAsStart: boolean) => void;
}

export const VideoConfirmModal: React.FC<VideoConfirmModalProps> = ({
  open,
  scene,
  resolution,
  aspectRatio,
  sceneLengthSec,
  fps,
  isSubmitting,
  onCancel,
  onConfirm,
}) => {
  const [useFrame, setUseFrame] = useState(true);

  if (!open || !scene) return null;

  const resolved = resolveVideoSettings({
    resolution,
    aspectRatio,
    sceneLengthSec: scene.durationSec || sceneLengthSec,
    fps,
  });

  const hasImage = Boolean(scene.generatedImageUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1D2230]/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ဗီဒီယို ဖန်တီးမှု အတည်ပြုချက်"
      onClick={isSubmitting ? undefined : onCancel}
    >
      <div
        className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FAF6F1] border border-[#1D2230]/10 p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#D94B63]/12 text-[#D94B63] flex items-center justify-center shrink-0">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#1D2230]">
                ဗီဒီယို ဖန်တီးမည်လား?
              </h3>
              <p className="text-xs text-[#535B6D]">
                မြင်ကွင်း {scene.sceneNumber} · {scene.titleMy}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            aria-label="ပိတ်မည်"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#535B6D] hover:bg-[#EFE6DC] disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mandatory Paid Cost Notice */}
        <div className="mt-4 rounded-2xl bg-[#FFF3E3] border border-[#D9822B]/30 p-3.5 flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-[#7C3A0B]">
            <p className="font-semibold">ကုန်ကျစရိတ် သတိပေးချက်</p>
            <p className="mt-0.5">
              ဗီဒီယို ဖန်တီးမှု တစ်ကြိမ်စီတိုင်းသည် Veo မော်ဒယ် ({resolved.model}) API ကုန်ကျစရိတ် ရှိပါသည်။ ဆက်လက်ဖန်တီးလိုပါက အတည်ပြုပေးပါ။
            </p>
          </div>
        </div>

        {/* Effective Settings */}
        <div className="mt-4 rounded-2xl bg-white border border-[#1D2230]/8 p-4 space-y-2.5">
          <p className="text-xs font-semibold text-[#1D2230]">
            အမှန်တကယ် အသုံးပြုမည့် ဆက်တင်များ
          </p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            <div>
              <dt className="text-[#767D8E]">ကြည်လင်ပြတ်သားမှု</dt>
              <dd className="font-semibold text-[#1D2230] tabular-nums mt-0.5">
                {resolved.resolution.toUpperCase()}
                {resolution.toLowerCase() !== resolved.resolution.toLowerCase() && (
                  <span className="font-normal text-[#B45309]"> (မူလ {resolution})</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[#767D8E]">အချိုး (Ratio)</dt>
              <dd className="font-semibold text-[#1D2230] tabular-nums mt-0.5">
                {resolved.aspectRatio}
                {aspectRatio !== resolved.aspectRatio && (
                  <span className="font-normal text-[#B45309]"> (မူလ {aspectRatio})</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[#767D8E]">ကြာချိန်</dt>
              <dd className="font-semibold text-[#1D2230] tabular-nums mt-0.5">
                {resolved.durationSec}s
                {sceneLengthSec !== resolved.durationSec && (
                  <span className="font-normal text-[#B45309]"> (မူလ {sceneLengthSec}s)</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[#767D8E]">FPS</dt>
              <dd className="font-semibold text-[#1D2230] tabular-nums mt-0.5">
                {resolved.fps} fps
                {fps !== resolved.fps && (
                  <span className="font-normal text-[#B45309]"> (မူလ {fps})</span>
                )}
              </dd>
            </div>
          </dl>

          {resolved.adjustments.length > 0 && (
            <div className="pt-2.5 border-t border-[#1D2230]/8 space-y-1">
              {resolved.adjustments.map((adj) => (
                <p key={adj.field} className="text-[11px] leading-relaxed text-[#9A4E0B]">
                  • {adj.messageMy}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Optional animate from generated image */}
        {hasImage && (
          <label className="mt-3 flex items-center gap-3 rounded-2xl bg-white border border-[#1D2230]/8 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={useFrame}
              onChange={(e) => setUseFrame(e.target.checked)}
              className="w-4 h-4 accent-[#D94B63] shrink-0"
            />
            <ImageIcon className="w-4 h-4 text-[#2C3E63] shrink-0" />
            <span className="text-xs text-[#1D2230] leading-snug">
              ဖန်တီးထားသော ဤမြင်ကွင်း၏ ပုံကို အခြေခံ၍ ဗီဒီယို လှုပ်ရှားစေမည်
            </span>
          </label>
        )}

        {/* Prompt snippet */}
        <div className="mt-3">
          <p className="text-[11px] text-[#767D8E] mb-1">Video Prompt</p>
          <p className="text-xs leading-relaxed text-[#535B6D] bg-[#F3ECE4] rounded-xl p-3 max-h-24 overflow-y-auto">
            {scene.videoPrompt}
          </p>
        </div>

        {/* Actions */}
        <div className="mt-5 pb-safe flex items-center gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="flex-1 min-h-[48px] rounded-xl border border-[#1D2230]/15 bg-white text-sm font-medium text-[#1D2230] hover:bg-[#F3ECE4] transition disabled:opacity-50"
          >
            မလုပ်တော့ပါ
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onConfirm(hasImage && useFrame)}
            className="flex-[1.4] min-h-[48px] px-4 rounded-xl bg-[#D94B63] text-sm font-medium text-white hover:bg-[#BE3950] active:scale-[0.98] transition disabled:opacity-60"
          >
            {isSubmitting ? 'ဖန်တီးနေပါသည်...' : 'အတည်ပြု၍ ဖန်တီးမည်'}
          </button>
        </div>
      </div>
    </div>
  );
};
