import React, { useMemo, useState } from 'react';
import { Check, Search, X, Utensils, Waves } from 'lucide-react';
import { LIBRARY_ITEMS, LibraryItem } from '../data/asmrCatalog';

interface LibrarySheetProps {
  open: boolean;
  onClose: () => void;
  selectedIds: string[];
  onToggleItem: (item: LibraryItem) => void;
  onApplySingle: (item: LibraryItem) => void;
  onConfirmSelection: () => void;
}

export const LibrarySheet: React.FC<LibrarySheetProps> = ({
  open,
  onClose,
  selectedIds,
  onToggleItem,
  onApplySingle,
  onConfirmSelection,
}) => {
  const [tab, setTab] = useState<'all' | 'food' | 'asmr'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LIBRARY_ITEMS.filter((item) => {
      if (tab !== 'all' && item.category !== tab) return false;
      if (!q) return true;
      return (
        item.titleMy.toLowerCase().includes(q) ||
        item.subtitleMy.toLowerCase().includes(q) ||
        item.subGroupMy.toLowerCase().includes(q) ||
        item.promptCue.toLowerCase().includes(q)
      );
    });
  }, [tab, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, LibraryItem[]>();
    for (const item of filtered) {
      const list = map.get(item.subGroupMy) ?? [];
      list.push(item);
      map.set(item.subGroupMy, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center lg:justify-center bg-[#1D2230]/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="ASMR အမျိုးအစားနှင့် အစားအသောက် စာကြည့်တိုက်"
      onClick={onClose}
    >
      <div
        className="w-full lg:max-w-4xl max-h-[88vh] lg:max-h-[84vh] flex flex-col rounded-t-3xl lg:rounded-3xl bg-[#FAF6F1] shadow-2xl border border-[#1D2230]/10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle on mobile */}
        <div className="lg:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#1D2230]/20" />
        </div>

        {/* Header */}
        <div className="px-5 pt-3 pb-4 border-b border-[#1D2230]/8 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#1D2230] truncate">
              ASMR အမျိုးအစားနှင့် အစားအသောက် စာကြည့်တိုက်
            </h2>
            <p className="text-xs text-[#535B6D] mt-0.5">
              အစားအသောက် ၂၈ မျိုး · ASMR အမျိုးအစား ၂၄ မျိုး — တစ်ခုချင်း သို့မဟုတ် အများအပြား ရွေးနိုင်ပါသည်
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="စာကြည့်တိုက် ပိတ်မည်"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#535B6D] hover:bg-[#EFE6DC] transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="px-5 py-3 bg-[#F4EDE4]/70 border-b border-[#1D2230]/8 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#767D8E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="မုန့်ဟင်းခါး၊ ရာမင်၊ မိုးရွာသံ၊ လက်ဖက်ရည် ရှာရန်..."
              className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-white border border-[#1D2230]/10 text-sm text-[#1D2230] placeholder:text-[#8E95A5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B63]/40"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="ရှာဖွေမှု ဖျက်မည်"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#767D8E] hover:bg-[#F3ECE4]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-[#E9E0D5] rounded-xl">
            {(
              [
                { id: 'all', label: `အားလုံး (${LIBRARY_ITEMS.length})` },
                { id: 'food', label: 'အစားအသောက် (၂၈)' },
                { id: 'asmr', label: 'ASMR အမျိုးအစား (၂၄)' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex-1 min-h-[40px] px-2.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white text-[#1D2230] shadow-sm'
                    : 'text-[#535B6D] hover:text-[#1D2230]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {grouped.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#535B6D]">
              “{query}” နှင့် ကိုက်ညီသော အမျိုးအစား မတွေ့ပါ။
            </div>
          ) : (
            grouped.map(([groupTitle, items]) => (
              <section key={groupTitle} className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#535B6D] tracking-wide flex items-center gap-2">
                  <span>{groupTitle}</span>
                  <span aria-hidden="true" className="text-[#1D2230]/20">·</span>
                  <span className="tabular-nums font-normal text-[#767D8E]">{items.length}</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {items.map((item) => {
                    const isSelected = selectedIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`rounded-2xl border transition overflow-hidden flex flex-col justify-between ${
                          isSelected
                            ? 'bg-[#FFF5F7] border-[#D94B63]/50 shadow-sm'
                            : 'bg-white border-[#1D2230]/8 hover:border-[#1D2230]/20'
                        }`}
                      >
                        {item.imageUrl && (
                          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#EFE6DC]">
                            <img
                              src={item.imageUrl}
                              alt={item.titleMy}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#1D2230]/45 via-transparent to-transparent" />
                          </div>
                        )}
                        <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleItem(item)}
                            className="w-full text-left flex items-start justify-between gap-2.5 focus:outline-none"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-[11px] text-[#767D8E] mb-0.5">
                                {item.category === 'food' ? (
                                  <Utensils className="w-3 h-3 text-[#D94B63] shrink-0" />
                                ) : (
                                  <Waves className="w-3 h-3 text-[#2C3E63] shrink-0" />
                                )}
                                <span className="truncate">{item.subGroupMy}</span>
                              </div>
                              <p className="text-sm font-semibold text-[#1D2230] leading-snug">
                                {item.titleMy}
                              </p>
                              <p className="text-xs text-[#535B6D] mt-0.5 leading-relaxed">
                                {item.subtitleMy}
                              </p>
                            </div>
                            <span
                              className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 border transition ${
                                isSelected
                                  ? 'bg-[#D94B63] border-[#D94B63] text-white'
                                  : 'border-[#1D2230]/20 bg-[#FAF6F1]'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" />}
                            </span>
                          </button>

                          <div className="pt-2 border-t border-[#1D2230]/6 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onToggleItem(item)}
                              className="min-h-[36px] text-xs font-medium text-[#535B6D] hover:text-[#1D2230] transition"
                            >
                              {isSelected ? 'ရွေးထားပြီး' : 'ပေါင်းထည့်မည်'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onApplySingle(item)}
                              className="min-h-[36px] px-3 rounded-lg bg-[#F3ECE4] text-xs font-medium text-[#1D2230] hover:bg-[#E7DDD0] transition whitespace-nowrap"
                            >
                              တိုက်ရိုက်သုံးမည်
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Sticky bottom confirm bar */}
        <div className="px-5 py-3.5 pb-safe bg-white border-t border-[#1D2230]/10 flex items-center justify-between gap-3">
          <div className="text-xs text-[#535B6D]">
            ရွေးချယ်ထားသည် · <span className="font-semibold text-[#1D2230] tabular-nums">{selectedIds.length}</span> မျိုး
          </div>
          <button
            type="button"
            onClick={onConfirmSelection}
            className="min-h-[44px] px-5 rounded-xl bg-[#D94B63] text-white text-sm font-medium hover:bg-[#BE3950] active:scale-[0.98] transition whitespace-nowrap"
          >
            ပြီးပြီ · စတူဒီယိုသို့ သွားမည်
          </button>
        </div>
      </div>
    </div>
  );
};
