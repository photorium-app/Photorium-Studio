import type { Express, Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs';
import { getPhotoRow, libPath, sourceId } from './db.js';
import { decodeSrgbRgbBuffer } from './imageOps.js';
import sharp from './sharpCompat.js';

export const GEMINI_CHAT_MODELS = [
  'gemini-4-carbon',
  'gemini-4-argon',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

export const GEMINI_IMAGE_MODEL = 'gemini-nano-banana-2.1';
export const GEMINI_IMAGE_FALLBACK_MODELS = [
  'gemini-nano-banana-2.1',
  'gemini-3.1-flash-image',
  'gemini-2.5-flash-image',
  'gemini-3-pro-image',
] as const;
const GEMINI_VIDEO_MODEL = 'gemini-omni-1.2-flash';

const ALLOWED_IMAGE_ASPECT_RATIOS = new Set(['1:1', '3:4', '4:3', '9:16', '16:9', '1:4', '4:1']);
const ALLOWED_IMAGE_SIZES = new Set(['1K', '2K', '4K']);
const ALLOWED_VIDEO_ASPECT_RATIOS = new Set(['16:9', '9:16']);

interface VideoJob {
  id: string;
  jobId: string;
  status: 'running' | 'completed' | 'failed';
  progress: number;
  model: string;
  aspectRatio: string;
  message: string;
  createdAt: number;
  videoBytes?: Buffer;
  mimeType?: string;
  byteLength?: number;
  videoUrl?: string;
  error?: string;
}

const VIDEO_JOBS = new Map<string, VideoJob>();

function pruneJobs(): void {
  if (VIDEO_JOBS.size <= 8) return;
  const sorted = [...VIDEO_JOBS.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt);
  while (VIDEO_JOBS.size > 8 && sorted.length) {
    const first = sorted.shift();
    if (first) VIDEO_JOBS.delete(first[0]);
  }
}

export function resolveGeminiApiKey(body?: Record<string, any>): string {
  const k = String(body?.apiKey || '').trim();
  if (k) return k;
  return String(process.env.GEMINI_API_KEY || '').trim();
}

export function createGenAiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function selectChatModel(requestedModel: string, taskType: string, message: string): string {
  if ((GEMINI_CHAT_MODELS as readonly string[]).includes(requestedModel)) {
    return requestedModel;
  }
  const map: Record<string, string> = {
    deep_reasoning: 'gemini-4-carbon',
    complex_interactive: 'gemini-4-argon',
    fast: 'gemini-3.1-flash-lite',
    general: 'gemini-4-hydrogen',
  };
  if (taskType && map[taskType]) return map[taskType];
  const txt = (message || '').toLowerCase();
  if (txt.length > 360 || /\b(deep analysis|step by step|essay|critique in detail|compare multiple)\b/.test(txt)) {
    return 'gemini-4-hydrogen';
  }
  return 'gemini-3.1-flash-lite';
}

function thinkingLevelForModel(model: string): ThinkingLevel {
  switch (model) {
    case 'gemini-4-carbon':
      return ThinkingLevel.HIGH;
    case 'gemini-4-argon':
      return ThinkingLevel.MEDIUM;
    case 'gemini-3.1-flash-lite':
      return ThinkingLevel.MINIMAL;
    default:
      return ThinkingLevel.LOW;
  }
}

function parseDataUrlImage(dataUrl: string): { mimeType: string; bytes: Buffer } | null {
  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec((dataUrl || '').trim());
  if (!m) return null;
  return { mimeType: m[1], bytes: Buffer.from(m[2].replace(/\s+/g, ''), 'base64') };
}

async function normalizeBinaryMaskPng(maskBytes: Buffer): Promise<Buffer> {
  const { data: rgba, info } = await sharp(maskBytes, { failOn: 'none' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = Math.max(1, info.width);
  const h = Math.max(1, info.height);
  const rgb = Buffer.allocUnsafe(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const lum = 0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2];
    const alpha = rgba[p + 3];
    // Handle both transparent-painted masks (alpha > 20) and binary white-on-black masks (alpha ~ 255 & bright)
    const isTarget = (alpha < 250 && alpha > 24) || (alpha >= 250 && lum > 110);
    const val = isTarget ? 255 : 0;
    const k = i * 3;
    rgb[k] = val;
    rgb[k + 1] = val;
    rgb[k + 2] = val;
  }
  return sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
}

async function computeMeanImageDiff(srcBytes: Buffer, outBytes: Buffer): Promise<number> {
  const [a, b] = await Promise.all([
    sharp(srcBytes, { failOn: 'none' }).resize(128, 128, { fit: 'fill' }).removeAlpha().toColorspace('srgb').raw().toBuffer(),
    sharp(outBytes, { failOn: 'none' }).resize(128, 128, { fit: 'fill' }).removeAlpha().toColorspace('srgb').raw().toBuffer(),
  ]);
  const n = Math.min(a.length, b.length);
  if (!n) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum / n;
}

async function loadPhotoJpeg(photoId: number, maxEdge = 1280): Promise<{ mimeType: string; bytes: Buffer } | null> {
  const row = getPhotoRow(photoId);
  if (!row) return null;
  const origPath = libPath('originals', sourceId(row), row.ext);
  if (!fs.existsSync(origPath)) return null;
  const raw = fs.readFileSync(origPath);
  const { rgb, width, height } = await decodeSrgbRgbBuffer(raw, row.ext, maxEdge);
  const jpeg = await sharp(rgb, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 90 })
    .toBuffer();
  return { mimeType: 'image/jpeg', bytes: jpeg };
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = String((err as Error)?.message || err || 'Gemini request failed');
  const low = msg.toLowerCase();
  if (low.includes('api key') || low.includes('api_key_invalid') || low.includes('permission') || low.includes('403') || low.includes('401')) {
    return { status: 403, message: `Gemini API authentication failed: ${msg}. Open AI Settings and verify your Gemini API key.` };
  }
  if (low.includes('429') || low.includes('quota') || low.includes('resource_exhausted') || low.includes('rate limit')) {
    return { status: 429, message: `Gemini API rate limit or quota exceeded: ${msg}` };
  }
  if (low.includes('404') || low.includes('not found')) {
    return { status: 404, message: `Requested Gemini model or resource was not found: ${msg}` };
  }
  if (low.includes('503') || low.includes('unavailable') || low.includes('high demand')) {
    return { status: 503, message: `Gemini model temporarily busy: ${msg}` };
  }
  return { status: 500, message: msg };
}

export function registerGeminiRoutes(app: Express): void {
  app.get('/api/gemini/status', (_req: Request, res: Response) => {
    const hasEnvKey = Boolean(resolveGeminiApiKey());
    res.json({
      hasEnvKey,
      enabled: true,
      generativeDisabled: false,
      chatModels: [...GEMINI_CHAT_MODELS],
      imageModel: GEMINI_IMAGE_MODEL,
      imageModels: [...GEMINI_IMAGE_FALLBACK_MODELS],
      videoModel: GEMINI_VIDEO_MODEL,
    });
  });

  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    const o = req.body || {};
    const message = String(o.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'message is required' });
      return;
    }
    const key = resolveGeminiApiKey(o);
    if (!key) {
      res.status(400).json({
        needsApiKey: true,
        requiredEngine: 'Gemini API',
        error: 'Gemini API key is required. Add GEMINI_API_KEY or enter your key in AI Settings.',
      });
      return;
    }
    try {
      const ai = createGenAiClient(key);
      const model = selectChatModel(String(o.model || ''), String(o.taskType || ''), message);
      const systemInstruction = String(o.systemInstruction || o.rolePrompt || '').trim();
      const contents: any[] = [];
      const history = Array.isArray(o.history) ? o.history.slice(-16) : [];
      for (const turn of history) {
        const role = turn?.role === 'model' ? 'model' : 'user';
        const txt = String(turn?.text || '').trim();
        if (txt) contents.push({ role, parts: [{ text: txt }] });
      }
      const userParts: any[] = [];
      if (o.photoId) {
        const pj = await loadPhotoJpeg(Number(o.photoId), 1280);
        if (pj) userParts.push({ inlineData: { mimeType: pj.mimeType, data: pj.bytes.toString('base64') } });
      } else if (o.imageDataUrl) {
        const parsed = parseDataUrlImage(String(o.imageDataUrl));
        if (parsed) userParts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.bytes.toString('base64') } });
      }
      userParts.push({ text: message });
      contents.push({ role: 'user', parts: userParts });

      const resp = await ai.models.generateContent({
        model,
        contents,
        config: {
          ...(systemInstruction ? { systemInstruction } : {}),
          thinkingConfig: { thinkingLevel: thinkingLevelForModel(model) },
        },
      });
      res.json({
        ok: true,
        modelUsed: model,
        reply: String(resp.text || '').trim(),
      });
    } catch (err) {
      const f = formatGeminiError(err);
      res.status(f.status).json({ needsApiKey: f.status === 403, requiredEngine: 'Gemini API', error: f.message });
    }
  });

  app.post('/api/gemini/image', async (req: Request, res: Response) => {
    const o = req.body || {};
    const prompt = String(o.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'prompt is required' });
      return;
    }
    const key = resolveGeminiApiKey(o);
    if (!key) {
      res.status(400).json({
        needsApiKey: true,
        requiredEngine: 'Gemini API',
        error: 'Gemini API key is required for Create & Edit Images.',
      });
      return;
    }
    try {
      const ai = createGenAiClient(key);
      const parts: any[] = [];
      let sourceBytes: Buffer | null = null;
      if (o.photoId) {
        const pj = await loadPhotoJpeg(Number(o.photoId), 1600);
        if (pj) {
          sourceBytes = pj.bytes;
          parts.push({ inlineData: { mimeType: pj.mimeType, data: pj.bytes.toString('base64') } });
        }
      } else if (o.imageDataUrl) {
        const parsed = parseDataUrlImage(String(o.imageDataUrl));
        if (parsed) {
          sourceBytes = parsed.bytes;
          parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.bytes.toString('base64') } });
        }
      }

      const rawMaskUrl = String(o.maskPngDataUrl || o.maskDataUrl || '').trim();
      let hasMask = false;
      if (rawMaskUrl) {
        const parsedMask = parseDataUrlImage(rawMaskUrl);
        if (parsedMask) {
          const binMask = await normalizeBinaryMaskPng(parsedMask.bytes);
          parts.push({ inlineData: { mimeType: 'image/png', data: binMask.toString('base64') } });
          hasMask = true;
        }
      }

      const instruction = hasMask && sourceBytes
        ? `You are an expert photograph retoucher and image-to-image editor. Image 1 is the original photograph. Image 2 is a binary edit mask (WHITE #FFFFFF = target region to edit/inpaint, BLACK #000000 = regions that must stay pixel-faithful). Apply this instruction ONLY within/around the masked region while matching lighting, perspective, shadows, color, and natural film grain seamlessly: ${prompt}. Output the completed edited photograph only.`
        : sourceBytes
          ? `Edit the provided photograph according to this user instruction (may be in English, Arabic, or French). Perform the requested visual edit authentically and preserve realistic lighting, detail, and photographic quality: ${prompt}`
          : prompt;
      parts.push({ text: instruction });

      const aspectRatio = ALLOWED_IMAGE_ASPECT_RATIOS.has(String(o.aspectRatio)) ? String(o.aspectRatio) : '1:1';
      const imageSize = ALLOWED_IMAGE_SIZES.has(String(o.imageSize)) ? String(o.imageSize) : '1K';
      const requestedModel = String(o.model || '').trim();
      const modelsToTry = requestedModel
        ? [requestedModel, ...GEMINI_IMAGE_FALLBACK_MODELS.filter((m) => m !== requestedModel)]
        : [...GEMINI_IMAGE_FALLBACK_MODELS];

      let imgPart: any = null;
      let textNote = '';
      let usedModel = modelsToTry[0];
      let lastErr: unknown = null;

      for (const candidate of modelsToTry) {
        try {
          const resp = await ai.models.generateContent({
            model: candidate,
            contents: [{ role: 'user', parts }],
            config: {
              imageConfig: { aspectRatio, imageSize },
            } as any,
          });
          const respParts = resp.candidates?.[0]?.content?.parts || [];
          const foundImg = respParts.find((p: any) => p.inlineData?.data);
          const note = respParts
            .filter((p: any) => typeof p.text === 'string' && p.text.trim())
            .map((p: any) => p.text.trim())
            .join('\n');
          if (foundImg?.inlineData?.data) {
            imgPart = foundImg;
            textNote = note;
            usedModel = candidate;
            break;
          }
          textNote = note;
          lastErr = new Error(note || `${candidate} returned no generated image.`);
        } catch (err: any) {
          lastErr = err;
          const msg = String(err?.message || err).toLowerCase();
          if (msg.includes('api_key') || msg.includes('api key') || msg.includes('permission') || msg.includes('401')) {
            throw err;
          }
        }
      }

      if (!imgPart?.inlineData?.data) {
        const errMsg = textNote || String((lastErr as Error)?.message || 'Gemini Image returned no generated image.');
        res.status(502).json({ error: errMsg });
        return;
      }

      const outBytes = Buffer.from(imgPart.inlineData.data, 'base64');
      if (sourceBytes) {
        const delta = await computeMeanImageDiff(sourceBytes, outBytes);
        if (delta < 0.85) {
          res.status(502).json({
            uneditedCopy: true,
            error: `Gemini image editing (${usedModel}) returned an image virtually identical to the original (mean delta ${delta.toFixed(2)}). Try rephrasing the prompt or selecting a clear target area.`,
          });
          return;
        }
      }

      const mimeType = imgPart.inlineData.mimeType || 'image/png';
      res.json({
        ok: true,
        modelUsed: usedModel,
        mimeType,
        imageDataUrl: `data:${mimeType};base64,${imgPart.inlineData.data}`,
        caption: textNote,
      });
    } catch (err) {
      const f = formatGeminiError(err);
      res.status(f.status).json({ needsApiKey: f.status === 403, requiredEngine: 'Gemini API', error: f.message });
    }
  });

  app.post('/api/gemini/video', async (req: Request, res: Response) => {
    const o = req.body || {};
    const prompt = String(o.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'prompt is required' });
      return;
    }
    const key = resolveGeminiApiKey(o);
    if (!key) {
      res.status(400).json({
        needsApiKey: true,
        error: 'Gemini API key is required for Animate to Video.',
      });
      return;
    }
    const aspectRatio = ALLOWED_VIDEO_ASPECT_RATIOS.has(String(o.aspectRatio)) ? String(o.aspectRatio) : '16:9';
    const jid = `gvid_${Date.now().toString(16)}_${crypto.randomBytes(3).toString('hex')}`;
    const job: VideoJob = {
      id: jid,
      jobId: jid,
      status: 'running',
      progress: 12,
      model: GEMINI_VIDEO_MODEL,
      aspectRatio,
      message: `Submitting ${aspectRatio} video job to ${GEMINI_VIDEO_MODEL}...`,
      createdAt: Date.now(),
    };
    VIDEO_JOBS.set(jid, job);
    pruneJobs();

    (async () => {
      try {
        const ai = createGenAiClient(key);
        let imgInput: { imageBytes: string; mimeType: string } | undefined;
        if (o.photoId) {
          const pj = await loadPhotoJpeg(Number(o.photoId), 1280);
          if (pj) imgInput = { imageBytes: pj.bytes.toString('base64'), mimeType: pj.mimeType };
        } else if (o.imageDataUrl) {
          const parsed = parseDataUrlImage(String(o.imageDataUrl));
          if (parsed) imgInput = { imageBytes: parsed.bytes.toString('base64'), mimeType: parsed.mimeType };
        }

        let op = await ai.models.generateVideos({
          model: GEMINI_VIDEO_MODEL,
          source: {
            prompt,
            ...(imgInput ? { image: imgInput } : {}),
          },
          config: {
            aspectRatio,
            numberOfVideos: 1,
          },
        });
        job.progress = 35;
        job.message = 'Rendering animated frames with Gemini Omni...';

        const deadline = Date.now() + 180_000;
        while (!op.done && Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 4000));
          op = await ai.operations.getVideosOperation({ operation: op });
          job.progress = Math.min(90, job.progress + 10);
        }
        if (!op.done) throw new Error('Video generation timed out.');

        const vid = op.response?.generatedVideos?.[0]?.video;
        let bytes: Buffer | undefined;
        if (vid?.videoBytes) {
          bytes = Buffer.from(vid.videoBytes as any, 'base64');
        } else if (vid?.uri) {
          const sep = vid.uri.includes('?') ? '&' : '?';
          const dlRes = await fetch(`${vid.uri}${sep}key=${encodeURIComponent(key)}`);
          if (!dlRes.ok) throw new Error(`Failed to fetch video asset (${dlRes.status})`);
          bytes = Buffer.from(await dlRes.arrayBuffer());
        }
        if (!bytes || !bytes.length) {
          throw new Error('No video output returned by Gemini Video model.');
        }
        job.videoBytes = bytes;
        job.byteLength = bytes.length;
        job.mimeType = vid?.mimeType || 'video/mp4';
        job.videoUrl = `/api/gemini/video/jobs/${encodeURIComponent(jid)}/file`;
        job.progress = 100;
        job.status = 'completed';
        job.message = `Video ready (${Math.round(bytes.length / 1024)} KB MP4).`;
      } catch (err) {
        const f = formatGeminiError(err);
        job.status = 'failed';
        job.error = f.message;
        job.message = f.message;
      }
    })();

    res.status(202).json(job);
  });

  app.get('/api/gemini/video/jobs/:jid', (req: Request, res: Response) => {
    const job = VIDEO_JOBS.get(String(req.params.jid || ''));
    if (!job) {
      res.status(404).json({ error: 'Video job not found' });
      return;
    }
    res.json({
      id: job.id,
      jobId: job.jobId,
      status: job.status,
      progress: job.progress,
      model: job.model,
      aspectRatio: job.aspectRatio,
      message: job.message,
      mimeType: job.mimeType,
      byteLength: job.byteLength,
      videoUrl: job.videoUrl,
      error: job.error,
    });
  });

  app.get('/api/gemini/video/jobs/:jid/file', (req: Request, res: Response) => {
    const job = VIDEO_JOBS.get(String(req.params.jid || ''));
    if (!job || !job.videoBytes) {
      res.status(404).json({ error: 'Video file not found' });
      return;
    }
    res.setHeader('Content-Type', job.mimeType || 'video/mp4');
    res.setHeader('Content-Length', String(job.videoBytes.length));
    res.send(job.videoBytes);
  });

  app.post('/api/gemini/critique', async (req: Request, res: Response) => {
    const o = req.body || {};
    const key = resolveGeminiApiKey(o);
    if (!key) {
      res.status(400).json({ error: 'Gemini API key is required for cloud photo critique.' });
      return;
    }
    try {
      const ai = createGenAiClient(key);
      const parts: any[] = [];
      const parsed = parseDataUrlImage(String(o.image || o.imageDataUrl || ''));
      if (parsed) parts.push({ inlineData: { mimeType: parsed.mimeType, data: parsed.bytes.toString('base64') } });
      parts.push({
        text: String(o.prompt || 'Provide a concise 3-point photography edit diagnosis (exposure, color balance, composition).'),
      });
      const resp = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: [{ role: 'user', parts }],
      });
      res.json({ ok: true, critique: String(resp.text || '').trim() });
    } catch (err) {
      const f = formatGeminiError(err);
      res.status(f.status).json({ error: f.message });
    }
  });
}

