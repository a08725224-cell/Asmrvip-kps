import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Download,
  Info,
  Layers,
  Loader2,
  Minus,
  Plus,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import {
  ANIME_STYLES,
  ASMR_SOUNDS,
  CAMERA_ANGLES,
  GENERATED_ASSETS,
  LIBRARY_ITEMS,
  LibraryItem,
  MOMENTS_MOODS,
} from './data/asmrCatalog';
import {
  ASPECT_RATIO_OPTIONS,
  AspectRatioOption,
  FPS_OPTIONS,
  FpsOption,
  RESOLUTION_OPTIONS,
  ResolutionOption,
  StudioProject,
  StudioScene,
  clampSceneCount,
  clampSceneLength,
  resolveImageSettings,
  resolveVideoSettings,
} from './shared/modelCapabilities';
import { LibrarySheet } from './components/LibrarySheet';
import { SceneCard } from './components/SceneCard';
import { VideoConfirmModal } from './components/VideoConfirmModal';
import { SavedProjectsView } from './components/SavedProjectsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

type ActiveTab = 'studio' | 'scenes' | 'saved';

const STORAGE_KEY = 'asmrvip_saved_projects_v1';

function loadSavedProjects(): StudioProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistProjects(projects: StudioProject[]) {
  try {
    // Strip large binary/data URLs before writing to localStorage to stay safely under quota
    const lightweight = projects.slice(0, 20).map((p) => ({
      ...p,
      scenes: p.scenes.map((s) => ({
        ...s,
        generatedImageUrl: undefined,
        generatedVideoUrl: undefined,
      })),
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweight));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [libraryOpen, setLibraryOpen] = useState(false);

  // Form controls
  const [title, setTitle] = useState('');
  const [resolution, setResolution] = useState<ResolutionOption>('720p');
  const [fps, setFps] = useState<FpsOption>(24);
  const [sceneLengthSec, setSceneLengthSec] = useState<number>(5);
  const [sceneCount, setSceneCount] = useState<number>(4);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('9:16');
  const [selectedStyle, setSelectedStyle] = useState<string>(ANIME_STYLES[0].id);
  const [selectedMoment, setSelectedMoment] = useState<string>(MOMENTS_MOODS[0].id);
  const [selectedCamera, setSelectedCamera] = useState<string>(CAMERA_ANGLES[0].id);
  const [selectedSounds, setSelectedSounds] = useState<string[]>(['rain', 'ceramic-tap']);
  const [selectedLibraryIds, setSelectedLibraryIds] = useState<string[]>([]);

  // Active storyboard state
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [scenes, setScenes] = useState<StudioScene[]>([]);
  const [savedProjects, setSavedProjects] = useState<StudioProject[]>(() => loadSavedProjects());

  // Loading & errors
  const [isGeneratingPrompts, setIsGeneratingPrompts] = useState(false);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [imageLoadingById, setImageLoadingById] = useState<Record<string, boolean>>({});
  const [videoLoadingById, setVideoLoadingById] = useState<Record<string, boolean>>({});
  const [imageErrorById, setImageErrorById] = useState<Record<string, string>>({});
  const [videoErrorById, setVideoErrorById] = useState<Record<string, string>>({});

  // Mandatory paid-cost confirmation modal state
  const [pendingVideoScene, setPendingVideoScene] = useState<StudioScene | null>(null);

  useEffect(() => {
    persistProjects(savedProjects);
  }, [savedProjects]);

  const selectedLibraryItems = useMemo(
    () => LIBRARY_ITEMS.filter((item) => selectedLibraryIds.includes(item.id)),
    [selectedLibraryIds]
  );

  const imageResolutionPlan = useMemo(
    () => resolveImageSettings(resolution, aspectRatio),
    [resolution, aspectRatio]
  );

  const videoResolutionPlan = useMemo(
    () =>
      resolveVideoSettings({
        resolution,
        aspectRatio,
        sceneLengthSec,
        fps,
      }),
    [resolution, aspectRatio, sceneLengthSec, fps]
  );

  const totalAdjustments = useMemo(() => {
    return [...imageResolutionPlan.adjustments, ...videoResolutionPlan.adjustments];
  }, [imageResolutionPlan, videoResolutionPlan]);

  const toggleSound = (id: string) => {
    setSelectedSounds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const toggleLibraryItem = (item: LibraryItem) => {
    setSelectedLibraryIds((prev) => {
      const exists = prev.includes(item.id);
      if (exists) return prev.filter((id) => id !== item.id);
      return [...prev, item.id];
    });
    if (!selectedLibraryIds.includes(item.id)) {
      setSelectedSounds((prev) => {
        const merged = new Set([...prev, ...item.suggestedSounds]);
        return Array.from(merged).slice(0, 8);
      });
    }
  };

  const applySingleLibraryItem = (item: LibraryItem) => {
    setTitle(item.titleMy);
    setSelectedLibraryIds([item.id]);
    setSelectedSounds(item.suggestedSounds);
    if (item.suggestedMoment) {
      setSelectedMoment(item.suggestedMoment);
    }
    setLibraryOpen(false);
    setActiveTab('studio');
  };

  const saveProjectSnapshot = (projTitle: string, nextScenes: StudioScene[], existingId?: string | null) => {
    const id = existingId || `proj-${Date.now()}`;
    const snapshot: StudioProject = {
      id,
      title: projTitle,
      createdAt: new Date().toISOString(),
      resolution,
      fps,
      sceneLengthSec,
      sceneCount: nextScenes.length,
      aspectRatio,
      selectedSounds,
      selectedStyle,
      selectedMoment,
      selectedCamera,
      selectedLibraryItems: selectedLibraryIds,
      scenes: nextScenes,
    };
    setCurrentProjectId(id);
    setSavedProjects((prev) => {
      const without = prev.filter((p) => p.id !== id);
      return [snapshot, ...without];
    });
  };

  const handleGeneratePrompts = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = title.trim();
    const fallbackTitle =
      trimmed || selectedLibraryItems.map((i) => i.titleMy).join(' နှင့် ');

    if (!fallbackTitle) {
      setPromptError('ခေါင်းစဉ် ထည့်သွင်းပေးပါ သို့မဟုတ် ညာဘက်အပေါ် "+" ခလုတ်မှ ASMR အမျိုးအစား ရွေးချယ်ပါ။');
      return;
    }

    if (!trimmed) setTitle(fallbackTitle);

    setPromptError(null);
    setIsGeneratingPrompts(true);

    try {
      const styleCue = ANIME_STYLES.find((s) => s.id === selectedStyle)?.promptCue ?? '';
      const momentCue = MOMENTS_MOODS.find((m) => m.id === selectedMoment)?.promptCue ?? '';
      const cameraCue = CAMERA_ANGLES.find((c) => c.id === selectedCamera)?.promptCue ?? '';
      const soundCues = ASMR_SOUNDS.filter((s) => selectedSounds.includes(s.id)).map(
        (s) => s.promptCue
      );
      const libraryCues = selectedLibraryItems.map((item) => item.promptCue);

      const response = await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: fallbackTitle,
          resolution,
          fps,
          sceneLengthSec,
          sceneCount,
          aspectRatio,
          sounds: soundCues,
          style: styleCue,
          moment: momentCue,
          camera: cameraCue,
          libraryItems: libraryCues,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Prompt ဖန်တီးမှု မအောင်မြင်ပါ။');
      }

      const generated: StudioScene[] = Array.isArray(data.scenes) ? data.scenes : [];
      if (generated.length === 0) {
        throw new Error('မြင်ကွင်း Prompt များ မရရှိပါ။ ထပ်မံစမ်းသပ်ပါ။');
      }

      setScenes(generated);
      setImageErrorById({});
      setVideoErrorById({});
      saveProjectSnapshot(fallbackTitle, generated, null);
      setActiveTab('scenes');
    } catch (err) {
      setPromptError(err instanceof Error ? err.message : 'အမှားတစ်ခု ဖြစ်ပွားပါသည်။');
    } finally {
      setIsGeneratingPrompts(false);
    }
  };

  const handleUpdatePrompt = (
    sceneId: string,
    field: 'imagePrompt' | 'videoPrompt',
    value: string
  ) => {
    setScenes((prev) => {
      const updated = prev.map((s) => (s.id === sceneId ? { ...s, [field]: value } : s));
      if (currentProjectId) {
        saveProjectSnapshot(title.trim() || 'AsmrVip Project', updated, currentProjectId);
      }
      return updated;
    });
  };

  const handleGenerateImage = async (scene: StudioScene) => {
    setImageLoadingById((prev) => ({ ...prev, [scene.id]: true }));
    setImageErrorById((prev) => ({ ...prev, [scene.id]: '' }));

    try {
      const response = await fetch('/api/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: scene.imagePrompt,
          resolution,
          aspectRatio,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'ပုံဖန်တီးမှု မအောင်မြင်ပါ။');
      }

      const note =
        data.appliedSettings
          ? `${data.appliedSettings.imageSize} · ${data.appliedSettings.aspectRatio} · Gemini`
          : 'Gemini ပုံ ဖန်တီးပြီး';

      setScenes((prev) =>
        prev.map((s) =>
          s.id === scene.id
            ? {
                ...s,
                generatedImageUrl: data.imageUrl,
                generatedImageNoteMy: note,
              }
            : s
        )
      );
    } catch (err) {
      setImageErrorById((prev) => ({
        ...prev,
        [scene.id]: err instanceof Error ? err.message : 'ပုံဖန်တီးမှု အမှားဖြစ်ပွားပါသည်။',
      }));
    } finally {
      setImageLoadingById((prev) => ({ ...prev, [scene.id]: false }));
    }
  };

  const handleConfirmGenerateVideo = async (useGeneratedImageAsStart: boolean) => {
    if (!pendingVideoScene) return;
    const scene = pendingVideoScene;
    setPendingVideoScene(null);

    setVideoLoadingById((prev) => ({ ...prev, [scene.id]: true }));
    setVideoErrorById((prev) => ({ ...prev, [scene.id]: '' }));

    try {
      const response = await fetch('/api/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: scene.videoPrompt,
          resolution,
          aspectRatio,
          sceneLengthSec: scene.durationSec || sceneLengthSec,
          fps,
          userConfirmedCost: true,
          sourceImageDataUrl:
            useGeneratedImageAsStart && scene.generatedImageUrl
              ? scene.generatedImageUrl
              : undefined,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'ဗီဒီယို ဖန်တီးမှု မအောင်မြင်ပါ။');
      }

      const blob = await response.blob();
      const videoUrl = URL.createObjectURL(blob);
      const usedResolution = response.headers.get('X-AsmrVip-Resolution') || videoResolutionPlan.resolution;
      const usedRatio = response.headers.get('X-AsmrVip-Aspect-Ratio') || videoResolutionPlan.aspectRatio;
      const usedDuration = Number(response.headers.get('X-AsmrVip-Duration')) || videoResolutionPlan.durationSec;
      const usedFps = Number(response.headers.get('X-AsmrVip-FPS')) || videoResolutionPlan.fps;

      setScenes((prev) =>
        prev.map((s) =>
          s.id === scene.id
            ? {
                ...s,
                generatedVideoUrl: videoUrl,
                generatedVideoMimeType: blob.type || 'video/mp4',
                usedVideoSettings: {
                  resolution: usedResolution,
                  aspectRatio: usedRatio,
                  durationSec: usedDuration,
                  fps: usedFps,
                },
              }
            : s
        )
      );
    } catch (err) {
      setVideoErrorById((prev) => ({
        ...prev,
        [scene.id]: err instanceof Error ? err.message : 'ဗီဒီယို ဖန်တီးမှု အမှားဖြစ်ပွားပါသည်။',
      }));
    } finally {
      setVideoLoadingById((prev) => ({ ...prev, [scene.id]: false }));
    }
  };

  const handleExportPrompts = () => {
    if (scenes.length === 0) return;
    const lines = [
      `AsmrVip — ${title || 'Untitled Project'}`,
      `Settings: ${resolution} | ${aspectRatio} | ${fps}fps | ${sceneLengthSec}s × ${scenes.length} scenes`,
      `Effective Video Model Settings: ${videoResolutionPlan.resolution} | ${videoResolutionPlan.aspectRatio} | ${videoResolutionPlan.durationSec}s | 24fps`,
      '------------------------------------------------------------',
      ...scenes.flatMap((s) => [
        `\n[Scene ${s.sceneNumber}] ${s.titleMy} (${s.durationSec}s)`,
        `Summary: ${s.summaryMy}`,
        `ASMR Cue: ${s.asmrCueMy}`,
        `Image Prompt: ${s.imagePrompt}`,
        `Video Prompt: ${s.videoPrompt}`,
      ]),
      '\nPowered by Josephh Thang Bbue',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asmrvip-prompts-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenSavedProject = (proj: StudioProject) => {
    setCurrentProjectId(proj.id);
    setTitle(proj.title);
    setResolution(proj.resolution);
    setFps(proj.fps);
    setSceneLengthSec(proj.sceneLengthSec);
    setSceneCount(proj.sceneCount);
    setAspectRatio(proj.aspectRatio);
    setSelectedSounds(proj.selectedSounds);
    setSelectedStyle(proj.selectedStyle);
    setSelectedMoment(proj.selectedMoment);
    setSelectedCamera(proj.selectedCamera);
    setSelectedLibraryIds(proj.selectedLibraryItems);
    setScenes(proj.scenes);
    setActiveTab('scenes');
  };

  const handleDeleteSavedProject = (id: string) => {
    setSavedProjects((prev) => prev.filter((p) => p.id !== id));
    if (currentProjectId === id) {
      setCurrentProjectId(null);
    }
  };

  const quickTemplates = useMemo(
    () => [
      {
        item: LIBRARY_ITEMS.find((i) => i.id === 'food-mohinga')!,
        img: GENERATED_ASSETS.mohinga,
      },
      {
        item: LIBRARY_ITEMS.find((i) => i.id === 'food-shortcake')!,
        img: GENERATED_ASSETS.desserts,
      },
      {
        item: LIBRARY_ITEMS.find((i) => i.id === 'asmr-rain-window')!,
        img: GENERATED_ASSETS.rainWindow,
      },
      {
        item: LIBRARY_ITEMS.find((i) => i.id === 'asmr-tea-ceremony')!,
        img: GENERATED_ASSETS.teaCeremony,
      },
    ],
    []
  );

  const isAnyVideoSubmitting = Object.values(videoLoadingById).some(Boolean);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6F1] text-[#1D2230]">
      {/* Sticky Top Bar (compact 56px, single-line controls, top-right "+" opens Library) */}
      <header className="sticky top-0 z-30 h-14 pt-safe bg-[#FAF6F1]/92 backdrop-blur-md border-b border-[#1D2230]/8">
        <div className="max-w-7xl mx-auto h-full px-4 lg:px-8 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('studio');
            }}
            className="font-display text-xl font-bold tracking-tight text-[#1D2230] whitespace-nowrap shrink-0"
          >
            AsmrVip
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#535B6D]">
            <button
              type="button"
              onClick={() => setActiveTab('studio')}
              className={`py-1 border-b-2 transition whitespace-nowrap shrink-0 ${
                activeTab === 'studio'
                  ? 'border-[#D94B63] text-[#1D2230]'
                  : 'border-transparent hover:text-[#1D2230]'
              }`}
            >
              ဖန်တီးမည်
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('scenes')}
              className={`py-1 border-b-2 transition whitespace-nowrap shrink-0 ${
                activeTab === 'scenes'
                  ? 'border-[#D94B63] text-[#1D2230]'
                  : 'border-transparent hover:text-[#1D2230]'
              }`}
            >
              မြင်ကွင်းများ {scenes.length > 0 ? `(${scenes.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`py-1 border-b-2 transition whitespace-nowrap shrink-0 ${
                activeTab === 'saved'
                  ? 'border-[#D94B63] text-[#1D2230]'
                  : 'border-transparent hover:text-[#1D2230]'
              }`}
            >
              သိမ်းထားသည်
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setLibraryOpen(true)}
              aria-label="ASMR အမျိုးအစားနှင့် အစားအသောက် စာကြည့်တိုက် ဖွင့်မည်"
              title="ASMR စာကြည့်တိုက်"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#D94B63] text-white hover:bg-[#BE3950] active:scale-95 transition shadow-sm shrink-0"
            >
              <Plus className="w-5 h-5" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-8 pt-5 pb-24 lg:pb-10">
        {activeTab === 'saved' ? (
          <div className="space-y-5">
            <div>
              <h1 className="text-xl lg:text-2xl font-semibold text-[#1D2230]">
                သိမ်းထားသော ပရောဂျက်များ
              </h1>
              <p className="text-sm text-[#535B6D] mt-1">
                ဤဖုန်း/စက်ထဲတွင် သိမ်းဆည်းထားသော Anime ASMR Prompt စတိုရီဘုတ်များ
              </p>
            </div>
            <SavedProjectsView
              projects={savedProjects}
              onOpenProject={handleOpenSavedProject}
              onDeleteProject={handleDeleteSavedProject}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left Column: Studio Controls (hidden on mobile when viewing scenes tab) */}
            <section
              className={`lg:col-span-5 space-y-5 ${
                activeTab === 'scenes' ? 'hidden lg:block' : 'block'
              }`}
            >
              {/* Atmospheric Anime Hero */}
              <div className="relative overflow-hidden rounded-3xl aspect-[16/9] bg-[#EFE6DC]">
                <img
                  src={GENERATED_ASSETS.heroCafe}
                  alt="AsmrVip Anime Cafe Studio"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1D2230]/82 via-[#1D2230]/35 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                  <h1 className="text-lg sm:text-xl font-semibold leading-snug text-balance">
                    Anime ASMR ဇာတ်လမ်းနှင့် ဗီဒီယို စတူဒီယို
                  </h1>
                  <p className="text-xs sm:text-sm text-white/88 mt-1 leading-relaxed">
                    ခေါင်းစဉ် ထည့်သွင်းပြီး Gemini ပုံ၊ Veo ဗီဒီယို Prompt နှင့် ဗီဒီယိုများ ဖန်တီးပါ
                  </p>
                </div>
              </div>

              {/* Studio Form */}
              <form
                onSubmit={handleGeneratePrompts}
                className="rounded-3xl bg-white border border-[#1D2230]/8 p-5 space-y-5"
              >
                {/* Title Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="asmr-title"
                      className="text-sm font-semibold text-[#1D2230]"
                    >
                      ခေါင်းစဉ် ထည့်ပါ
                    </label>
                    <button
                      type="button"
                      onClick={() => setLibraryOpen(true)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#D94B63] hover:underline whitespace-nowrap"
                    >
                      <Utensils className="w-3.5 h-3.5" />
                      <span>စာကြည့်တိုက်မှ ရွေးမည်</span>
                    </button>
                  </div>
                  <input
                    id="asmr-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="ဥပမာ - မိုးရွာညနေခင်း မုန့်ဟင်းခါးပူပူ ASMR"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#FAF6F1] border border-[#1D2230]/12 text-sm text-[#1D2230] placeholder:text-[#8E95A5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B63]/40"
                  />

                  {selectedLibraryItems.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedLibraryItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleLibraryItem(item)}
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-[#FFF2F5] border border-[#D94B63]/25 text-xs text-[#9E233A] hover:bg-[#FFE3E9] transition"
                        >
                          <span>{item.titleMy}</span>
                          <X className="w-3 h-3" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Aspect Ratio */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-[#1D2230] block">
                    ဗီဒီယို အချိုး (Ratio)
                  </span>
                  <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#F3ECE4] rounded-xl">
                    {ASPECT_RATIO_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAspectRatio(opt.value)}
                        className={`min-h-[44px] px-1.5 rounded-lg text-center transition ${
                          aspectRatio === opt.value
                            ? 'bg-white text-[#1D2230] shadow-sm font-semibold'
                            : 'text-[#535B6D] hover:text-[#1D2230]'
                        }`}
                      >
                        <span className="block text-xs tabular-nums leading-tight">{opt.label}</span>
                        <span className="block text-[10px] text-[#767D8E] leading-tight truncate">
                          {opt.desc}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Resolution */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-[#1D2230] block">
                    ကြည်လင်ပြတ်သားမှု (360p – 4K)
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {RESOLUTION_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setResolution(opt.value)}
                        className={`min-h-[44px] px-2 rounded-xl border text-xs font-medium tabular-nums transition ${
                          resolution === opt.value
                            ? 'bg-[#2C3E63] border-[#2C3E63] text-white'
                            : 'bg-[#FAF6F1] border-[#1D2230]/10 text-[#1D2230] hover:bg-[#EFE6DC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* FPS */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-[#1D2230] block">
                    Frame Rate (FPS 24 – 60)
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {FPS_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setFps(opt)}
                        className={`min-h-[44px] rounded-xl border text-xs font-medium tabular-nums transition ${
                          fps === opt
                            ? 'bg-[#2C3E63] border-[#2C3E63] text-white'
                            : 'bg-[#FAF6F1] border-[#1D2230]/10 text-[#1D2230] hover:bg-[#EFE6DC]'
                        }`}
                      >
                        {opt} fps
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scene Length (1-10s) & Scene Count (1-20) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="scene-len" className="font-semibold text-[#1D2230]">
                        မြင်ကွင်း ကြာချိန်
                      </label>
                      <span className="tabular-nums font-semibold text-[#D94B63]">
                        {sceneLengthSec}s
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="ကြာချိန် လျှော့မည်"
                        onClick={() => setSceneLengthSec((v) => clampSceneLength(v - 1))}
                        className="min-h-[38px] min-w-[38px] rounded-lg bg-[#F3ECE4] flex items-center justify-center text-[#1D2230] hover:bg-[#E7DDD0]"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        id="scene-len"
                        type="range"
                        min={1}
                        max={10}
                        step={1}
                        value={sceneLengthSec}
                        onChange={(e) => setSceneLengthSec(Number(e.target.value))}
                        className="asmr-slider flex-1"
                      />
                      <button
                        type="button"
                        aria-label="ကြာချိန် တိုးမည်"
                        onClick={() => setSceneLengthSec((v) => clampSceneLength(v + 1))}
                        className="min-h-[38px] min-w-[38px] rounded-lg bg-[#F3ECE4] flex items-center justify-center text-[#1D2230] hover:bg-[#E7DDD0]"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="scene-count" className="font-semibold text-[#1D2230]">
                        မြင်ကွင်း အရေအတွက်
                      </label>
                      <span className="tabular-nums font-semibold text-[#D94B63]">
                        {sceneCount} ခု
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="မြင်ကွင်း လျှော့မည်"
                        onClick={() => setSceneCount((v) => clampSceneCount(v - 1))}
                        className="min-h-[38px] min-w-[38px] rounded-lg bg-[#F3ECE4] flex items-center justify-center text-[#1D2230] hover:bg-[#E7DDD0]"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        id="scene-count"
                        type="range"
                        min={1}
                        max={20}
                        step={1}
                        value={sceneCount}
                        onChange={(e) => setSceneCount(Number(e.target.value))}
                        className="asmr-slider flex-1"
                      />
                      <button
                        type="button"
                        aria-label="မြင်ကွင်း တိုးမည်"
                        onClick={() => setSceneCount((v) => clampSceneCount(v + 1))}
                        className="min-h-[38px] min-w-[38px] rounded-lg bg-[#F3ECE4] flex items-center justify-center text-[#1D2230] hover:bg-[#E7DDD0]"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Model Compatibility Notice */}
                {totalAdjustments.length > 0 && (
                  <div className="rounded-2xl bg-[#FFF6E9] border border-[#D9822B]/25 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8A4608]">
                      <Info className="w-4 h-4 shrink-0" />
                      <span>မော်ဒယ် အနီးစပ်ဆုံး ဆက်တင် အသိပေးချက်</span>
                    </div>
                    <ul className="space-y-1 text-[11px] leading-relaxed text-[#7C3A0B]">
                      {totalAdjustments.map((adj, idx) => (
                        <li key={`${adj.field}-${idx}`}>• {adj.messageMy}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Style, Moment & Camera */}
                <div className="space-y-3 pt-2 border-t border-[#1D2230]/8">
                  <div className="space-y-1.5">
                    <label htmlFor="anime-style" className="text-xs font-semibold text-[#1D2230]">
                      Anime စတိုင် (၁၄ မျိုး)
                    </label>
                    <select
                      id="anime-style"
                      value={selectedStyle}
                      onChange={(e) => setSelectedStyle(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F1] border border-[#1D2230]/12 text-sm text-[#1D2230] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B63]/40"
                    >
                      {ANIME_STYLES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.labelMy}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="moment-select" className="text-xs font-semibold text-[#1D2230]">
                        အချိန်အခါ / ရသ (၁၆ မျိုး)
                      </label>
                      <select
                        id="moment-select"
                        value={selectedMoment}
                        onChange={(e) => setSelectedMoment(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F1] border border-[#1D2230]/12 text-sm text-[#1D2230] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B63]/40"
                      >
                        {MOMENTS_MOODS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.labelMy}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="camera-select" className="text-xs font-semibold text-[#1D2230]">
                        ကင်မရာ ရှုထောင့် (၁၆ မျိုး)
                      </label>
                      <select
                        id="camera-select"
                        value={selectedCamera}
                        onChange={(e) => setSelectedCamera(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF6F1] border border-[#1D2230]/12 text-sm text-[#1D2230] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D94B63]/40"
                      >
                        {CAMERA_ANGLES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.labelMy}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* ASMR Sounds Multi-Select */}
                <div className="space-y-2 pt-2 border-t border-[#1D2230]/8">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1D2230]">
                      ASMR အသံများ (၂၄ မျိုး — အများအပြား ရွေးနိုင်)
                    </span>
                    <span className="text-[#767D8E] tabular-nums">
                      {selectedSounds.length} ခု ရွေးထား
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {ASMR_SOUNDS.map((sound) => {
                      const active = selectedSounds.includes(sound.id);
                      return (
                        <button
                          key={sound.id}
                          type="button"
                          onClick={() => toggleSound(sound.id)}
                          className={`min-h-[36px] px-3 rounded-xl border text-xs transition ${
                            active
                              ? 'bg-[#D94B63] border-[#D94B63] text-white font-medium'
                              : 'bg-[#FAF6F1] border-[#1D2230]/10 text-[#535B6D] hover:text-[#1D2230] hover:bg-[#EFE6DC]'
                          }`}
                        >
                          {sound.labelMy}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {promptError && (
                  <div className="rounded-xl bg-[#FFF0F2] border border-[#D94B63]/30 p-3 flex items-start gap-2 text-xs text-[#9E233A]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{promptError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isGeneratingPrompts}
                  className="w-full min-h-[50px] rounded-xl bg-[#D94B63] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#BE3950] active:scale-[0.98] transition shadow-sm disabled:opacity-60"
                >
                  {isGeneratingPrompts ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Prompt များ ဖန်တီးနေပါသည်...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Prompt များ ဖန်တီးမည်</span>
                    </>
                  )}
                </button>
              </form>
            </section>

            {/* Right Column: Live Storyboard / Quick-Start Templates */}
            <section
              className={`lg:col-span-7 space-y-5 ${
                activeTab === 'studio' ? 'hidden lg:block' : 'block'
              }`}
            >
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg lg:text-xl font-semibold text-[#1D2230]">
                    {scenes.length > 0 ? title || 'မြင်ကွင်း စတိုရီဘုတ်' : 'အမြန်စတင်ရန် Anime စံနမူနာများ'}
                  </h2>
                  <p className="text-xs text-[#535B6D] mt-0.5 tabular-nums">
                    {scenes.length > 0
                      ? `မြင်ကွင်း ${scenes.length} ခု · စုစုပေါင်း ${scenes.length * sceneLengthSec}s · ${aspectRatio} · ${resolution}`
                      : 'တစ်ချက်နှိပ်ရုံဖြင့် အစားအသောက်နှင့် ASMR အသံများ အလိုအလျောက် ဖြည့်ပေးပါမည်'}
                  </p>
                </div>

                {scenes.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportPrompts}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#1D2230]/15 bg-white text-xs font-medium text-[#1D2230] hover:bg-[#F3ECE4] transition whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Prompt အားလုံး ထုတ်မည်</span>
                  </button>
                )}
              </div>

              {scenes.length === 0 ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {quickTemplates.map(({ item, img }) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => applySingleLibraryItem(item)}
                        className="group text-left rounded-3xl overflow-hidden bg-white border border-[#1D2230]/8 hover:border-[#D94B63]/40 transition flex flex-col"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE6DC]">
                          <img
                            src={img}
                            alt={item.titleMy}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        </div>
                        <div className="p-4 space-y-1">
                          <p className="text-[11px] text-[#767D8E]">{item.subGroupMy}</p>
                          <p className="text-sm font-semibold text-[#1D2230]">{item.titleMy}</p>
                          <p className="text-xs text-[#535B6D] leading-relaxed">{item.subtitleMy}</p>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="rounded-3xl bg-[#F3ECE4]/70 border border-[#1D2230]/8 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold text-[#1D2230]">
                        နောက်ထပ် ASMR အမျိုးအစားနှင့် အစားအသောက် ၅၂ မျိုး
                      </h3>
                      <p className="text-xs text-[#535B6D] leading-relaxed">
                        ညာဘက်အပေါ်ရှိ “+” ခလုတ်ကို နှိပ်ပြီး ရှမ်းခေါက်ဆွဲ၊ ရာမင်၊ မိုချီ၊ တန်းဟူလူ နှင့် မိုးရွာသံများကို စိတ်ကြိုက် ရွေးချယ်ပါ။
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLibraryOpen(true)}
                      className="min-h-[44px] px-4 rounded-xl bg-[#2C3E63] text-white text-xs font-medium hover:bg-[#22314F] transition whitespace-nowrap shrink-0"
                    >
                      စာကြည့်တိုက် ဖွင့်မည်
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {scenes.map((scene) => (
                    <SceneCard
                      key={scene.id}
                      scene={scene}
                      aspectRatio={aspectRatio}
                      isGeneratingImage={Boolean(imageLoadingById[scene.id])}
                      isGeneratingVideo={Boolean(videoLoadingById[scene.id])}
                      imageError={imageErrorById[scene.id]}
                      videoError={videoErrorById[scene.id]}
                      onUpdatePrompt={handleUpdatePrompt}
                      onGenerateImage={handleGenerateImage}
                      onRequestVideo={(s) => setPendingVideoScene(s)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Quiet Footer pinned right-aligned as requested */}
        <footer className="mt-10 pt-4 border-t border-[#1D2230]/8 flex items-center justify-end">
          <p className="font-display text-xs font-medium text-[#535B6D] tracking-wide">
            Powered by Josephh Thang Bbue
          </p>
        </footer>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (56px compact thumb zone) */}
      <nav
        aria-label="အဓိက မီနူး"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 pb-safe bg-[#FAF6F1]/95 backdrop-blur-md border-t border-[#1D2230]/10 grid grid-cols-3"
      >
        <button
          type="button"
          onClick={() => setActiveTab('studio')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
            activeTab === 'studio' ? 'text-[#D94B63]' : 'text-[#535B6D]'
          }`}
        >
          <Sparkles className="w-5 h-5" />
          <span>ဖန်တီးမည်</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('scenes')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
            activeTab === 'scenes' ? 'text-[#D94B63]' : 'text-[#535B6D]'
          }`}
        >
          <Layers className="w-5 h-5" />
          <span>မြင်ကွင်း{scenes.length > 0 ? ` (${scenes.length})` : ''}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('saved')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
            activeTab === 'saved' ? 'text-[#D94B63]' : 'text-[#535B6D]'
          }`}
        >
          <Bookmark className="w-5 h-5" />
          <span>သိမ်းထား</span>
        </button>
      </nav>

      {/* Top-right "+" Library Sheet */}
      <LibrarySheet
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        selectedIds={selectedLibraryIds}
        onToggleItem={toggleLibraryItem}
        onApplySingle={applySingleLibraryItem}
        onConfirmSelection={() => setLibraryOpen(false)}
      />

      {/* Mandatory Cost Confirmation Modal BEFORE every video generation */}
      <VideoConfirmModal
        open={Boolean(pendingVideoScene)}
        scene={pendingVideoScene}
        resolution={resolution}
        aspectRatio={aspectRatio}
        sceneLengthSec={sceneLengthSec}
        fps={fps}
        isSubmitting={isAnyVideoSubmitting}
        onCancel={() => setPendingVideoScene(null)}
        onConfirm={handleConfirmGenerateVideo}
      />

      {/* Offline PWA Banner */}
      <OfflineIndicator />
    </div>
  );
}
