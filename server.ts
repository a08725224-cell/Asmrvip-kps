import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  AspectRatioOption,
  FpsOption,
  IMAGE_MODEL_ID,
  PROMPT_MODEL_ID,
  ResolutionOption,
  VIDEO_MODEL_ID,
  clampSceneCount,
  clampSceneLength,
  resolveImageSettings,
  resolveVideoSettings,
} from './src/shared/modelCapabilities.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const VALID_RESOLUTIONS = new Set<ResolutionOption>(['360p', '480p', '720p', '1080p', '2K', '4K']);
const VALID_RATIOS = new Set<AspectRatioOption>(['1:1', '4:5', '16:9', '9:16']);
const VALID_FPS = new Set<FpsOption>([24, 30, 48, 60]);

function getApiKey(): string {
  return (process.env.GEMINI_API_KEY ?? '').trim();
}

function createClients() {
  const apiKey = getApiKey();
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
  const mediaBetaAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
  return { ai, mediaBetaAi };
}

function extractErrorMessage(err: unknown): { status: number; messageMy: string; detail: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (!getApiKey()) {
    return {
      status: 503,
      messageMy:
        'GEMINI_API_KEY မသတ်မှတ်ရသေးပါ။ Settings > Secrets တွင် API Key ထည့်သွင်းပြီး ပြန်လည်စမ်းသပ်ပါ။',
      detail: 'Missing GEMINI_API_KEY environment variable.',
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      messageMy:
        'ဤမော်ဒယ်သည် အခပေး API Key (Paid Tier) လိုအပ်နိုင်ပါသည် သို့မဟုတ် အသုံးပြုခွင့် ကန့်သတ်ချက် ပြည့်သွားပါသည်။ Settings > Secrets တွင် Paid Key ကို ရွေးချယ်ပြီး ထပ်မံစမ်းသပ်ပါ။',
      detail: raw,
    };
  }
  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return {
      status: 403,
      messageMy:
        'API Key ခွင့်ပြုချက် မရှိပါ သို့မဟုတ် မှားယွင်းနေပါသည်။ Settings > Secrets တွင် API Key ကို စစ်ဆေးပါ။',
      detail: raw,
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      status: 404,
      messageMy:
        'မော်ဒယ်ကို ရှာမတွေ့ပါ သို့မဟုတ် ဤ API Key ဖြင့် အသုံးပြုခွင့် မရှိသေးပါ။',
      detail: raw,
    };
  }
  return {
    status: 500,
    messageMy: 'AI ဝန်ဆောင်မှုသို့ ချိတ်ဆက်ရာတွင် အမှားဖြစ်ပွားပါသည်။ ခဏနေမှ ထပ်မံစမ်းသပ်ပါ။',
    detail: raw,
  };
}

function sanitizeText(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeStringArray(value: unknown, maxItems = 12, maxLen = 120): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

const app = express();
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    models: {
      prompts: PROMPT_MODEL_ID,
      image: IMAGE_MODEL_ID,
      video: VIDEO_MODEL_ID,
    },
  });
});

app.post('/api/prompts', async (req: Request, res: Response) => {
  try {
    if (!getApiKey()) {
      const info = extractErrorMessage(new Error('missing key'));
      res.status(info.status).json({ error: info.messageMy, detail: info.detail });
      return;
    }

    const body = req.body ?? {};
    const title = sanitizeText(body.title, 200);
    if (!title) {
      res.status(400).json({ error: 'ခေါင်းစဉ် ထည့်သွင်းပေးပါ။' });
      return;
    }

    const resolutionRaw = sanitizeText(body.resolution, 16) as ResolutionOption;
    const resolution: ResolutionOption = VALID_RESOLUTIONS.has(resolutionRaw) ? resolutionRaw : '720p';
    const ratioRaw = sanitizeText(body.aspectRatio, 16) as AspectRatioOption;
    const aspectRatio: AspectRatioOption = VALID_RATIOS.has(ratioRaw) ? ratioRaw : '9:16';
    const fpsRaw = Number(body.fps) as FpsOption;
    const fps: FpsOption = VALID_FPS.has(fpsRaw) ? fpsRaw : 24;
    const sceneLengthSec = clampSceneLength(body.sceneLengthSec);
    const sceneCount = clampSceneCount(body.sceneCount);

    const sounds = sanitizeStringArray(body.sounds, 12, 100);
    const style = sanitizeText(body.style, 140) || 'Makoto Shinkai atmospheric anime style';
    const moment = sanitizeText(body.moment, 140) || 'Cozy twilight rain ambiance';
    const camera = sanitizeText(body.camera, 140) || 'Intimate macro close-up';
    const libraryItems = sanitizeStringArray(body.libraryItems, 16, 120);

    const imageResolved = resolveImageSettings(resolution, aspectRatio);
    const videoResolved = resolveVideoSettings({
      resolution,
      aspectRatio,
      sceneLengthSec,
      fps,
    });

    const { ai } = createClients();

    const systemInstruction = `You are a master anime film director and ASMR sensory storyboard writer for "AsmrVip".
Given a Burmese or English title and creative selections, generate exactly ${sceneCount} cohesive, mouthwatering or deeply relaxing anime ASMR scenes.
Rules:
- titleMy, summaryMy, asmrCueMy, cameraLabelMy MUST be written in natural, vivid, polite Burmese (မြန်မာဘာသာ).
- imagePrompt MUST be written in rich, vivid English optimized for Gemini Image generation (${imageResolved.model}). Include anime art style, lighting, textures, framing for ${aspectRatio}, and cozy ASMR visual details. Never mention text/watermarks.
- videoPrompt MUST be written in vivid English optimized for Veo / Omni Flash video generation (${videoResolved.model}). Include camera motion, tactile physical action (steam, pouring, crunching, slicing, rain streaks), gentle pacing suitable for ${videoResolved.durationSec}s at ${videoResolved.fps}fps, explicit binaural ASMR sound cues, and ${videoResolved.cropHint ?? `aspect ratio ${videoResolved.aspectRatio}`}.
- Progress naturally from Scene 1 (establishing sensory setup) through satisfying peak ASMR moments to the final serene closing shot.
- Return strictly JSON matching the provided schema.`;

    const promptInput = [
      `Project Title: ${title}`,
      `Scene Count: ${sceneCount}`,
      `Scene Length (requested): ${sceneLengthSec}s (video model will use ${videoResolved.durationSec}s)`,
      `Aspect Ratio (requested): ${aspectRatio} (video model will use ${videoResolved.aspectRatio})`,
      `Resolution (requested): ${resolution}`,
      `FPS (requested): ${fps} (video model native 24 fps)`,
      `Anime Art Style: ${style}`,
      `Moment / Mood: ${moment}`,
      `Preferred Camera Angle: ${camera}`,
      `ASMR Sounds: ${sounds.length ? sounds.join(', ') : 'Gentle ambient foley, crisp tactile textures'}`,
      `Featured Foods / ASMR Types: ${libraryItems.length ? libraryItems.join(', ') : title}`,
      `Generate exactly ${sceneCount} scenes in chronological storytelling order.`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: PROMPT_MODEL_ID,
      system_instruction: systemInstruction,
      input: promptInput,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sceneNumber: { type: 'integer' },
                  titleMy: { type: 'string' },
                  summaryMy: { type: 'string' },
                  asmrCueMy: { type: 'string' },
                  cameraLabelMy: { type: 'string' },
                  imagePrompt: { type: 'string' },
                  videoPrompt: { type: 'string' },
                },
                required: [
                  'sceneNumber',
                  'titleMy',
                  'summaryMy',
                  'asmrCueMy',
                  'cameraLabelMy',
                  'imagePrompt',
                  'videoPrompt',
                ],
              },
            },
          },
          required: ['scenes'],
        },
      },
    });

    const rawText = interaction.output_text?.trim() ?? '';
    if (!rawText) {
      res.status(502).json({
        error: 'Prompt များကို မော်ဒယ်မှ မရရှိပါ။ ထပ်မံစမ်းသပ်ပါ။',
      });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      scenes?: Array<{
        sceneNumber?: number;
        titleMy?: string;
        summaryMy?: string;
        asmrCueMy?: string;
        cameraLabelMy?: string;
        imagePrompt?: string;
        videoPrompt?: string;
      }>;
    };

    const scenes = (parsed.scenes ?? []).slice(0, sceneCount).map((s, idx) => ({
      id: `scene-${Date.now()}-${idx + 1}`,
      sceneNumber: idx + 1,
      titleMy: s.titleMy || `မြင်ကွင်း ${idx + 1}`,
      summaryMy: s.summaryMy || '',
      durationSec: sceneLengthSec,
      asmrCueMy: s.asmrCueMy || '',
      cameraLabelMy: s.cameraLabelMy || '',
      imagePrompt: s.imagePrompt || '',
      videoPrompt: s.videoPrompt || '',
    }));

    res.json({
      scenes,
      modelUsed: PROMPT_MODEL_ID,
      imageSettings: imageResolved,
      videoSettings: videoResolved,
    });
  } catch (err) {
    console.error('[POST /api/prompts] error:', err);
    const info = extractErrorMessage(err);
    res.status(info.status).json({ error: info.messageMy, detail: info.detail });
  }
});

app.post('/api/generate-image', async (req: Request, res: Response) => {
  try {
    if (!getApiKey()) {
      const info = extractErrorMessage(new Error('missing key'));
      res.status(info.status).json({ error: info.messageMy, detail: info.detail });
      return;
    }

    const body = req.body ?? {};
    const prompt = sanitizeText(body.prompt, 2500);
    if (!prompt) {
      res.status(400).json({ error: 'Image Prompt မရှိပါ။' });
      return;
    }

    const resolutionRaw = sanitizeText(body.resolution, 16) as ResolutionOption;
    const resolution: ResolutionOption = VALID_RESOLUTIONS.has(resolutionRaw) ? resolutionRaw : '720p';
    const ratioRaw = sanitizeText(body.aspectRatio, 16) as AspectRatioOption;
    const aspectRatio: AspectRatioOption = VALID_RATIOS.has(ratioRaw) ? ratioRaw : '9:16';

    const resolved = resolveImageSettings(resolution, aspectRatio);
    const { ai } = createClients();

    const interaction = await ai.interactions.create({
      model: resolved.model,
      input: prompt,
      response_format: {
        type: 'image',
        aspect_ratio: resolved.aspectRatio,
        image_size: resolved.imageSize,
      },
      store: false,
    });

    const img = interaction.output_image;
    if (!img?.data) {
      res.status(502).json({
        error: 'ပုံဖန်တီးမှု မအောင်မြင်ပါ။ မော်ဒယ်မှ ပုံဒေတာ မရရှိပါ။',
      });
      return;
    }

    const mimeType = img.mime_type || 'image/png';
    res.json({
      imageUrl: `data:${mimeType};base64,${img.data}`,
      mimeType,
      modelUsed: resolved.model,
      appliedSettings: {
        aspectRatio: resolved.aspectRatio,
        imageSize: resolved.imageSize,
      },
      adjustments: resolved.adjustments,
    });
  } catch (err) {
    console.error('[POST /api/generate-image] error:', err);
    const info = extractErrorMessage(err);
    res.status(info.status).json({ error: info.messageMy, detail: info.detail });
  }
});

app.post('/api/generate-video', async (req: Request, res: Response) => {
  try {
    if (!getApiKey()) {
      const info = extractErrorMessage(new Error('missing key'));
      res.status(info.status).json({ error: info.messageMy, detail: info.detail });
      return;
    }

    const body = req.body ?? {};
    if (body.userConfirmedCost !== true) {
      res.status(400).json({
        error: 'ဗီဒီယို ဖန်တီးခြင်းသည် ကုန်ကျစရိတ် ရှိသဖြင့် အတည်ပြုချက် လိုအပ်ပါသည်။',
      });
      return;
    }

    const prompt = sanitizeText(body.prompt, 2500);
    if (!prompt) {
      res.status(400).json({ error: 'Video Prompt မရှိပါ။' });
      return;
    }

    const resolutionRaw = sanitizeText(body.resolution, 16) as ResolutionOption;
    const resolution: ResolutionOption = VALID_RESOLUTIONS.has(resolutionRaw) ? resolutionRaw : '720p';
    const ratioRaw = sanitizeText(body.aspectRatio, 16) as AspectRatioOption;
    const aspectRatio: AspectRatioOption = VALID_RATIOS.has(ratioRaw) ? ratioRaw : '9:16';
    const fpsRaw = Number(body.fps) as FpsOption;
    const fps: FpsOption = VALID_FPS.has(fpsRaw) ? fpsRaw : 24;
    const sceneLengthSec = clampSceneLength(body.sceneLengthSec);

    const resolved = resolveVideoSettings({
      resolution,
      aspectRatio,
      sceneLengthSec,
      fps,
    });

    const finalPrompt = resolved.cropHint ? `${prompt}\n${resolved.cropHint}` : prompt;

    // Optional image-to-video animation when user has a generated scene frame
    const sourceImageDataUrl = typeof body.sourceImageDataUrl === 'string' ? body.sourceImageDataUrl : '';
    let inputPayload:
      | string
      | Array<
          | { type: 'image'; mime_type: string; data: string }
          | { type: 'text'; text: string }
        > = finalPrompt;

    if (sourceImageDataUrl.startsWith('data:image/')) {
      const match = sourceImageDataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (match) {
        inputPayload = [
          { type: 'image', mime_type: match[1], data: match[2] },
          { type: 'text', text: finalPrompt },
        ];
      }
    }

    const { mediaBetaAi } = createClients();

    const interaction = await mediaBetaAi.interactions.create(
      {
        model: resolved.model,
        input: inputPayload,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: resolved.aspectRatio,
          duration: resolved.durationParam,
          resolution: resolved.resolution,
        },
      },
      { timeout: 300_000 }
    );

    const videoPart = interaction.output_video;
    let videoBuffer: Buffer;
    let mimeType = videoPart?.mime_type || 'video/mp4';

    if (videoPart?.data) {
      videoBuffer = Buffer.from(videoPart.data, 'base64');
    } else if (videoPart?.uri) {
      const parsedUri = new URL(videoPart.uri);
      if (
        parsedUri.protocol !== 'https:' ||
        parsedUri.hostname !== 'generativelanguage.googleapis.com'
      ) {
        throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
      }
      const upstream = await fetch(parsedUri, {
        headers: { 'x-goog-api-key': getApiKey() },
      });
      if (!upstream.ok) {
        throw new Error(`Video download failed: HTTP ${upstream.status}`);
      }
      const contentType = upstream.headers.get('content-type');
      if (contentType) mimeType = contentType;
      videoBuffer = Buffer.from(await upstream.arrayBuffer());
    } else {
      res.status(502).json({
        error: `ဗီဒီယို မရရှိပါ (status: ${interaction.status ?? 'unknown'})။`,
      });
      return;
    }

    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-AsmrVip-Model', resolved.model);
    res.setHeader('X-AsmrVip-Resolution', resolved.resolution);
    res.setHeader('X-AsmrVip-Aspect-Ratio', resolved.aspectRatio);
    res.setHeader('X-AsmrVip-Duration', String(resolved.durationSec));
    res.setHeader('X-AsmrVip-FPS', String(resolved.fps));
    res.send(videoBuffer);
  } catch (err) {
    console.error('[POST /api/generate-video] error:', err);
    const info = extractErrorMessage(err);
    res.status(info.status).json({ error: info.messageMy, detail: info.detail });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AsmrVip server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
