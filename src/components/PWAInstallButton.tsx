import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#2C3E63] text-white text-xs font-medium hover:bg-[#22314F] active:scale-[0.98] transition whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4" />
        <span>ထည့်သွင်းရန်</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-[#1D2230]/15 bg-white text-[#1D2230] text-xs font-medium hover:bg-[#F3ECE4] active:scale-[0.98] transition whitespace-nowrap shrink-0"
        >
          <Share className="w-3.5 h-3.5" />
          <span>iOS ထည့်သွင်း</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1D2230]/50 backdrop-blur-sm p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-label="iPhone / iPad တွင် ထည့်သွင်းနည်း"
              className="w-full max-w-sm rounded-3xl bg-[#FAF6F1] border border-[#1D2230]/10 p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-[#1D2230]">
                  iPhone / iPad တွင် AsmrVip ထည့်သွင်းနည်း
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="ပိတ်မည်"
                  className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#535B6D] hover:bg-[#EFE6DC]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#535B6D]">
                <li>၁။ Safari အောက်ခြေရှိ <strong>Share</strong> ခလုတ်ကို နှိပ်ပါ။</li>
                <li>၂။ အောက်သို့ ဆွဲချပြီး <strong>Add to Home Screen</strong> ကို ရွေးချယ်ပါ။</li>
                <li>၃။ <strong>Add</strong> ကို နှိပ်လိုက်လျှင် အက်ပ်အဖြစ် အသုံးပြုနိုင်ပါပြီ။</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#D94B63] text-white text-sm font-medium hover:bg-[#BE3950] transition"
              >
                နားလည်ပါပြီ
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
