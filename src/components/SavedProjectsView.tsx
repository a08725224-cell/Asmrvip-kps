import React from 'react';
import { FolderOpen, Trash2, ArrowUpRight } from 'lucide-react';
import { StudioProject } from '../shared/modelCapabilities';

interface SavedProjectsViewProps {
  projects: StudioProject[];
  onOpenProject: (project: StudioProject) => void;
  onDeleteProject: (id: string) => void;
}

export const SavedProjectsView: React.FC<SavedProjectsViewProps> = ({
  projects,
  onOpenProject,
  onDeleteProject,
}) => {
  if (projects.length === 0) {
    return (
      <div className="rounded-3xl bg-white border border-[#1D2230]/8 px-6 py-16 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-[#F3ECE4] text-[#535B6D] mx-auto flex items-center justify-center">
          <FolderOpen className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-[#1D2230]">
          သိမ်းထားသော ပရောဂျက် မရှိသေးပါ
        </h3>
        <p className="text-sm text-[#535B6D] max-w-sm mx-auto leading-relaxed">
          ဖန်တီးမည် စာမျက်နှာတွင် ခေါင်းစဉ် ထည့်သွင်းပြီး Prompt များ ဖန်တီးလိုက်ပါက ဤနေရာတွင် အလိုအလျောက် သိမ်းဆည်းပေးပါမည်။
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {projects.map((proj) => {
        const formattedDate = new Date(proj.createdAt).toLocaleDateString('my-MM', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });
        return (
          <article
            key={proj.id}
            className="rounded-3xl bg-white border border-[#1D2230]/8 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#767D8E] tabular-nums">
                <span>{formattedDate}</span>
                <span aria-hidden="true">·</span>
                <span>မြင်ကွင်း {proj.scenes.length} ခု</span>
                <span aria-hidden="true">·</span>
                <span>{proj.aspectRatio}</span>
                <span aria-hidden="true">·</span>
                <span>{proj.resolution}</span>
              </div>
              <h3 className="text-base font-semibold text-[#1D2230] leading-snug">
                {proj.title}
              </h3>
              <p className="text-xs text-[#535B6D] line-clamp-2 leading-relaxed">
                {proj.scenes[0]?.summaryMy || 'Anime ASMR စတိုရီဘုတ်'}
              </p>
            </div>

            <div className="pt-3 border-t border-[#1D2230]/8 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onDeleteProject(proj.id)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#9E233A] hover:bg-[#FFF0F2] transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ဖျက်မည်</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenProject(proj)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#2C3E63] text-xs font-medium text-white hover:bg-[#22314F] transition whitespace-nowrap"
              >
                <span>ဖွင့်ကြည့်မည်</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
};
