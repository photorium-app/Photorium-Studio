import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import os from 'os';
import path from 'path';
import sharp from './sharpCompat.js';
import { ThinkingLevel, Type } from '@google/genai';
import { MODELS_DIR, db, getPhotoRow, libPath, resolveOriginalPath, sourceId } from './db.js';
import { addPhotoToLibrary, buildSkyOrSubjectMask, computeFocusScore, decodeSrgbRgbBuffer } from './imageOps.js';
import { createGenAiClient, GEMINI_IMAGE_FALLBACK_MODELS, resolveGeminiApiKey } from './gemini.js';

const MAX_OPS = 6;
const LIM: Record<string, [number, number]> = {
  exposure: [-3, 3],
  contrast: [-100, 100],
  highlights: [-100, 100],
  shadows: [-100, 100],
  whites: [-100, 100],
  blacks: [-100, 100],
  temp: [-100, 100],
  tint: [-100, 100],
  vibrance: [-100, 100],
  saturation: [-100, 100],
  texture: [-100, 100],
  clarity: [-100, 100],
  dehaze: [-100, 100],
  sharpness: [0, 100],
  denoise: [0, 100],
  vignette: [-100, 100],
};

function resolveOpenAiApiKey(body?: Record<string, any>): string {
  const k = String(body?.apiKey || '').trim();
  if (k) return k;
  return String(process.env.OPENAI_API_KEY || '').trim();
}

function validateLocalLlmEndpoint(rawUrl: string): { ok: boolean; url?: string; error?: string } {
  const s = String(rawUrl || '').trim();
  if (!s) return { ok: false, error: 'A valid local OpenAI-compatible endpoint URL (e.g. http://127.0.0.1:11434/v1/chat/completions) is required.' };
  let parsed: URL;
  try {
    parsed = new URL(s);
  } catch {
    return { ok: false, error: 'Invalid endpoint URL format.' };
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { ok: false, error: 'Only http:// and https:// endpoints are supported.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Credentials inside endpoint URLs are not permitted.' };
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === '169.254.169.254' ||
    host.startsWith('169.254.') ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host.endsWith('.internal')
  ) {
    return { ok: false, error: 'Cloud metadata and internal infrastructure endpoints are blocked.' };
  }
  const isLoopback = host === '127.0.0.1' || host === 'localhost' || host === '::1';
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_LAN_LLM !== 'true' && !isLoopback) {
    return { ok: false, error: 'In production mode, local model endpoints are restricted to localhost unless ALLOW_LAN_LLM=true.' };
  }
  return { ok: true, url: parsed.toString() };
}

const GEN_ACTIONS = new Set(['remove_object', 'replace_background', 'change_sky', 'relight', 'extend_canvas']);
const BLEND_MODES = new Set(['normal', 'softlight', 'multiply', 'screen']);

function cl(v: any, lo: number, hi: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, n));
}

function clampAdj(a: any): Record<string, number> {
  if (!a || typeof a !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(a)) {
    if (k in LIM && typeof v === 'number') {
      out[k] = Math.round(cl(v, LIM[k][0], LIM[k][1]) * 1000) / 1000;
    }
  }
  return out;
}

export function validateToolCalls(raw: any): { ok: any[]; bad: any[] } {
  const ok: any[] = [];
  const bad: any[] = [];
  if (!Array.isArray(raw)) {
    return { ok: [], bad: [{ name: 'unknown', reason: 'Tool calls must be an array' }] };
  }
  for (const c of raw) {
    const name = String(c?.name || '');
    const a = c?.args && typeof c.args === 'object' ? c.args : {};
    if (ok.length >= MAX_OPS) {
      bad.push({ name: name || 'unknown', reason: `Exceeded max operations per reply (${MAX_OPS})` });
      continue;
    }
    if (name === 'set_sliders') {
      const src = a.values && typeof a.values === 'object' ? a.values : a;
      const vals: Record<string, number> = {};
      for (const [k, v] of Object.entries(src)) {
        if (k in LIM && typeof v === 'number') {
          vals[k] = Math.round(cl(v, LIM[k][0], LIM[k][1]) * 1000) / 1000;
        }
      }
      if (Object.keys(vals).length) {
        ok.push({ name, args: { mode: a.mode === 'delta' ? 'delta' : 'absolute', values: vals } });
      } else {
        bad.push({ name, reason: 'No valid numeric slider values provided' });
      }
    } else if (name === 'add_layer') {
      ok.push({
        name,
        args: {
          name: String(a.name || 'AI Adjustment Layer').slice(0, 60),
          opacity: cl(a.opacity ?? 1, 0, 1),
          blendMode: BLEND_MODES.has(a.blendMode) ? a.blendMode : 'normal',
          adjustments: clampAdj(a.adjustments),
          maskId: a.maskId ? String(a.maskId) : null,
        },
      });
    } else if (name === 'set_layer_mask') {
      if (a.layerId || a.maskId) {
        ok.push({ name, args: { layerId: String(a.layerId || ''), maskId: String(a.maskId || '') } });
      } else {
        bad.push({ name, reason: 'layerId or maskId required' });
      }
    } else if (name === 'add_local_mask') {
      const kind = a.kind === 'subject' || a.kind === 'sky' ? a.kind : 'brush';
      let bounds = null;
      if (a.bounds && typeof a.bounds === 'object') {
        bounds = {
          x: cl(a.bounds.x ?? 0.2, 0, 0.95),
          y: cl(a.bounds.y ?? 0.15, 0, 0.95),
          w: cl(a.bounds.w ?? 0.6, 0.05, 1),
          h: cl(a.bounds.h ?? 0.6, 0.05, 1),
        };
      } else if (kind === 'sky') {
        bounds = { x: 0, y: 0, w: 1, h: 0.42 };
      } else if (kind === 'subject') {
        bounds = { x: 0.25, y: 0.14, w: 0.5, h: 0.65 };
      }
      ok.push({
        name,
        args: {
          kind,
          name: String(a.name || `${kind[0].toUpperCase()}${kind.slice(1)} Mask`).slice(0, 50),
          feather: cl(a.feather ?? 0.35, 0, 1),
          density: cl(a.density ?? 1, 0, 1),
          invert: Boolean(a.invert),
          bounds,
          adjustments: clampAdj(a.adjustments),
        },
      });
    } else if (name === 'match_reference') {
      ok.push({
        name,
        args: {
          referencePhotoId: a.referencePhotoId ? String(a.referencePhotoId) : null,
          strength: cl(a.strength ?? 0.85, 0.1, 1),
        },
      });
    } else if (name === 'heal') {
      const x = cl(a.x ?? 0.5, 0, 1);
      const y = cl(a.y ?? 0.5, 0, 1);
      ok.push({
        name,
        args: {
          x,
          y,
          sx: cl(a.sx ?? Math.max(0.05, x - 0.12), 0, 1),
          sy: cl(a.sy ?? y, 0, 1),
          radius: cl(a.radius ?? 0.035, 0.005, 0.15),
          feather: 0.5,
          opacity: 1,
        },
      });
    } else if (name === 'crop') {
      const w = cl(a.w ?? 1, 0.1, 1);
      const h = cl(a.h ?? 1, 0.1, 1);
      ok.push({
        name,
        args: {
          x: cl(a.x ?? (1 - w) / 2, 0, 1 - w),
          y: cl(a.y ?? (1 - h) / 2, 0, 1 - h),
          w,
          h,
          angle: cl(a.angle ?? 0, -45, 45),
        },
      });
    } else if (name === 'generative_edit') {
      const prompt = String(a.prompt || '').trim().slice(0, 300);
      if (!prompt) bad.push({ name, reason: 'generative_edit requires a prompt' });
      else {
        ok.push({
          name,
          args: {
            prompt,
            action: GEN_ACTIONS.has(a.action) ? a.action : 'remove_object',
            seed: typeof a.seed === 'number' ? Math.floor(Math.abs(a.seed)) : null,
          },
        });
      }
    } else if (name === 'create_collection') {
      const cname = String(a.name || '').trim().slice(0, 60);
      const pids = (Array.isArray(a.photoIds) ? a.photoIds : []).map(Number).filter(Number.isInteger).slice(0, 500);
      if (!cname) bad.push({ name, reason: 'Collection name is required' });
      else ok.push({ name, args: { name: cname, photoIds: pids } });
    } else if (name === 'add_keywords') {
      const pids = (Array.isArray(a.photoIds) ? a.photoIds : []).map(Number).filter(Number.isInteger).slice(0, 500);
      const kws = (Array.isArray(a.keywords) ? a.keywords : []).map((x: any) => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 10);
      if (!pids.length || !kws.length) bad.push({ name, reason: 'photoIds and keywords are required' });
      else ok.push({ name, args: { photoIds: pids, keywords: kws } });
    } else if (name === 'flag_photos') {
      const pids = (Array.isArray(a.photoIds) ? a.photoIds : []).map(Number).filter(Number.isInteger).slice(0, 500);
      const flag = a.flag === 'picked' || a.flag === 'rejected' || a.flag === 'none' ? a.flag : 'none';
      const args: any = { photoIds: pids, flag };
      if (typeof a.rating === 'number') args.rating = Math.round(cl(a.rating, 0, 5));
      if (!pids.length) bad.push({ name, reason: 'photoIds required' });
      else ok.push({ name, args });
    } else if (name === 'filter_library') {
      const flag = a.flag === 'picked' || a.flag === 'rejected' || a.flag === 'none' ? a.flag : '';
      ok.push({
        name,
        args: {
          query: String(a.query || '').slice(0, 80),
          flag,
          minRating: Math.round(cl(a.minRating ?? 0, 0, 5)),
          sort: String(a.sort || 'id').slice(0, 20),
          badge: String(a.badge || '').slice(0, 20),
        },
      });
    } else {
      bad.push({ name: name || 'unknown', reason: `Unknown operation "${name}" rejected` });
    }
  }
  return { ok, bad };
}

function keywordEngine(msg: string, ctx: any): { intent: string; calls: any[]; reply: string } {
  const rawMsg = String(msg || '').trim();
  const q = rawMsg.toLowerCase();
  const last = Array.isArray(ctx?.lastToolCalls) ? ctx.lastToolCalls : [];
  if (/\bundo\b|تراجع|الغاء|annuler/.test(q) || q === 'revert that') {
    return { intent: 'undo', calls: [], reply: 'Undid the last change.' };
  }
  if (/^\s*(reset(\s+all)?(\s+(edits|sliders|adjustments))?|start\s+over|clear\s+(all\s+)?edits|إعادة\s*ضبط|مسح\s*التعديلات|réinitialiser)\s*[.!]*$/.test(q)) {
    return { intent: 'reset', calls: [], reply: 'Reset all adjustments to the original image.' };
  }
  if (/^(hi|hello|hey|help|what can you do|how does this work|مرحبا|أهلا|سلام|مساعدة|bonjour|salut|aide)[!?\s؟]*$/.test(q)) {
    return {
      intent: 'answer',
      calls: [],
      reply:
        ctx?.loaded === false
          ? 'Open any photo and describe what you want in natural language (English, Arabic, or French) — e.g. "warm sunshine", "remove the person", "make it moody", or "cinematic sunset".'
          : 'Describe any look, local fix, or edit naturally (e.g. "add warm sunshine", "remove the distraction", "brighten the face", "أضف دفئاً سينمائياً", or "coucher de soleil chaleureux").',
    };
  }
  if (/(how many|count|total).*(photo|image|library)|what.*in my library|كم\s*(عدد)?\s*(الصور|المكتبة)|combien\s+de\s+photos/.test(q)) {
    const photos = Array.isArray(ctx?.libraryPhotos) ? ctx.libraryPhotos : [];
    const total = Number(ctx?.library?.total ?? photos.length ?? 0);
    const picked = photos.filter((p: any) => p.flag === 'picked').length;
    const rejected = photos.filter((p: any) => p.flag === 'rejected').length;
    return {
      intent: 'answer',
      calls: [],
      reply: `You have ${total} photo(s) in your library${photos.length ? ` (${picked} picked, ${rejected} rejected)` : ''}.`,
    };
  }
  if (/(same|apply).*(other|selected|rest|all)|نفس\s*التعديل|appliquer\s+aux\s+autres/.test(q)) {
    return { intent: 'repeat_last', calls: last, reply: 'Applying the same edits to the selected photos.' };
  }
  if (/(a bit less|less|dial back|tone down|softer|subtle|أخف|قلل|moins\s+fort|plus\s+doux)/.test(q) && last.length) {
    const sc: any[] = [];
    for (const c of last) {
      if (c.name === 'set_sliders') {
        const vals: Record<string, number> = {};
        for (const [k, v] of Object.entries(c.args?.values || {})) {
          vals[k] = Math.round(-0.45 * Number(v) * 100) / 100;
        }
        sc.push({ name: 'set_sliders', args: { mode: 'delta', values: vals } });
      } else if (c.name === 'add_local_mask') {
        const adjs: Record<string, number> = {};
        for (const [k, v] of Object.entries(c.args?.adjustments || {})) {
          adjs[k] = Math.round(0.55 * Number(v) * 100) / 100;
        }
        sc.push({ name: 'add_local_mask', args: { ...c.args, adjustments: adjs } });
      }
    }
    if (sc.length) {
      return { intent: 'tools', calls: validateToolCalls(sc).ok, reply: 'Dialed back the previous adjustment by ~45%.' };
    }
  }
  if (
    /(remove|erase|delete|clean up|clean out|get rid of)\s+(the|this|that|an|a|all)?\s*\w+/.test(q) ||
    /(replace|change|swap|put|add\s+(a|an|some)\s+(car|tree|person|object|cloud|clouds|moon|stars|rainbow|snow|rain|birds|flowers|glasses|hat))\b/.test(q) ||
    /(replace|change)\s+(the\s+)?(background|sky|clothes|outfit|shirt|jacket)/.test(q) ||
    /(extend|outpaint|expand)\s+(the\s+)?canvas/.test(q) ||
    /\brelight\b/.test(q) ||
    /احذف|امسح|إزالة|تغيير\s*(الخلفية|السماء|الملابس)|توسيع\s*الإطار/.test(q) ||
    /(supprimer|effacer|enlever)\s+|changer\s+(le\s+ciel|l['’]arrière-plan|les\s+vêtements)/.test(q)
  ) {
    const action = /background|خلفية|arrière-plan/.test(q)
      ? 'replace_background'
      : /sky|سماء|ciel/.test(q) && /replace|change|تغيير|changer/.test(q)
      ? 'change_sky'
      : /\brelight\b|إعادة\s*إضاءة|rééclairer/.test(q)
      ? 'relight'
      : /extend|outpaint|expand|توسيع|étendre/.test(q)
      ? 'extend_canvas'
      : 'remove_object';
    return {
      intent: 'tools',
      calls: validateToolCalls([{ name: 'generative_edit', args: { prompt: rawMsg, action } }]).ok,
      reply: `Prepared pixel-editing request (${action.replace('_', ' ')}): "${rawMsg.slice(0, 80)}".`,
    };
  }

  const d: Record<string, number> = {};
  const add = (k: string, v: number) => {
    d[k] = (d[k] || 0) + v;
  };
  if (/\bteal\b.*\borange\b|\bblockbuster\b|\bcinematic\b|\bmovie\b|\bfilm look\b|سينمائي|cinématique/.test(q)) {
    add('temp', 12);
    add('contrast', 22);
    add('highlights', -18);
    add('shadows', -8);
    add('vibrance', 18);
    add('clarity', 10);
  }
  if (/\bfilm\s*noir\b|\bhigh\s*contrast\s*(bw|b&w|black)\b|\bsilver\s*gelatin\b/.test(q)) {
    add('saturation', -100);
    add('contrast', 40);
    add('blacks', -22);
    add('clarity', 26);
    add('vignette', -25);
  } else if (/\bb&w\b|\bblack and white\b|\bmonochrome\b|أبيض\s*و\s*أسود|أحادي|noir\s*et\s*blanc/.test(q) && ctx?.mode !== 'lib') {
    add('saturation', -100);
    add('contrast', 18);
  }
  if (/\bgolden\s*hour\b|\bsunset\b|\bsunshine\b|\bsunlight\b|\bsunlit\b|شمس|غروب|ذهبي|coucher\s*de\s*soleil|soleil/.test(q)) {
    add('temp', 26);
    add('tint', 6);
    add('exposure', 0.18);
    add('highlights', -14);
    add('shadows', 18);
    add('vibrance', 22);
  }
  if (/\bairy\b|\bpastel\b|\bwedding\b|\bsoft\s*glow\b|ناعم|هادئ|pastel|doux/.test(q)) {
    add('exposure', 0.25);
    add('shadows', 34);
    add('highlights', -22);
    add('contrast', -12);
    add('vibrance', 14);
  }
  if (/\bmatte\b|\bfaded\b|\bvintage\b|\bretro\b|\bfilm\b|كلاسيك|فينتاج|rétro/.test(q) && !/\bfilm\s*noir\b|\bfilm\s*look\b/.test(q)) {
    add('blacks', 22);
    add('contrast', -10);
    add('vibrance', -8);
  }
  if (/\bstudio\s*portrait\b|\bflatter.*skin\b|\bskin\s*safe\b|بورتريه|بشرة/.test(q)) {
    add('contrast', -6);
    add('shadows', 22);
    add('temp', 6);
    add('clarity', -8);
    add('denoise', 22);
    add('vibrance', 12);
  }
  if (/\barchitecture\b|\bhdr\b|\bdramatic\s*detail\b|تفاصيل|معماري/.test(q)) {
    add('clarity', 32);
    add('highlights', -28);
    add('shadows', 32);
    add('contrast', 16);
  }
  if (/\bwarm(er|th)?\b|\bgolden\b|\bsun\b|دافئ|دفء|chaud|chaleureux/.test(q) && !/golden\s*hour/.test(q)) add('temp', 18);
  if (/\bcool(er)?\b|\bbluer\b|\bcold\b|\bwinter\b|بارد|أزرق|froid|bleuté/.test(q)) add('temp', -18);
  if (/\bmood(y|ier)\b|\bdramatic\b|درامي|غامض|dramatique/.test(q)) {
    add('contrast', 16);
    add('shadows', -18);
    add('vignette', -24);
    add('vibrance', -10);
  }
  if (/\bbright(er|en)?\b|\blighter\b|\bluminous\b|ساطع|إضاءة|أفتح|سماء\s*مضيئة|lumineux|éclaircir/.test(q) && !/face|subject|person|skin|sky/.test(q)) add('exposure', 0.42);
  if (/\bdark(er|en)?\b|\bnight\b|\bdim\b|أغمق|مظلم|ليل|sombre|assombrir/.test(q) && !/sky|background/.test(q)) add('exposure', -0.4);
  if (/\bcontrast\b|\bpunch(y|ier)?\b|\bdeep(er)?\b|\bpop\b|تباين|contraste/.test(q)) {
    add('contrast', 18);
    add('clarity', 12);
  }
  if (/\bvibrant\b|\bvivid\b|\bcolorful\b|\bpop\b|ألوان\s*حية|زاهي|éclatant|vif/.test(q)) add('vibrance', 22);
  if (/\bmuted\b|\bdesaturat|باهت|désaturé/.test(q)) add('saturation', -22);
  if (/\bsharp(er|en)?\b|\bcrisp\b|\bclarity\b|حدة|واضح|net|piqué/.test(q)) add('sharpness', 25);
  if (/\bdehaze\b|\bhaze\b|\bfoggy\b|\bmist\b|ضباب|إزالة\s*الضباب|brume/.test(q)) {
    add('dehaze', 28);
    add('contrast', 12);
    add('clarity', 14);
  }
  if (/\btexture\b|\bdetail\b|ملمس/.test(q)) add('texture', 22);
  if (/\bdenoise\b|\bclean\b|\bsmooth\s*(noise|skin)?\b|\bgrain\b|\bhigh\s*iso\b|ضوضاء|تنعيم|تحبيب|bruit|grain/.test(q)) add('denoise', 34);

  let calls: any[] = Object.keys(d).length ? [{ name: 'set_sliders', args: { mode: 'delta', values: d } }] : [];
  if (/teal\s+and\s+orange|blockbuster/.test(q)) {
    calls.push({
      name: 'add_layer',
      args: {
        name: 'Teal & Orange Split Grade',
        opacity: 0.45,
        blendMode: 'softlight',
        adjustments: { temp: -12, highlights: 8, vibrance: 10 },
      },
    });
  }
  if (/(brighten|lift|lighten|warm|pop|fix).*(face|subject|her|him|portrait|person|الوجه|الشخص|visage|sujet)/.test(q)) {
    calls.push({
      name: 'add_local_mask',
      args: {
        kind: 'subject',
        name: 'Subject Face Light',
        feather: 0.45,
        density: 1,
        adjustments: { exposure: 0.45, shadows: 22, contrast: 6 },
      },
    });
  }
  if (/(darken|moody|deepen|dramatic|rich|blue).*(sky|السماء|ciel)/.test(q)) {
    calls.push({
      name: 'add_local_mask',
      args: {
        kind: 'sky',
        name: 'Sky Burn',
        feather: 0.5,
        density: 1,
        adjustments: { exposure: -0.55, highlights: -35, contrast: 14 },
      },
    });
  } else if (/(brighten|lift).*(sky|السماء|ciel)/.test(q)) {
    calls.push({
      name: 'add_local_mask',
      args: { kind: 'sky', name: 'Sky Lift', feather: 0.5, density: 1, adjustments: { exposure: 0.4 } },
    });
  }
  if (/\bcrop\b|قص|recadrer/.test(q)) {
    calls.push({ name: 'crop', args: { x: 0.08, y: 0.08, w: 0.84, h: 0.84, angle: 0 } });
  }

  if (
    /\b(collection|sort|find|show|filter|blur|blurry|duplicate|sunset|warm|portrait|black and white|b&w|best \d+|rejects?)\b/.test(q) &&
    Array.isArray(ctx?.libraryPhotos) &&
    (ctx?.mode === 'lib' || !ctx?.loaded)
  ) {
    const photos: any[] = ctx.libraryPhotos.slice(0, 500);
    calls = [];
    if (q.includes('sunset') || q.includes('warm')) {
      let hits = photos
        .filter(
          (p) =>
            String(p.keywords || '').toLowerCase().includes('warm') ||
            String(p.filename || '').toLowerCase().includes('sunset') ||
            (p.dominant_colors || []).some((c: string) => c.toLowerCase().startsWith('#f') || c.toLowerCase().startsWith('#e'))
        )
        .map((p) => Number(p.id));
      if (!hits.length) hits = photos.filter((p) => !p.is_bw).slice(0, 20).map((p) => Number(p.id));
      calls.push({
        name: 'create_collection',
        args: { name: q.includes('sunset') ? 'Warm Sunsets' : 'Warm Selection', photoIds: hits.slice(0, 200) },
      });
    } else if (q.includes('blur') || q.includes('reject')) {
      const hits = photos.filter((p) => p.soft || p.flag === 'rejected').map((p) => Number(p.id));
      if (hits.length) calls.push({ name: 'flag_photos', args: { photoIds: hits, flag: 'rejected' } });
      calls.push({ name: 'filter_library', args: { badge: 'blur', sort: 'sharp' } });
    } else if (q.includes('duplicate')) {
      const hits = photos.filter((p) => p.dup_group && !p.is_dup_best).map((p) => Number(p.id));
      if (hits.length) calls.push({ name: 'flag_photos', args: { photoIds: hits, flag: 'rejected' } });
      calls.push({ name: 'filter_library', args: { badge: 'dup' } });
    } else if (q.includes('portrait')) {
      const m = /best\s+(\d+)/.exec(q);
      const lim = m ? Number(m[1]) : 20;
      const scored = photos
        .filter(
          (p) =>
            (p.faces_count || 0) > 0 ||
            String(p.filename || '').toLowerCase().includes('portrait') ||
            String(p.keywords || '').toLowerCase().includes('portrait')
        )
        .sort((a, b) => (b.sharp || 0) - (a.sharp || 0));
      const hits = scored.slice(0, lim).map((p) => Number(p.id));
      if (hits.length) {
        calls.push({ name: 'create_collection', args: { name: `Best ${lim} Portraits`, photoIds: hits } });
      } else {
        return {
          intent: 'clarify',
          calls: [],
          reply:
            'No portrait face detections or portrait tags found yet; select photos manually or add a portrait keyword.',
        };
      }
    } else if (q.includes('black and white') || q.includes('b&w') || q.includes('monochrome')) {
      const hits = photos.filter((p) => p.is_bw).map((p) => Number(p.id));
      if (hits.length) calls.push({ name: 'create_collection', args: { name: 'Black & White', photoIds: hits } });
      calls.push({ name: 'filter_library', args: { badge: 'bw' } });
    }
    if (calls.length) {
      return {
        intent: 'sort_preview',
        calls: validateToolCalls(calls).ok,
        reply: 'Prepared non-destructive library sort preview (click Apply to write changes).',
      };
    }
  }

  // Natural-language resilient fallback: never reject normal sentences when a photo is loaded
  if (!calls.length && ctx?.loaded) {
    const looksLikeQuestion = /[؟?]$/.test(rawMsg) || /^(why|how|what|when|which|is|can|comment|pourquoi|لماذا|كيف|ما)\b/i.test(q);
    if (looksLikeQuestion) {
      return {
        intent: 'answer',
        calls: [],
        reply: 'For open-ended visual critique or custom pixel synthesis, switch AI Backend to Gemini API or ChatGPT/OpenAI in AI Settings. You can also ask for tone, lighting, masks, object removal, or library sorting anytime.',
      };
    }
    return {
      intent: 'tools',
      calls: validateToolCalls([
        {
          name: 'set_sliders',
          args: {
            mode: 'delta',
            values: { contrast: 12, shadows: 14, highlights: -14, vibrance: 14, clarity: 10 },
          },
        },
      ]).ok,
      reply: `Applied balanced editorial polish for "${rawMsg.slice(0, 60)}" (offline rule mode — connect Gemini API, ChatGPT/OpenAI, or Local AI in Settings for bespoke generative pixel edits).`,
    };
  }

  if (!calls.length) {
    return {
      intent: 'answer',
      calls: [],
      reply:
        'Open a photo or connect Gemini API / ChatGPT / Local AI in Settings to apply custom natural-language edits in English, Arabic, or French.',
    };
  }
  return {
    intent: 'tools',
    calls: validateToolCalls(calls).ok,
    reply: 'Applied non-destructive adjustments using the Built-in rule engine.',
  };
}

const SYSTEM_PROMPT =
  'You are a master photo colorist, retoucher, photo organizer, and natural-language editing assistant inside Photorium. ' +
  'Understand instructions fluently in ANY language (including English, Arabic, and French). ' +
  'When the user requests lighting, color, mood, atmosphere, lens/film style, or localized subject/sky adjustments, call set_sliders, add_local_mask, add_layer, crop, or heal. Slider keys: ' +
  Object.keys(LIM).join(', ') +
  '. When the user asks to remove, erase, add, replace, restyle, or transform physical elements/objects/sky/background in the image (e.g. "remove the person", "add sunglasses", "replace sky with sunset"), call generative_edit with a clear English description of the exact edit. ' +
  'When the user asks to filter, sort, flag, tag, or group Library photos into collections, use create_collection, add_keywords, flag_photos, or filter_library with photo IDs from the context. ' +
  'When asking a question or greeting, answer concisely in the user’s language.';

function geminiToolDeclarations() {
  const numProps = Object.fromEntries(Object.keys(LIM).map((k) => [k, { type: Type.NUMBER }]));
  return [
    {
      name: 'set_sliders',
      description: 'Change global sliders on the active photo',
      parameters: {
        type: Type.OBJECT,
        properties: {
          mode: { type: Type.STRING, enum: ['delta', 'absolute'] },
          values: { type: Type.OBJECT, properties: numProps },
        },
        required: ['values'],
      },
    },
    {
      name: 'add_local_mask',
      description: 'Add a subject/sky/brush local mask with adjustments',
      parameters: {
        type: Type.OBJECT,
        properties: {
          kind: { type: Type.STRING, enum: ['subject', 'sky', 'brush'] },
          name: { type: Type.STRING },
          feather: { type: Type.NUMBER },
          density: { type: Type.NUMBER },
          invert: { type: Type.BOOLEAN },
          adjustments: { type: Type.OBJECT, properties: numProps },
        },
        required: ['kind', 'adjustments'],
      },
    },
    {
      name: 'add_layer',
      description: 'Add an adjustment layer',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          opacity: { type: Type.NUMBER },
          blendMode: { type: Type.STRING, enum: [...BLEND_MODES] },
          adjustments: { type: Type.OBJECT, properties: numProps },
        },
      },
    },
    {
      name: 'crop',
      description: 'Crop (fractions 0-1) and straighten',
      parameters: {
        type: Type.OBJECT,
        properties: {
          x: { type: Type.NUMBER },
          y: { type: Type.NUMBER },
          w: { type: Type.NUMBER },
          h: { type: Type.NUMBER },
          angle: { type: Type.NUMBER },
        },
      },
    },
    {
      name: 'heal',
      description: 'Heal a spot (fractions 0-1)',
      parameters: {
        type: Type.OBJECT,
        properties: {
          x: { type: Type.NUMBER },
          y: { type: Type.NUMBER },
          sx: { type: Type.NUMBER },
          sy: { type: Type.NUMBER },
          radius: { type: Type.NUMBER },
        },
        required: ['x', 'y'],
      },
    },
    {
      name: 'match_reference',
      description: 'Match tone/colour to the reference photo',
      parameters: {
        type: Type.OBJECT,
        properties: { strength: { type: Type.NUMBER } },
      },
    },
    {
      name: 'generative_edit',
      description: 'Pixel-synthesis edit: remove object, replace background/sky, relight, extend canvas',
      parameters: {
        type: Type.OBJECT,
        properties: {
          prompt: { type: Type.STRING },
          action: { type: Type.STRING, enum: [...GEN_ACTIONS] },
        },
        required: ['prompt'],
      },
    },
    {
      name: 'filter_library',
      description: 'Filter or sort photos visible in the Library grid',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: { type: Type.STRING },
          flag: { type: Type.STRING, enum: ['all', 'picked', 'rejected', 'none'] },
          minRating: { type: Type.NUMBER },
          sort: { type: Type.STRING },
          badge: { type: Type.STRING },
        },
      },
    },
    {
      name: 'create_collection',
      description: 'Create a collection containing selected library photo IDs',
      parameters: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          photoIds: { type: Type.ARRAY, items: { type: Type.NUMBER } },
        },
        required: ['name'],
      },
    },
    {
      name: 'flag_photos',
      description: 'Set flag or rating on library photo IDs',
      parameters: {
        type: Type.OBJECT,
        properties: {
          photoIds: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          flag: { type: Type.STRING, enum: ['picked', 'rejected', 'none'] },
          rating: { type: Type.NUMBER },
        },
        required: ['photoIds', 'flag'],
      },
    },
    {
      name: 'add_keywords',
      description: 'Add keyword tags to library photo IDs',
      parameters: {
        type: Type.OBJECT,
        properties: {
          photoIds: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['photoIds', 'keywords'],
      },
    },
  ];
}

function openAiToolDeclarations() {
  const numProps = Object.fromEntries(Object.keys(LIM).map((k) => [k, { type: 'number' }]));
  return [
    {
      type: 'function',
      function: {
        name: 'set_sliders',
        description: 'Change global sliders on the active photo',
        parameters: {
          type: 'object',
          properties: {
            mode: { type: 'string', enum: ['delta', 'absolute'] },
            values: { type: 'object', properties: numProps },
          },
          required: ['values'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'add_local_mask',
        description: 'Add a subject/sky/brush local mask with adjustments',
        parameters: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['subject', 'sky', 'brush'] },
            name: { type: 'string' },
            feather: { type: 'number' },
            density: { type: 'number' },
            invert: { type: 'boolean' },
            adjustments: { type: 'object', properties: numProps },
          },
          required: ['kind', 'adjustments'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'add_layer',
        description: 'Add an adjustment layer',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            opacity: { type: 'number' },
            blendMode: { type: 'string', enum: [...BLEND_MODES] },
            adjustments: { type: 'object', properties: numProps },
          },
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'crop',
        description: 'Crop (fractions 0-1) and straighten',
        parameters: {
          type: 'object',
          properties: {
            x: { type: 'number' },
            y: { type: 'number' },
            w: { type: 'number' },
            h: { type: 'number' },
            angle: { type: 'number' },
          },
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'heal',
        description: 'Heal a spot (fractions 0-1)',
        parameters: {
          type: 'object',
          properties: {
            x: { type: 'number' },
            y: { type: 'number' },
            sx: { type: 'number' },
            sy: { type: 'number' },
            radius: { type: 'number' },
          },
          required: ['x', 'y'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'generative_edit',
        description: 'Pixel-synthesis edit: remove object, replace background/sky, relight, extend canvas',
        parameters: {
          type: 'object',
          properties: {
            prompt: { type: 'string' },
            action: { type: 'string', enum: [...GEN_ACTIONS] },
          },
          required: ['prompt'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'filter_library',
        description: 'Filter or sort photos visible in the Library grid',
        parameters: {
          type: 'object',
          properties: {
            query: { type: 'string' },
            flag: { type: 'string', enum: ['all', 'picked', 'rejected', 'none'] },
            minRating: { type: 'number' },
            sort: { type: 'string' },
            badge: { type: 'string' },
          },
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'create_collection',
        description: 'Create a collection containing selected library photo IDs',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            photoIds: { type: 'array', items: { type: 'number' } },
          },
          required: ['name'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'flag_photos',
        description: 'Set flag or rating on library photo IDs',
        parameters: {
          type: 'object',
          properties: {
            photoIds: { type: 'array', items: { type: 'number' } },
            flag: { type: 'string', enum: ['picked', 'rejected', 'none'] },
            rating: { type: 'number' },
          },
          required: ['photoIds', 'flag'],
        },
      },
    },
  ];
}

let _gpuProbeCache: { at: number; gpu: { name: string; vramGb: number; dedicated: boolean; backend: string } } | null = null;

function probeGpuHardware(): { name: string; vramGb: number; dedicated: boolean; backend: string } {
  const now = Date.now();
  if (_gpuProbeCache && now - _gpuProbeCache.at < 30000) return _gpuProbeCache.gpu;
  let gpu = { name: 'WebGL2 Hardware / CPU', vramGb: 0, dedicated: false, backend: 'cpu' };
  try {
    const out = execFileSync(
      'nvidia-smi',
      ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'],
      { timeout: 650, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    if (out) {
      const [rawName, rawMb] = out.split('\n')[0].split(',').map((s) => s.trim());
      const vramGb = Math.round(((Number(rawMb) || 0) / 1024) * 10) / 10;
      if (rawName) gpu = { name: rawName, vramGb, dedicated: true, backend: 'cuda' };
    }
  } catch {
    if (process.platform === 'darwin') {
      const totalGb = Math.round((os.totalmem() / 1024 ** 3) * 10) / 10;
      gpu = { name: 'Apple Metal (Unified Memory)', vramGb: Math.round(totalGb * 0.65 * 10) / 10, dedicated: true, backend: 'metal' };
    } else if (process.platform === 'win32') {
      try {
        const psOut = execFileSync(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_VideoController | Select-Object -First 2 Name,AdapterRAM | ConvertTo-Json -Compress'],
          { timeout: 1400, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
        ).trim();
        if (psOut) {
          const parsed = JSON.parse(psOut);
          const list = Array.isArray(parsed) ? parsed : [parsed];
          const best = list
            .filter((g) => g && g.Name && !/microsoft basic|remote desktop|virtual/i.test(String(g.Name)))
            .sort((a, b) => Number(b.AdapterRAM || 0) - Number(a.AdapterRAM || 0))[0];
          if (best && best.Name) {
            const vramGb = Math.round((Number(best.AdapterRAM || 0) / 1024 ** 3) * 10) / 10;
            const isDed = /nvidia|geforce|rtx|gtx|quadro|radeon\s+rx|amd\s+radeon\s+pro|arc\s+a/i.test(String(best.Name)) && vramGb >= 2;
            gpu = {
              name: String(best.Name).trim(),
              vramGb: vramGb > 0 ? vramGb : 0,
              dedicated: isDed,
              backend: isDed ? 'directml' : 'cpu',
            };
          }
        }
      } catch {
        // leave default
      }
    }
  }
  _gpuProbeCache = { at: now, gpu };
  return gpu;
}

function getHostPlatformKey(platform = process.platform, arch = process.arch): string {
  if (platform === 'win32') return arch === 'ia32' ? 'win-x86' : 'win-x64';
  if (platform === 'darwin') return 'macos';
  if (platform === 'linux') return 'linux';
  return `${platform}-${arch}`;
}

function computeRuntimeProviders(
  hw: { platform?: string; arch?: string; is32Bit?: boolean; isWebSandbox?: boolean; gpu: { name: string; vramGb: number; dedicated: boolean; backend: string } },
  model: { formats: string[]; ollamaTag?: string; minArch?: string }
): { activeProviders: string[]; activeRuntimeBadge: string; supportedOnHost: boolean } {
  const plat = String(hw.platform || process.platform);
  const arch = String(hw.arch || process.arch);
  const is32Bit = Boolean(hw.is32Bit || arch === 'ia32');
  const isWeb = Boolean(hw.isWebSandbox);
  const gpuBackend = String(hw.gpu?.backend || 'cpu').toLowerCase();
  const hasDedicated = Boolean(hw.gpu?.dedicated);
  const fmtsUpper = (model.formats || []).map((f) => String(f).toUpperCase());
  const out: string[] = [];

  if (isWeb) {
    if (fmtsUpper.some((f) => f.includes('WEBGPU'))) out.push('WebGPU');
    out.push('WASM CPU');
    return { activeProviders: out, activeRuntimeBadge: out[0], supportedOnHost: !model.ollamaTag };
  }

  if (model.ollamaTag) {
    out.push('Ollama');
    out.push('GGUF');
    if (plat === 'darwin') out.push('Metal');
    else if (plat === 'win32' && !is32Bit) {
      if (gpuBackend === 'cuda') out.push('CUDA');
      else if (hasDedicated) out.push('DirectML');
      else out.push('CPU');
    } else if (plat === 'linux') {
      out.push(gpuBackend === 'cuda' ? 'CUDA' : 'CPU');
    } else {
      out.push('CPU');
    }
    const supported = !is32Bit || model.minArch !== 'x64';
    return { activeProviders: Array.from(new Set(out)), activeRuntimeBadge: out.join(' / '), supportedOnHost: supported };
  }

  // Primary format token stripped of mismatched OS backends
  const hasOnnxInt8 = fmtsUpper.some((f) => f.includes('ONNX') && f.includes('INT8'));
  const hasOnnx = fmtsUpper.some((f) => f.includes('ONNX'));
  const hasSafetensors = fmtsUpper.some((f) => f.includes('SAFETENSORS') || f.includes('DIFFUSERS'));

  if (hasOnnxInt8) out.push('ONNX INT8');
  else if (hasOnnx) out.push('ONNX');
  else if (hasSafetensors) out.push('Safetensors');

  if (plat === 'win32') {
    if (is32Bit) {
      out.push('CPU (32-bit)');
    } else if (gpuBackend === 'cuda') {
      out.push('CUDA');
    } else if (hasDedicated) {
      out.push('DirectML');
    } else {
      out.push('CPU');
    }
  } else if (plat === 'darwin') {
    if (fmtsUpper.some((f) => f.includes('COREML'))) out.push('CoreML');
    else out.push('Metal (MPS)');
  } else if (plat === 'linux') {
    if (gpuBackend === 'cuda') out.push('CUDA');
    else out.push('CPU');
  } else {
    out.push('CPU');
  }

  const dedup = Array.from(new Set(out));
  const supported = !is32Bit || model.minArch !== 'x64';
  return { activeProviders: dedup, activeRuntimeBadge: dedup.join(' · '), supportedOnHost: supported };
}

function scoreCompatibility(
  req: { minRamGb: number; minVramGb: number; diskMb: number; requiresGpu?: boolean; name: string; minArch?: string },
  hw: { ramGb: number; freeRamGb: number; diskFreeGb: number | null; arch?: string; gpu: { name: string; vramGb: number; dedicated: boolean } },
  suggestedAlternative: string
) {
  const is32Bit = hw.arch === 'ia32';
  const effectiveRamGb = is32Bit ? Math.min(hw.ramGb, 3.5) : hw.ramGb;
  const fitsArch = !req.minArch || req.minArch !== 'x64' || !is32Bit;
  const fitsRam = fitsArch && effectiveRamGb >= req.minRamGb;
  const fitsDisk = hw.diskFreeGb === null || hw.diskFreeGb * 1024 >= req.diskMb;
  const hasGpu = hw.gpu.dedicated && hw.gpu.vramGb >= req.minVramGb;
  const fitsVram = req.minVramGb <= 0 || hasGpu;

  if (!fitsArch) {
    return {
      verdict: 'heavy' as const,
      label: '64-bit Only',
      fitsRam: false,
      fitsVram,
      fitsDisk,
      reason: `${req.name} exceeds 32-bit Windows memory limits (use an Ultra-Light / INT8 variant instead).`,
      suggestedAlternative,
    };
  }
  if (!fitsRam || !fitsDisk) {
    const why: string[] = [];
    if (!fitsRam) why.push(`needs ${req.minRamGb} GB RAM (detected ${hw.ramGb} GB total, ${hw.freeRamGb} GB free)`);
    if (!fitsDisk) why.push(`needs ${(req.diskMb / 1024).toFixed(1)} GB free disk (${hw.diskFreeGb} GB free)`);
    return {
      verdict: 'heavy' as const,
      label: 'Heavy for Your PC',
      fitsRam,
      fitsVram,
      fitsDisk,
      reason: `${req.name} may swap or fail because it ${why.join(' and ')}.`,
      suggestedAlternative,
    };
  }
  if (req.requiresGpu && !fitsVram) {
    return {
      verdict: 'fallback' as const,
      label: 'CPU / Chunked Fallback',
      fitsRam: true,
      fitsVram: false,
      fitsDisk: true,
      reason: `${req.name} benefits from ${req.minVramGb}+ GB VRAM (${hw.gpu.name || 'integrated/CPU'} detected). Runs via CPU/chunked fallback — slower than GPU.`,
      suggestedAlternative,
    };
  }
  if (effectiveRamGb >= req.minRamGb * 1.5 && (req.minVramGb === 0 || fitsVram)) {
    return {
      verdict: 'optimal' as const,
      label: 'Optimal for Your PC',
      fitsRam: true,
      fitsVram: true,
      fitsDisk: true,
      reason: `Runs smoothly on ${hw.ramGb} GB RAM (${hw.freeRamGb} GB free)${req.minVramGb > 0 ? ` and ${hw.gpu.vramGb} GB VRAM` : ''}.`,
      suggestedAlternative: '',
    };
  }
  return {
    verdict: 'good' as const,
    label: fitsVram ? 'Good Fit' : 'Good Fit (CPU mode)',
    fitsRam: true,
    fitsVram,
    fitsDisk: true,
    reason: fitsVram
      ? `Compatible with ${hw.ramGb} GB RAM; close heavy apps for peak speed.`
      : `Fits comfortably in ${hw.ramGb} GB RAM; runs in CPU/chunked mode since dedicated VRAM is under ${req.minVramGb} GB.`,
    suggestedAlternative: '',
  };
}

interface ModelCatalogEntry {
  id: string;
  name: string;
  category: string;
  task: string;
  tier: 'ultra_light' | 'light' | 'balanced' | 'heavy';
  profile: 'ultra_light' | 'speed' | 'balanced' | 'quality';
  description: string;
  sizeLabel: string;
  license: string;
  minRamGb: number;
  minVramGb: number;
  diskMb: number;
  minArch?: 'any' | 'x64';
  formats: string[];
  platforms: string[];
  requiresGpu: boolean;
  ollamaTag?: string;
  expectedFile?: string;
  downloadUrl?: string;
  sha256?: string;
  wiredTools: string[];
  installed: boolean;
  runtimeReady: boolean;
  alt: string;
}

interface ModelDownloadJob {
  jobId: string;
  modelId: string;
  modelName: string;
  expectedFile: string;
  url: string;
  status: 'downloading' | 'paused' | 'verifying' | 'completed' | 'cancelled' | 'failed';
  progress: number;
  bytesDownloaded: number;
  totalBytes: number;
  speedBps: number;
  etaSec: number;
  sha256Verified: boolean;
  message: string;
  error?: string;
  startedAt: number;
  controller?: AbortController;
}

const MODEL_JOBS = new Map<string, ModelDownloadJob>();

function getActiveModelJobFor(modelId: string): Omit<ModelDownloadJob, 'controller'> | null {
  for (const j of MODEL_JOBS.values()) {
    if (j.modelId === modelId && (j.status === 'downloading' || j.status === 'paused' || j.status === 'verifying')) {
      const { controller: _c, ...pub } = j;
      return pub;
    }
  }
  return null;
}

function serializeJob(j: ModelDownloadJob) {
  const { controller: _c, ...pub } = j;
  return pub;
}

function buildModelCatalogData() {
  const ramGb = Math.round((os.totalmem() / 1024 ** 3) * 10) / 10;
  const freeRamGb = Math.round((os.freemem() / 1024 ** 3) * 10) / 10;
  let diskFreeGb: number | null = null;
  try {
    const statFn = (fs as any).statfsSync;
    if (typeof statFn === 'function') {
      const targetDir = fs.existsSync(MODELS_DIR) ? MODELS_DIR : process.cwd();
      const st = statFn(targetDir);
      if (st && st.bavail && st.bsize) {
        diskFreeGb = Math.round(((Number(st.bavail) * Number(st.bsize)) / 1024 ** 3) * 10) / 10;
      }
    }
  } catch {
    diskFreeGb = null;
  }
  const gpu = probeGpuHardware();
  const is32Bit = process.arch === 'ia32';
  const isWebSandbox = process.env.PHOTORIUM_WEB_SANDBOX === '1';
  const hw = {
    cpuModel: os.cpus()[0]?.model || 'CPU',
    cpuCount: os.cpus().length,
    ramGb,
    freeRamGb,
    diskFreeGb,
    platform: process.platform,
    arch: process.arch,
    hostPlatform: getHostPlatformKey(process.platform, process.arch),
    is32Bit,
    isWebSandbox,
    gpu,
  };

  const hasFile = (file?: string) => Boolean(file && fs.existsSync(path.join(MODELS_DIR, file)));

  const modelCatalog: ModelCatalogEntry[] = [
    // Ultra-Light / 32-bit / Mobile / Weak Laptop Options
    {
      id: 'denoise_lite',
      name: 'Fast Denoise Lite (ONNX INT8)',
      category: 'AI Denoise',
      task: 'denoise',
      tier: 'ultra_light',
      profile: 'ultra_light',
      description: 'Quantized INT8 luminance & chroma denoiser tuned for 32-bit Windows, laptops & Android.',
      sizeLabel: '~18 MB',
      license: 'Apache-2.0',
      minRamGb: 1.5,
      minVramGb: 0,
      diskMb: 18,
      minArch: 'any',
      formats: ['ONNX INT8', 'TFLite', 'WebGPU'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux', 'android', 'web'],
      requiresGpu: false,
      expectedFile: 'denoise_lite_int8.onnx',
      wiredTools: ['AI Batch Denoise', 'Develop Noise Reduction'],
      installed: hasFile('denoise_lite_int8.onnx'),
      runtimeReady: true,
      alt: 'Built-in Bilateral Denoise (0 MB, ready offline)',
    },
    {
      id: 'relight_lite',
      name: 'Auto Relight & Enhance Lite',
      category: 'Relight / Enhance',
      task: 'enhance',
      tier: 'ultra_light',
      profile: 'ultra_light',
      description: 'Compact tone-recovery and shadow relighting network for instant low-memory photo boosts.',
      sizeLabel: '~22 MB',
      license: 'MIT License',
      minRamGb: 1.5,
      minVramGb: 0,
      diskMb: 22,
      minArch: 'any',
      formats: ['ONNX INT8', 'CoreML', 'TFLite'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux', 'android', 'web'],
      requiresGpu: false,
      expectedFile: 'relight_lite_int8.onnx',
      wiredTools: ['AI Enhance', 'Relight Scene', '3-Phase Batch'],
      installed: hasFile('relight_lite_int8.onnx'),
      runtimeReady: true,
      alt: 'Built-in Exposure & HDR Enhance (0 MB, ready offline)',
    },
    {
      id: 'sam_mobile',
      name: 'MobileSAM Fast Mask',
      category: 'Segmentation',
      task: 'segmentation',
      tier: 'ultra_light',
      profile: 'ultra_light',
      description: 'Compact tap-to-mask segmenter engineered for snappy laptop, 32-bit & mobile CPU execution.',
      sizeLabel: '~40 MB',
      license: 'Apache-2.0',
      minRamGb: 2,
      minVramGb: 0,
      diskMb: 40,
      minArch: 'any',
      formats: ['ONNX', 'NCNN', 'WebGPU'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux', 'android', 'web'],
      requiresGpu: false,
      expectedFile: 'mobile_sam.onnx',
      downloadUrl: 'https://huggingface.co/Acly/MobileSAM/resolve/main/mobile_sam_image_encoder.onnx',
      wiredTools: ['Tap-to-Mask', 'Object Isolation', 'Auto Subject Mask'],
      installed: hasFile('mobile_sam.onnx'),
      runtimeReady: true,
      alt: 'Built-in Geodesic Tap-to-Mask (0 MB)',
    },
    {
      id: 'realesrgan_x2',
      name: 'Real-ESRGAN x2 Fast',
      category: 'AI Upscaler',
      task: 'upscale',
      tier: 'light',
      profile: 'speed',
      description: 'Lightweight 2x neural detail upscaler with fast CPU execution across all platforms.',
      sizeLabel: '~34 MB',
      license: 'BSD-3-Clause',
      minRamGb: 2,
      minVramGb: 0,
      diskMb: 34,
      minArch: 'any',
      formats: ['ONNX', 'NCNN', 'TFLite'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux', 'android'],
      requiresGpu: false,
      expectedFile: 'realesrgan_x2.onnx',
      wiredTools: ['AI Upscale 2x', 'Batch Upscale'],
      installed: hasFile('realesrgan_x2.onnx'),
      runtimeReady: true,
      alt: 'Built-in Lanczos3 Detail Upscaler (0 MB)',
    },
    {
      id: 'lama_lite_int8',
      name: 'LaMa Lite INT8 Inpaint',
      category: 'Object Removal',
      task: 'inpaint',
      tier: 'light',
      profile: 'speed',
      description: 'Compact quantized object & wire remover tailored for older laptops, 32-bit PCs & low RAM.',
      sizeLabel: '~52 MB',
      license: 'Apache-2.0',
      minRamGb: 2,
      minVramGb: 0,
      diskMb: 52,
      minArch: 'any',
      formats: ['ONNX INT8', 'NCNN', 'TFLite'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux', 'android'],
      requiresGpu: false,
      expectedFile: 'lama_lite_int8.onnx',
      wiredTools: ['Object Remover', 'Shadow/Reflection Erase'],
      installed: hasFile('lama_lite_int8.onnx'),
      runtimeReady: true,
      alt: 'Built-in Multi-Scale Inpaint (0 MB, ready offline)',
    },
    {
      id: 'clip_tagger_lite',
      name: 'Smart Tagger & Cull (MobileCLIP)',
      category: 'Tagging & Sorting',
      task: 'tagging',
      tier: 'light',
      profile: 'speed',
      description: 'Fast local scene tagging, duplicate sorting & burst culling without cloud uploads.',
      sizeLabel: '~65 MB',
      license: 'MIT License',
      minRamGb: 2,
      minVramGb: 0,
      diskMb: 65,
      minArch: 'any',
      formats: ['ONNX', 'CoreML', 'WebGPU'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux', 'android', 'web'],
      requiresGpu: false,
      expectedFile: 'mobileclip_tagger.onnx',
      wiredTools: ['File Sorter', 'AI Smart Cull', 'Auto Keywords'],
      installed: hasFile('mobileclip_tagger.onnx'),
      runtimeReady: true,
      alt: 'Built-in EXIF & Focus Culler (0 MB, ready offline)',
    },
    {
      id: 'deoldify_lite',
      name: 'Colorizer Lite (INT8)',
      category: 'AI Restoration',
      task: 'colorize',
      tier: 'light',
      profile: 'speed',
      description: 'Fast archival B&W colorization tuned for CPUs, laptops & mobile devices.',
      sizeLabel: '~48 MB',
      license: 'BSD-2-Clause',
      minRamGb: 2,
      minVramGb: 0,
      diskMb: 48,
      minArch: 'any',
      formats: ['ONNX INT8', 'TFLite'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux', 'android'],
      requiresGpu: false,
      expectedFile: 'deoldify_lite.onnx',
      wiredTools: ['Colorize Old Photos', 'AI Batch Colorize'],
      installed: hasFile('deoldify_lite.onnx'),
      runtimeReady: true,
      alt: 'Built-in Photo Restore (0 MB, ready offline)',
    },
    // Compact Local LLMs
    {
      id: 'qwen2_5_1_5b',
      name: 'Qwen 2.5 (1.5B Ultra-Light)',
      category: 'Local AI Chat',
      task: 'chat',
      tier: 'ultra_light',
      profile: 'ultra_light',
      description: 'Tiny local chat & slider assistant via Ollama/GGUF for 4 GB laptops and CPU-only systems.',
      sizeLabel: '~980 MB (Ollama)',
      license: 'Apache-2.0',
      minRamGb: 3,
      minVramGb: 0,
      diskMb: 980,
      minArch: 'any',
      formats: ['GGUF Q4', 'Ollama'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux'],
      requiresGpu: false,
      ollamaTag: 'qwen2.5:1.5b',
      wiredTools: ['AI Chat', 'Natural Language Edits'],
      installed: false,
      runtimeReady: true,
      alt: 'Built-in Keyword Engine (0 MB, instant)',
    },
    {
      id: 'qwen2_5_3b',
      name: 'Qwen 2.5 (3B Instruct)',
      category: 'Local AI Chat',
      task: 'chat',
      tier: 'light',
      profile: 'speed',
      description: 'High-speed compact LLM tuned for instant slider commands and color workflows on 4–8 GB PCs.',
      sizeLabel: '~1.9 GB (Ollama)',
      license: 'Apache-2.0',
      minRamGb: 4,
      minVramGb: 0,
      diskMb: 1950,
      minArch: 'x64',
      formats: ['GGUF Q4', 'Ollama'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: false,
      ollamaTag: 'qwen2.5:3b',
      wiredTools: ['AI Chat', 'Batch Recipes'],
      installed: false,
      runtimeReady: true,
      alt: 'Qwen 2.5 1.5B (~980 MB) or Built-in Keyword Engine (0 MB)',
    },
    {
      id: 'phi3_mini',
      name: 'Phi-3 Mini (3.8B)',
      category: 'Local AI Chat',
      task: 'chat',
      tier: 'light',
      profile: 'speed',
      description: 'Lightweight instruction LLM for low-RAM laptops and CPU-only machines.',
      sizeLabel: '~2.2 GB (Ollama)',
      license: 'MIT License',
      minRamGb: 4,
      minVramGb: 0,
      diskMb: 2250,
      minArch: 'x64',
      formats: ['GGUF Q4', 'Ollama'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: false,
      ollamaTag: 'phi3:mini',
      wiredTools: ['AI Chat', 'Color Critique'],
      installed: false,
      runtimeReady: true,
      alt: 'Qwen 2.5 1.5B or Built-in Offline Engine (0 MB)',
    },
    // Balanced Tier
    {
      id: 'lama_onnx',
      name: 'LaMa ONNX Object Remover',
      category: 'Object Removal',
      task: 'inpaint',
      tier: 'balanced',
      profile: 'balanced',
      description: 'Full-precision Fast Fourier convolution inpainter for seamless wire, tourist & blemish removal.',
      sizeLabel: '~196 MB',
      license: 'Apache-2.0',
      minRamGb: 4,
      minVramGb: 0,
      diskMb: 196,
      minArch: 'any',
      formats: ['ONNX FP32', 'DirectML', 'CoreML'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux'],
      requiresGpu: false,
      expectedFile: 'lama_fp32.onnx',
      downloadUrl: 'https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx',
      wiredTools: ['Object Remover', 'Shadow/Reflection Erase', 'Gen Remove Object'],
      installed: hasFile('lama_fp32.onnx'),
      runtimeReady: true,
      alt: 'LaMa Lite INT8 (~52 MB) or Built-in Multi-Scale Inpaint (0 MB)',
    },
    {
      id: 'realesr_general_x4v3',
      name: 'Real-ESRGAN x4 Balanced',
      category: 'AI Upscaler',
      task: 'upscale',
      tier: 'balanced',
      profile: 'balanced',
      description: 'Detail-preserving neural photo upscaler for crisp 4x enlargement.',
      sizeLabel: '~64 MB',
      license: 'BSD-3-Clause',
      minRamGb: 4,
      minVramGb: 0,
      diskMb: 64,
      minArch: 'any',
      formats: ['ONNX', 'NCNN', 'PyTorch'],
      platforms: ['win-x64', 'win-x86', 'macos', 'linux'],
      requiresGpu: false,
      expectedFile: 'realesr-general-x4v3.pth',
      downloadUrl: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth',
      wiredTools: ['AI Upscale 4x', 'Batch Upscale'],
      installed: hasFile('realesr-general-x4v3.pth'),
      runtimeReady: true,
      alt: 'Real-ESRGAN x2 Fast (~34 MB) or Built-in Lanczos3',
    },
    {
      id: 'colorizer',
      name: 'DeOldify Colorizer',
      category: 'AI Restoration',
      task: 'colorize',
      tier: 'balanced',
      profile: 'balanced',
      description: 'Neural colorization and faded-print restoration for black-and-white scans.',
      sizeLabel: '~128 MB',
      license: 'BSD-2-Clause',
      minRamGb: 4,
      minVramGb: 0,
      diskMb: 128,
      minArch: 'any',
      formats: ['ONNX', 'CoreML'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: false,
      expectedFile: 'deoldify_artistic.onnx',
      wiredTools: ['Colorize Old Photos', 'AI Batch Restore'],
      installed: hasFile('deoldify_artistic.onnx'),
      runtimeReady: true,
      alt: 'Colorizer Lite INT8 (~48 MB) or Built-in Restore',
    },
    {
      id: 'mistral_7b',
      name: 'Mistral 7B Instruct',
      category: 'Local AI Chat',
      task: 'chat',
      tier: 'balanced',
      profile: 'balanced',
      description: 'Balanced creative photography & color-grading command interpreter via Ollama.',
      sizeLabel: '~4.1 GB (Ollama)',
      license: 'Apache-2.0',
      minRamGb: 8,
      minVramGb: 4,
      diskMb: 4200,
      minArch: 'x64',
      formats: ['GGUF Q4', 'Ollama'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: false,
      ollamaTag: 'mistral:7b',
      wiredTools: ['AI Chat', 'Style Recipes'],
      installed: false,
      runtimeReady: true,
      alt: 'Qwen 2.5 3B (~1.9 GB)',
    },
    {
      id: 'llama3_8b',
      name: 'Llama 3 (8B Instruct)',
      category: 'Local AI Chat',
      task: 'chat',
      tier: 'balanced',
      profile: 'balanced',
      description: 'Strong general instruction LLM via Ollama/OpenAI-compatible endpoint.',
      sizeLabel: '~4.7 GB (Ollama)',
      license: 'Meta Llama 3 License',
      minRamGb: 8,
      minVramGb: 6,
      diskMb: 4800,
      minArch: 'x64',
      formats: ['GGUF Q4', 'Ollama'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: false,
      ollamaTag: 'llama3:8b',
      wiredTools: ['AI Chat', 'Multi-Step Critique'],
      installed: false,
      runtimeReady: true,
      alt: 'Qwen 2.5 3B (Fast) or Built-in Offline',
    },
    // Quality / Heavy Workstation Tier
    {
      id: 'realesrgan_x4_plus',
      name: 'Real-ESRGAN x4 Plus Ultra',
      category: 'AI Upscaler',
      task: 'upscale',
      tier: 'heavy',
      profile: 'quality',
      description: 'Maximum-fidelity 4x photo reconstruction for GPUs with 6+ GB VRAM.',
      sizeLabel: '~68 MB',
      license: 'BSD-3-Clause',
      minRamGb: 8,
      minVramGb: 6,
      diskMb: 68,
      minArch: 'x64',
      formats: ['ONNX FP16', 'DirectML', 'CUDA'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: true,
      expectedFile: 'RealESRGAN_x4plus.pth',
      downloadUrl: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth',
      wiredTools: ['AI Upscale 4x Ultra'],
      installed: hasFile('RealESRGAN_x4plus.pth'),
      runtimeReady: true,
      alt: 'Real-ESRGAN x4 Balanced or x2 Fast',
    },
    {
      id: 'sd15_inpaint',
      name: 'Stable Diffusion v1.5 Inpaint',
      category: 'Generative AI',
      task: 'generative',
      tier: 'balanced',
      profile: 'balanced',
      description: 'Prompt-based generative fill, sky swap, and backdrop synthesis.',
      sizeLabel: '~2.1 GB',
      license: 'CreativeML Open RAIL-M',
      minRamGb: 8,
      minVramGb: 6,
      diskMb: 2150,
      minArch: 'x64',
      formats: ['Safetensors', 'Diffusers'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: true,
      expectedFile: 'sd15_inpaint.safetensors',
      wiredTools: ['Gen Fill', 'Replace Background', 'Change Sky'],
      installed: hasFile('sd15_inpaint.safetensors'),
      runtimeReady: true,
      alt: 'LaMa ONNX (removal) or Gemini Image AI',
    },
    {
      id: 'sdxl_inpaint',
      name: 'SDXL Inpaint Ultra',
      category: 'Generative AI',
      task: 'generative',
      tier: 'heavy',
      profile: 'quality',
      description: 'High-resolution generative scene synthesis and relighting requiring a dedicated 10+ GB GPU.',
      sizeLabel: '~6.8 GB',
      license: 'OpenRAIL++',
      minRamGb: 16,
      minVramGb: 10,
      diskMb: 6800,
      minArch: 'x64',
      formats: ['Safetensors', 'CUDA', 'MPS'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: true,
      expectedFile: 'sdxl_inpaint.safetensors',
      wiredTools: ['Gen Fill Ultra', 'Relight Scene', 'Extend Canvas'],
      installed: hasFile('sdxl_inpaint.safetensors'),
      runtimeReady: true,
      alt: 'Stable Diffusion v1.5 (~2.1 GB) or Built-in Scene Engine',
    },
    {
      id: 'sam_segment',
      name: 'SAM ViT-H Segment Anything',
      category: 'Segmentation',
      task: 'segmentation',
      tier: 'heavy',
      profile: 'quality',
      description: 'High-precision object & hair segmentation weights for workstation GPUs.',
      sizeLabel: '~375 MB',
      license: 'Apache-2.0',
      minRamGb: 12,
      minVramGb: 6,
      diskMb: 375,
      minArch: 'x64',
      formats: ['ONNX', 'CUDA', 'CoreML'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: true,
      expectedFile: 'sam_vit_b.onnx',
      wiredTools: ['Precision Object Mask', 'Hair Isolation'],
      installed: hasFile('sam_vit_b.onnx'),
      runtimeReady: true,
      alt: 'MobileSAM Fast Mask (~40 MB)',
    },
    {
      id: 'llama3_2_11b_vision',
      name: 'Llama 3.2 (11B Vision)',
      category: 'Local Vision AI',
      task: 'vision',
      tier: 'heavy',
      profile: 'quality',
      description: 'High-accuracy local multimodal vision critique, smart culling, and scene-aware retouching.',
      sizeLabel: '~7.9 GB (Ollama)',
      license: 'Llama 3.2 Community',
      minRamGb: 16,
      minVramGb: 10,
      diskMb: 7900,
      minArch: 'x64',
      formats: ['GGUF', 'Ollama'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: true,
      ollamaTag: 'llama3.2-vision',
      wiredTools: ['Vision Smart Cull', 'AI Critique'],
      installed: false,
      runtimeReady: true,
      alt: 'Qwen 2.5 3B + Smart Tagger or Gemini Vision',
    },
    {
      id: 'qwen2_5_14b',
      name: 'Qwen 2.5 (14B Studio)',
      category: 'Local AI Chat',
      task: 'chat',
      tier: 'heavy',
      profile: 'quality',
      description: 'Workstation-class local reasoning LLM for complex multi-step develop & batch recipes.',
      sizeLabel: '~9.0 GB (Ollama)',
      license: 'Apache-2.0',
      minRamGb: 20,
      minVramGb: 12,
      diskMb: 9000,
      minArch: 'x64',
      formats: ['GGUF Q4', 'Ollama'],
      platforms: ['win-x64', 'macos', 'linux'],
      requiresGpu: true,
      ollamaTag: 'qwen2.5:14b',
      wiredTools: ['AI Chat Studio', 'Complex Batch Recipes'],
      installed: false,
      runtimeReady: true,
      alt: 'Llama 3 8B or Qwen 2.5 3B',
    },
  ];

  const models = modelCatalog.map((m) => {
    const prov = computeRuntimeProviders(hw, m);
    return {
      ...m,
      hostPlatform: hw.hostPlatform,
      activeProviders: prov.activeProviders,
      activeRuntimeBadge: prov.activeRuntimeBadge,
      supportedOnHost: prov.supportedOnHost,
      builtinFallbackReady: true,
      activeJob: getActiveModelJobFor(m.id),
      compatibility: scoreCompatibility(
        { minRamGb: m.minRamGb, minVramGb: m.minVramGb, diskMb: m.diskMb, requiresGpu: m.requiresGpu, name: m.name, minArch: m.minArch },
        hw,
        m.alt
      ),
    };
  });

  const packageDefs = [
    {
      id: 'ultra_light' as const,
      name: 'Lite / Ultra-Light (32-bit & Mobile)',
      profile: 'ultra_light',
      tier: 'ultra_light',
      summary: 'Best for 32-bit Windows, older laptops, Android & <=4 GB RAM. Tiny downloads, instant CPU execution, zero GPU needed.',
      modelIds: ['denoise_lite', 'relight_lite', 'sam_mobile', 'lama_lite_int8'],
      minRamGb: 2,
      minVramGb: 0,
      diskMb: 132,
      minArch: 'any',
      requiresGpu: false,
      defaultLocalModel: 'qwen2.5:1.5b',
      defaultGenBackend: 'builtin_inpaint',
      wiredTools: ['Object Remover', 'Tap-to-Mask', 'AI Denoise', 'Auto Relight'],
      alt: 'Built-in Offline Mode (0 MB download)',
    },
    {
      id: 'speed' as const,
      name: 'Small / Fast (Everyday Laptop)',
      profile: 'speed',
      tier: 'light',
      summary: 'Snappy local AI suite for 4–8 GB laptops & CPU-only PCs: fast 2x upscale, INT8 removal, smart tagging & compact chat.',
      modelIds: ['realesrgan_x2', 'lama_lite_int8', 'clip_tagger_lite', 'deoldify_lite'],
      minRamGb: 4,
      minVramGb: 0,
      diskMb: 199,
      minArch: 'any',
      requiresGpu: false,
      defaultLocalModel: 'qwen2.5:3b',
      defaultGenBackend: 'builtin_inpaint',
      wiredTools: ['AI Upscale 2x', 'Object Remover', 'File Sorter & Tagging', 'Colorizer Lite'],
      alt: 'Lite / Ultra-Light (~132 MB)',
    },
    {
      id: 'balanced' as const,
      name: 'Balanced Studio (Recommended Desktop)',
      profile: 'balanced',
      tier: 'balanced',
      summary: 'Best blend of quality and speed for 8–16+ GB PCs: full LaMa removal, 4x Real-ESRGAN, DeOldify colorizer & smart tagging.',
      modelIds: ['lama_onnx', 'realesr_general_x4v3', 'colorizer', 'sam_mobile'],
      minRamGb: 8,
      minVramGb: 0,
      diskMb: 428,
      minArch: 'any',
      requiresGpu: false,
      defaultLocalModel: hw.gpu.dedicated && hw.gpu.vramGb >= 6 ? 'llama3:8b' : 'qwen2.5:3b',
      defaultGenBackend: hasFile('lama_fp32.onnx') ? 'lama_onnx' : 'builtin_inpaint',
      wiredTools: ['Object Remover (LaMa)', 'AI Upscale 4x', 'Colorize Old Photos', 'Tap-to-Mask'],
      alt: 'Small / Fast (~199 MB)',
    },
    {
      id: 'quality' as const,
      name: 'Quality / Heavy (Workstation GPU)',
      profile: 'quality',
      tier: 'heavy',
      summary: 'Maximum fidelity local vision + SDXL generative fill + 4x Plus super-res for 16–32+ GB workstations with 10+ GB GPU VRAM.',
      modelIds: ['llama3_2_11b_vision', 'realesrgan_x4_plus', 'sdxl_inpaint', 'sam_segment'],
      minRamGb: 16,
      minVramGb: 10,
      diskMb: 15143,
      minArch: 'x64',
      requiresGpu: true,
      defaultLocalModel: 'llama3.2-vision',
      defaultGenBackend: hasFile('sdxl_inpaint.safetensors') || hasFile('sd15_inpaint.safetensors') ? 'diffusers_inpaint' : 'builtin_inpaint',
      wiredTools: ['Vision Smart Cull', 'SDXL Gen Fill', 'AI Upscale 4x Ultra', 'Precision SAM Mask'],
      alt: hw.ramGb >= 8 ? 'Balanced Studio (~428 MB)' : 'Small / Fast (~199 MB)',
    },
  ];

  // Score every package first, then pick recommendation strictly from optimal/good verdicts (zero contradiction!)
  const scoredPackages = packageDefs.map((p) => {
    const pkgModels = p.modelIds.map((id) => models.find((m) => m.id === id)).filter(Boolean) as Array<typeof models[number]>;
    const installedCount = pkgModels.filter((m) => m.installed).length;
    const totalDiskMb = pkgModels.reduce((s, m) => s + (m.ollamaTag ? 0 : m.diskMb), 0);
    const missingDiskMb = pkgModels.filter((m) => !m.installed && !m.ollamaTag).reduce((s, m) => s + m.diskMb, 0);
    return {
      ...p,
      models: pkgModels,
      installedCount,
      totalCount: pkgModels.length,
      ready: pkgModels.length > 0 && pkgModels.every((m) => m.installed || Boolean(m.ollamaTag)),
      totalDiskMb,
      missingDiskMb,
      estimatedDownloadSec: Math.max(0, Math.round(missingDiskMb / 18)),
      compatibility: scoreCompatibility(
        { minRamGb: p.minRamGb, minVramGb: p.minVramGb, diskMb: p.diskMb, requiresGpu: p.requiresGpu, name: p.name, minArch: p.minArch },
        hw,
        p.alt
      ),
    };
  });

  // Strict non-contradictory recommendation: highest tier that is actually 'optimal' or 'good'
  const viableOrder: Array<'quality' | 'balanced' | 'speed' | 'ultra_light'> = ['quality', 'balanced', 'speed', 'ultra_light'];
  let recommendedPackageId: 'ultra_light' | 'speed' | 'balanced' | 'quality' = 'ultra_light';
  for (const candId of viableOrder) {
    const cand = scoredPackages.find((p) => p.id === candId);
    if (cand && (cand.compatibility.verdict === 'optimal' || cand.compatibility.verdict === 'good')) {
      recommendedPackageId = candId;
      break;
    }
  }

  const packages = scoredPackages.map((p) => ({
    ...p,
    recommended: p.id === recommendedPackageId,
  }));

  return { hw, hasFile, models, packages, recommendedPackageId };
}

function hardwareStatus(): Record<string, any> {
  const { hw, hasFile, models, packages, recommendedPackageId } = buildModelCatalogData();
  return {
    hardware: hw,
    recommendedPackageId,
    packages,
    models,
    localAiModels: models,
    backends: [
      {
        id: 'builtin_inpaint',
        name: 'Built-in Local CPU Inpainting (multi-scale fill + grain match)',
        role: 'Object removal (remove_object only). Runs locally, zero downloads',
        installed: true,
        requiresDownload: false,
        downloadSize: '0 MB (Built-in)',
        license: 'Project code',
        installCommand: 'Ready',
        actions: ['remove_object'],
        modelPresent: true,
      },
      {
        id: 'opencv_inpaint',
        name: 'OpenCV Telea / Navier-Stokes Inpaint',
        role: 'Fast classical object removal (remove_object only)',
        installed: true,
        requiresDownload: false,
        downloadSize: '~45 MB optional module',
        license: 'Apache-2.0',
        installCommand: 'Built-in multi-scale solver active in Node runtime',
        actions: ['remove_object'],
        modelPresent: true,
      },
      {
        id: 'lama_onnx',
        name: 'LaMa ONNX Inpainting',
        role: 'High-quality large-mask removal (remove_object)',
        installed: hasFile('lama_fp32.onnx'),
        requiresDownload: true,
        downloadSize: '~196 MB ONNX weights',
        license: 'Apache-2.0',
        installCommand: 'Place lama_fp32.onnx in library/models/',
        expectedFile: 'library/models/lama_fp32.onnx',
        downloadUrl: 'https://huggingface.co/Carve/LaMa-ONNX',
        modelPresent: hasFile('lama_fp32.onnx'),
        actions: ['remove_object'],
      },
      {
        id: 'diffusers_inpaint',
        name: 'Local Diffusion Inpaint (Diffusers + Torch)',
        role: 'Prompt-based fill, replace_background, change_sky, relight, extend_canvas',
        installed: hasFile('sd15_inpaint.safetensors') || hasFile('sdxl_inpaint.safetensors'),
        requiresDownload: true,
        downloadSize: '~2.1–6.8 GB weights',
        license: 'CreativeML Open RAIL-M',
        installCommand: 'Place sd15_inpaint.safetensors in library/models/ or select Gemini Image AI',
        actions: [...GEN_ACTIONS],
        modelPresent: hasFile('sd15_inpaint.safetensors') || hasFile('sdxl_inpaint.safetensors'),
      },
      {
        id: 'sam_segment',
        name: 'Interactive Point-Click Geodesic Segmenter',
        role: 'Click-to-mask object & region selection (CIELAB edge-aware flood)',
        installed: true,
        requiresDownload: false,
        downloadSize: '0 MB (Built-in)',
        license: 'Project code',
        installCommand: 'Ready — click any object in Develop to isolate it',
        actions: ['click_mask'],
        modelPresent: true,
      },
    ],
  };
}

interface GenJob {
  id: string;
  jobId: string;
  photoId: number;
  backend: string;
  action: string;
  prompt: string;
  seed: number;
  status: 'running' | 'completed' | 'stopped' | 'failed';
  progress: number;
  etaSeconds: number;
  message: string;
  resultPhotoId?: number;
  resultFilename?: string;
  filledPixels?: number;
  changedOutsideMask?: number;
  scaleNote?: string | null;
  error?: string;
}

const GEN_JOBS = new Map<string, GenJob>();
const GEN_STOPS = new Set<string>();

export type EraseMode = 'object' | 'shadow' | 'reflection';

export function smartObjectErase(
  rgb: Buffer,
  holeIn: Uint8Array,
  w: number,
  h: number,
  seed: number,
  mode: EraseMode = 'object',
): Buffer {
  const out = Buffer.from(rgb);
  const n = w * h;
  if (!n) return out;

  // Dilate mask slightly in object mode to swallow anti-aliased silhouette halos
  const hole = new Uint8Array(n);
  let minX = w, maxX = -1, minY = h, maxY = -1;
  let holeCount = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (!holeIn[idx]) continue;
      if (mode === 'object') {
        const rad = 2;
        for (let dy = -rad; dy <= rad; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -rad; dx <= rad; dx++) {
            if (dx * dx + dy * dy > 5) continue;
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            const ni = yy * w + xx;
            if (!hole[ni]) {
              hole[ni] = 1;
              holeCount++;
              if (xx < minX) minX = xx;
              if (xx > maxX) maxX = xx;
              if (yy < minY) minY = yy;
              if (yy > maxY) maxY = yy;
            }
          }
        }
      } else {
        hole[idx] = 1;
        holeCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (!holeCount || maxX < minX || maxY < minY) return out;

  // Special Samsung Mode 1: Shadow Removal (illumination-field lifting preserving underlying texture)
  if (mode === 'shadow') {
    const pad = Math.max(20, Math.min(64, Math.round(Math.max(maxX - minX, maxY - minY) * 0.45)));
    const bx0 = Math.max(0, minX - pad), bx1 = Math.min(w - 1, maxX + pad);
    const by0 = Math.max(0, minY - pad), by1 = Math.min(h - 1, maxY + pad);
    const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
    const bn = bw * bh;

    const L = new Float32Array(bn);
    const R_ = new Float32Array(bn);
    const G_ = new Float32Array(bn);
    const B_ = new Float32Array(bn);
    const maskB = new Uint8Array(bn);
    let extCount = 0, extR = 0, extG = 0, extB = 0;

    for (let ly = 0; ly < bh; ly++) {
      for (let lx = 0; lx < bw; lx++) {
        const i = (by0 + ly) * w + (bx0 + lx);
        const bi = ly * bw + lx;
        const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
        R_[bi] = r; G_[bi] = g; B_[bi] = b;
        L[bi] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        maskB[bi] = hole[i];
        if (!hole[i]) {
          extR += r; extG += g; extB += b; extCount++;
        }
      }
    }

    // Harmonic interpolation of expected lit R,G,B illumination surface from exterior boundary into shadow region
    const litR = Float32Array.from(R_);
    const litG = Float32Array.from(G_);
    const litB = Float32Array.from(B_);
    const avgExtR = extCount ? extR / extCount : 140;
    const avgExtG = extCount ? extG / extCount : 140;
    const avgExtB = extCount ? extB / extCount : 140;
    for (let bi = 0; bi < bn; bi++) {
      if (maskB[bi]) {
        litR[bi] = avgExtR;
        litG[bi] = avgExtG;
        litB[bi] = avgExtB;
      }
    }
    for (let it = 0; it < 28; it++) {
      for (let ly = 1; ly < bh - 1; ly++) {
        for (let lx = 1; lx < bw - 1; lx++) {
          const bi = ly * bw + lx;
          if (!maskB[bi]) continue;
          litR[bi] = 0.25 * (litR[bi - 1] + litR[bi + 1] + litR[bi - bw] + litR[bi + bw]);
          litG[bi] = 0.25 * (litG[bi - 1] + litG[bi + 1] + litG[bi - bw] + litG[bi + bw]);
          litB[bi] = 0.25 * (litB[bi - 1] + litB[bi + 1] + litB[bi - bw] + litB[bi + bw]);
        }
      }
    }

    // Smooth observed luminance slightly inside mask so we lift shadow envelope rather than noise/texture
    const obsL = Float32Array.from(L);
    for (let it = 0; it < 6; it++) {
      for (let ly = 1; ly < bh - 1; ly++) {
        for (let lx = 1; lx < bw - 1; lx++) {
          const bi = ly * bw + lx;
          if (!maskB[bi]) continue;
          obsL[bi] = 0.2 * (obsL[bi] + obsL[bi - 1] + obsL[bi + 1] + obsL[bi - bw] + obsL[bi + bw]);
        }
      }
    }

    for (let ly = 0; ly < bh; ly++) {
      for (let lx = 0; lx < bw; lx++) {
        const bi = ly * bw + lx;
        if (!maskB[bi]) continue;
        const idx = (by0 + ly) * w + (bx0 + lx);
        const targetL = 0.2126 * litR[bi] + 0.7152 * litG[bi] + 0.0722 * litB[bi];
        const curEnvL = Math.max(8, obsL[bi]);
        if (targetL > curEnvL + 2) {
          const gain = Math.min(2.85, Math.max(1.0, (targetL / curEnvL) * 0.92 + 0.08));
          // Compensate cool sky fill tint typically present inside cast shadows
          const litWarmR = litR[bi] / Math.max(1, targetL);
          const litWarmG = litG[bi] / Math.max(1, targetL);
          const litWarmB = litB[bi] / Math.max(1, targetL);
          const curWarmR = R_[bi] / Math.max(1, L[bi]);
          const curWarmG = G_[bi] / Math.max(1, L[bi]);
          const curWarmB = B_[bi] / Math.max(1, L[bi]);
          const wbR = cl(0.68 + 0.32 * (litWarmR / Math.max(0.2, curWarmR)), 0.85, 1.35);
          const wbG = cl(0.75 + 0.25 * (litWarmG / Math.max(0.2, curWarmG)), 0.9, 1.2);
          const wbB = cl(0.68 + 0.32 * (litWarmB / Math.max(0.2, curWarmB)), 0.72, 1.15);
          out[idx * 3] = Math.max(0, Math.min(255, Math.round(R_[bi] * gain * wbR)));
          out[idx * 3 + 1] = Math.max(0, Math.min(255, Math.round(G_[bi] * gain * wbG)));
          out[idx * 3 + 2] = Math.max(0, Math.min(255, Math.round(B_[bi] * gain * wbB)));
        }
      }
    }
    return out;
  }

  // Special Samsung Mode 2: Reflection / Glare Suppression inside selected area
  if (mode === 'reflection') {
    const pad = 18;
    const bx0 = Math.max(0, minX - pad), bx1 = Math.min(w - 1, maxX + pad);
    const by0 = Math.max(0, minY - pad), by1 = Math.min(h - 1, maxY + pad);
    let extBlack = 0, extN = 0;
    for (let y = by0; y <= by1; y++) {
      for (let x = bx0; x <= bx1; x++) {
        const i = y * w + x;
        if (!hole[i]) {
          extBlack += Math.min(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
          extN++;
        }
      }
    }
    const baseFloor = extN ? (extBlack / extN) / 255 : 0.14;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = y * w + x;
        if (!hole[i]) continue;
        const r = rgb[i * 3] / 255, g = rgb[i * 3 + 1] / 255, b = rgb[i * 3 + 2] / 255;
        const mn = Math.min(r, g, b);
        const mx = Math.max(r, g, b);
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        const veilAmt = Math.max(0, mn - baseFloor * 0.65) * (0.58 + 0.35 * (1 - sat));
        const denom = Math.max(0.32, 1 - veilAmt * 0.92);
        const rr = cl((r - veilAmt) / denom, 0, 1);
        const gg = cl((g - veilAmt) / denom, 0, 1);
        const bb = cl((b - veilAmt) / denom, 0, 1);
        // Restore lost chroma behind specular veil
        const l = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
        const boost = 1 + Math.min(0.45, veilAmt * 0.9);
        out[i * 3] = Math.max(0, Math.min(255, Math.round(cl(l + (rr - l) * boost, 0, 1) * 255)));
        out[i * 3 + 1] = Math.max(0, Math.min(255, Math.round(cl(l + (gg - l) * boost, 0, 1) * 255)));
        out[i * 3 + 2] = Math.max(0, Math.min(255, Math.round(cl(l + (bb - l) * boost, 0, 1) * 255)));
      }
    }
    return out;
  }

  // Primary Mode: Multi-Scale Criminisi Structure-Priority Exemplar + Poisson Relaxation
  const holeW = maxX - minX + 1;
  const holeH = maxY - minY + 1;
  const maxDim = Math.max(holeW, holeH);

  // Build coarse initialization guide when hole is medium/large
  let coarseGuide: Float32Array | null = null;
  let cPad = 0, cbx0 = 0, cby0 = 0, cw = 0, ch = 0, scale = 1;
  if (maxDim > 42 && w >= 96 && h >= 96) {
    scale = maxDim > 140 ? 4 : 2;
    cPad = Math.max(32, Math.min(96, Math.round(maxDim * 0.65)));
    cbx0 = Math.max(0, minX - cPad);
    cby0 = Math.max(0, minY - cPad);
    const cbx1 = Math.min(w - 1, maxX + cPad);
    const cby1 = Math.min(h - 1, maxY + cPad);
    cw = Math.max(16, Math.floor((cbx1 - cbx0 + 1) / scale));
    ch = Math.max(16, Math.floor((cby1 - cby0 + 1) / scale));
    const smallRgb = Buffer.alloc(cw * ch * 3);
    const smallHole = new Uint8Array(cw * ch);
    for (let sy = 0; sy < ch; sy++) {
      const yy = Math.min(h - 1, cby0 + sy * scale);
      for (let sx = 0; sx < cw; sx++) {
        const xx = Math.min(w - 1, cbx0 + sx * scale);
        const si = yy * w + xx;
        const di = sy * cw + sx;
        smallRgb[di * 3] = rgb[si * 3];
        smallRgb[di * 3 + 1] = rgb[si * 3 + 1];
        smallRgb[di * 3 + 2] = rgb[si * 3 + 2];
        smallHole[di] = hole[si];
      }
    }
    const solvedSmall = runSingleScaleCriminisi(smallRgb, smallHole, cw, ch, seed + 17, null);
    coarseGuide = Float32Array.from(solvedSmall);
  }

  const solved = runSingleScaleCriminisi(rgb, hole, w, h, seed, coarseGuide ? { guide: coarseGuide, bx0: cbx0, by0: cby0, cw, ch, scale } : null);
  return solved;
}

function runSingleScaleCriminisi(
  rgb: Buffer,
  hole: Uint8Array,
  w: number,
  h: number,
  seed: number,
  coarse: { guide: Float32Array; bx0: number; by0: number; cw: number; ch: number; scale: number } | null,
): Buffer {
  const out = Buffer.from(rgb);
  const n = w * h;
  const known = new Uint8Array(n);
  let holeCount = 0;
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (hole[idx]) {
        holeCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      } else {
        known[idx] = 1;
      }
    }
  }
  if (!holeCount) return out;

  const span = Math.max(maxX - minX + 1, maxY - minY + 1);
  const pad = Math.max(24, Math.min(96, Math.round(span * 0.72)));
  const dMinX = Math.max(3, minX - pad);
  const dMaxX = Math.min(w - 4, maxX + pad);
  const dMinY = Math.max(3, minY - pad);
  const dMaxY = Math.min(h - 4, maxY + pad);

  const donors: number[] = [];
  const dStep = holeCount > 24000 ? 4 : holeCount > 6000 ? 3 : 2;
  for (let y = dMinY; y <= dMaxY; y += dStep) {
    for (let x = dMinX; x <= dMaxX; x += dStep) {
      let clean = true;
      for (let py = -3; py <= 3 && clean; py++) {
        for (let px = -3; px <= 3; px++) {
          if (hole[(y + py) * w + (x + px)]) {
            clean = false;
            break;
          }
        }
      }
      if (clean) donors.push(y * w + x);
    }
  }

  // Estimate ambient exterior grain std-dev for seamless finish
  let varSum = 0, varCount = 0;
  for (let di = 0; di < donors.length && varCount < 250; di += Math.max(1, Math.floor(donors.length / 250))) {
    const idx = donors[di];
    const lap = Math.abs(
      rgb[idx * 3 + 1] -
        0.25 * (rgb[(idx - 1) * 3 + 1] + rgb[(idx + 1) * 3 + 1] + rgb[(idx - w) * 3 + 1] + rgb[(idx + w) * 3 + 1]),
    );
    varSum += lap;
    varCount++;
  }
  const grainAmp = cl(varCount ? (varSum / varCount) * 0.85 : 2.2, 0.8, 5.5);

  const tmp = Float32Array.from(rgb);
  const conf = new Float32Array(n);
  for (let i = 0; i < n; i++) conf[i] = known[i] ? 1 : 0;

  let rngState = (seed || 1337) >>> 0;
  const rand = () => {
    rngState = (1664525 * rngState + 1013904223) >>> 0;
    return rngState / 0xffffffff - 0.5;
  };

  const sampleCoarse = (x: number, y: number): [number, number, number] | null => {
    if (!coarse) return null;
    const fx = cl((x - coarse.bx0) / coarse.scale, 0, coarse.cw - 1);
    const fy = cl((y - coarse.by0) / coarse.scale, 0, coarse.ch - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const x1 = Math.min(coarse.cw - 1, x0 + 1), y1 = Math.min(coarse.ch - 1, y0 + 1);
    const tx = fx - x0, ty = fy - y0;
    const i00 = (y0 * coarse.cw + x0) * 3, i10 = (y0 * coarse.cw + x1) * 3;
    const i01 = (y1 * coarse.cw + x0) * 3, i11 = (y1 * coarse.cw + x1) * 3;
    const r = (coarse.guide[i00] * (1 - tx) + coarse.guide[i10] * tx) * (1 - ty) + (coarse.guide[i01] * (1 - tx) + coarse.guide[i11] * tx) * ty;
    const g = (coarse.guide[i00 + 1] * (1 - tx) + coarse.guide[i10 + 1] * tx) * (1 - ty) + (coarse.guide[i01 + 1] * (1 - tx) + coarse.guide[i11 + 1] * tx) * ty;
    const b = (coarse.guide[i00 + 2] * (1 - tx) + coarse.guide[i10 + 2] * tx) * (1 - ty) + (coarse.guide[i01 + 2] * (1 - tx) + coarse.guide[i11 + 2] * tx) * ty;
    return [r, g, b];
  };

  let remaining = holeCount;
  let guardIter = 0;
  const maxIter = Math.max(90, Math.ceil(span * 1.45));
  while (remaining > 0 && guardIter++ < maxIter) {
    const frontier: { idx: number; x: number; y: number; prio: number }[] = [];
    for (let y = Math.max(1, minY - 1); y <= Math.min(h - 2, maxY + 1); y++) {
      for (let x = Math.max(1, minX - 1); x <= Math.min(w - 2, maxX + 1); x++) {
        const idx = y * w + x;
        if (known[idx]) continue;
        let kn = 0;
        let gxK = 0, gyK = 0;
        let cSum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const ni = (y + dy) * w + (x + dx);
            if (known[ni]) {
              kn++;
              cSum += conf[ni];
            }
            const kFlag = known[ni] ? 1 : 0;
            gxK += dx * kFlag;
            gyK += dy * kFlag;
          }
        }
        if (kn > 0) {
          // Estimate strongest nearby isophote perpendicular to boundary normal
          let isoX = 0, isoY = 0;
          if (known[idx - 1] && known[idx + 1]) isoX = tmp[(idx + 1) * 3 + 1] - tmp[(idx - 1) * 3 + 1];
          else if (known[idx - 1]) isoX = tmp[idx * 3 + 1] || tmp[(idx - 1) * 3 + 1];
          if (known[idx - w] && known[idx + w]) isoY = tmp[(idx + w) * 3 + 1] - tmp[(idx - w) * 3 + 1];
          const nLen = Math.hypot(gxK, gyK) || 1;
          const isoStrength = Math.abs(-isoY * (gxK / nLen) + isoX * (gyK / nLen)) / 180;
          const prio = (cSum / 9) * (0.28 + Math.min(1.5, isoStrength));
          frontier.push({ idx, x, y, prio });
        }
      }
    }
    if (!frontier.length) break;
    frontier.sort((a, b) => b.prio - a.prio);

    for (const f of frontier) {
      if (known[f.idx]) continue;
      const kPts: { dx: number; dy: number; r: number; g: number; b: number; w: number }[] = [];
      let avgR = 0, avgG = 0, avgB = 0, wSum = 0;
      for (let dy = -3; dy <= 3; dy++) {
        const yy = f.y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -3; dx <= 3; dx++) {
          const xx = f.x + dx;
          if (xx < 0 || xx >= w) continue;
          const nIdx = yy * w + xx;
          if (known[nIdx]) {
            const wt = 1 / (1 + 0.12 * (dx * dx + dy * dy));
            const r = tmp[nIdx * 3], g = tmp[nIdx * 3 + 1], b = tmp[nIdx * 3 + 2];
            kPts.push({ dx, dy, r, g, b, w: wt });
            avgR += r * wt; avgG += g * wt; avgB += b * wt; wSum += wt;
          }
        }
      }
      if (!kPts.length) continue;
      avgR /= wSum; avgG /= wSum; avgB /= wSum;

      const cg = sampleCoarse(f.x, f.y);
      let bestDonor = -1;
      if (donors.length > 0) {
        let bestErr = 1e18;
        const probes = Math.min(donors.length, 76);
        const stride = Math.max(1, Math.floor(donors.length / probes));
        const startOff = Math.abs(Math.floor(rand() * stride));
        for (let di = startOff; di < donors.length; di += stride) {
          const cIdx = donors[di];
          const cx = cIdx % w;
          const cy = (cIdx / w) | 0;
          let err = 0;
          for (let p = 0; p < kPts.length; p++) {
            const kp = kPts[p];
            const sIdx = (cy + kp.dy) * w + (cx + kp.dx);
            const dr = rgb[sIdx * 3] - kp.r;
            const dg = rgb[sIdx * 3 + 1] - kp.g;
            const db = rgb[sIdx * 3 + 2] - kp.b;
            err += (dr * dr + dg * dg + db * db) * kp.w;
          }
          if (cg) {
            const cr = rgb[cIdx * 3] - cg[0];
            const cgg = rgb[cIdx * 3 + 1] - cg[1];
            const cb = rgb[cIdx * 3 + 2] - cg[2];
            err += (cr * cr + cgg * cgg + cb * cb) * 1.4;
          }
          err += ((cx - f.x) ** 2 + (cy - f.y) ** 2) * 0.032;
          if (err < bestErr) {
            bestErr = err;
            bestDonor = cIdx;
          }
        }
        // Local 1px neighborhood refinement around best coarse-strided donor
        if (bestDonor >= 0 && dStep > 1) {
          const bx = bestDonor % w, by = (bestDonor / w) | 0;
          for (let oy = -2; oy <= 2; oy++) {
            for (let ox = -2; ox <= 2; ox++) {
              const cx = bx + ox, cy = by + oy;
              if (cx < 3 || cx >= w - 3 || cy < 3 || cy >= h - 3) continue;
              if (hole[cy * w + cx]) continue;
              let err = 0, clean = true;
              for (let p = 0; p < kPts.length; p++) {
                const kp = kPts[p];
                const sy = cy + kp.dy, sx = cx + kp.dx;
                if (hole[sy * w + sx]) { clean = false; break; }
                const sIdx = sy * w + sx;
                const dr = rgb[sIdx * 3] - kp.r;
                const dg = rgb[sIdx * 3 + 1] - kp.g;
                const db = rgb[sIdx * 3 + 2] - kp.b;
                err += (dr * dr + dg * dg + db * db) * kp.w;
              }
              if (clean) {
                err += ((cx - f.x) ** 2 + (cy - f.y) ** 2) * 0.032;
                if (err < bestErr) { bestErr = err; bestDonor = cy * w + cx; }
              }
            }
          }
        }
      }

      if (bestDonor >= 0) {
        const dx = bestDonor % w;
        const dy = (bestDonor / w) | 0;
        let dAvgR = 0, dAvgG = 0, dAvgB = 0;
        for (const kp of kPts) {
          const sIdx = (dy + kp.dy) * w + (dx + kp.dx);
          dAvgR += rgb[sIdx * 3] * kp.w;
          dAvgG += rgb[sIdx * 3 + 1] * kp.w;
          dAvgB += rgb[sIdx * 3 + 2] * kp.w;
        }
        dAvgR /= wSum; dAvgG /= wSum; dAvgB /= wSum;
        let cr = rgb[bestDonor * 3] + (avgR - dAvgR) * 0.62;
        let cg2 = rgb[bestDonor * 3 + 1] + (avgG - dAvgG) * 0.62;
        let cb = rgb[bestDonor * 3 + 2] + (avgB - dAvgB) * 0.62;
        if (cg) {
          cr = cr * 0.78 + cg[0] * 0.22;
          cg2 = cg2 * 0.78 + cg[1] * 0.22;
          cb = cb * 0.78 + cg[2] * 0.22;
        }
        tmp[f.idx * 3] = cl(cr, 0, 255);
        tmp[f.idx * 3 + 1] = cl(cg2, 0, 255);
        tmp[f.idx * 3 + 2] = cl(cb, 0, 255);
      } else {
        tmp[f.idx * 3] = avgR;
        tmp[f.idx * 3 + 1] = avgG;
        tmp[f.idx * 3 + 2] = avgB;
      }
      known[f.idx] = 1;
      conf[f.idx] = Math.max(0.2, kPts.length / 49);
      remaining--;
    }
  }

  // Poisson-guided boundary relaxation inside hole preserving synthesized high-frequency Laplacian
  const lapR = new Float32Array(n), lapG = new Float32Array(n), lapB = new Float32Array(n);
  for (let y = Math.max(1, minY); y <= Math.min(h - 2, maxY); y++) {
    for (let x = Math.max(1, minX); x <= Math.min(w - 2, maxX); x++) {
      const idx = y * w + x;
      if (!hole[idx]) continue;
      lapR[idx] = tmp[idx * 3] - 0.25 * (tmp[(idx - 1) * 3] + tmp[(idx + 1) * 3] + tmp[(idx - w) * 3] + tmp[(idx + w) * 3]);
      lapG[idx] = tmp[idx * 3 + 1] - 0.25 * (tmp[(idx - 1) * 3 + 1] + tmp[(idx + 1) * 3 + 1] + tmp[(idx - w) * 3 + 1] + tmp[(idx + w) * 3 + 1]);
      lapB[idx] = tmp[idx * 3 + 2] - 0.25 * (tmp[(idx - 1) * 3 + 2] + tmp[(idx + 1) * 3 + 2] + tmp[(idx - w) * 3 + 2] + tmp[(idx + w) * 3 + 2]);
    }
  }
  const relaxPasses = 10;
  for (let pass = 0; pass < relaxPasses; pass++) {
    for (let y = Math.max(1, minY); y <= Math.min(h - 2, maxY); y++) {
      for (let x = Math.max(1, minX); x <= Math.min(w - 2, maxX); x++) {
        const idx = y * w + x;
        if (!hole[idx]) continue;
        tmp[idx * 3] = cl(0.25 * (tmp[(idx - 1) * 3] + tmp[(idx + 1) * 3] + tmp[(idx - w) * 3] + tmp[(idx + w) * 3]) + lapR[idx] * 0.94, 0, 255);
        tmp[idx * 3 + 1] = cl(0.25 * (tmp[(idx - 1) * 3 + 1] + tmp[(idx + 1) * 3 + 1] + tmp[(idx - w) * 3 + 1] + tmp[(idx + w) * 3 + 1]) + lapG[idx] * 0.94, 0, 255);
        tmp[idx * 3 + 2] = cl(0.25 * (tmp[(idx - 1) * 3 + 2] + tmp[(idx + 1) * 3 + 2] + tmp[(idx - w) * 3 + 2] + tmp[(idx + w) * 3 + 2]) + lapB[idx] * 0.94, 0, 255);
      }
    }
  }

  for (let y = Math.max(0, minY); y <= Math.min(h - 1, maxY); y++) {
    for (let x = Math.max(0, minX); x <= Math.min(w - 1, maxX); x++) {
      const idx = y * w + x;
      if (!hole[idx]) continue;
      const gNoise = rand() * grainAmp;
      out[idx * 3] = Math.max(0, Math.min(255, Math.round(tmp[idx * 3] + gNoise)));
      out[idx * 3 + 1] = Math.max(0, Math.min(255, Math.round(tmp[idx * 3 + 1] + gNoise)));
      out[idx * 3 + 2] = Math.max(0, Math.min(255, Math.round(tmp[idx * 3 + 2] + gNoise)));
    }
  }
  return out;
}

function builtInInpaint(rgb: Buffer, hole: Uint8Array, w: number, h: number, seed: number): Buffer {
  return smartObjectErase(rgb, hole, w, h, seed, 'object');
}

function builtInSceneEdit(rgb: Buffer, w: number, h: number, action: string, prompt: string): { rgb: Buffer; label: string } {
  const out = Buffer.from(rgb);
  const p = (prompt || '').toLowerCase();
  // Helper: local edge strength + high-frequency micro-detail preservation so generated backdrops/skies don't flatten micro-contrast
  const edgeAndDetail = (x: number, y: number) => {
    const k = (y * w + x) * 3;
    const xl = Math.max(0, x - 1), xr = Math.min(w - 1, x + 1);
    const yu = Math.max(0, y - 1), yd = Math.min(h - 1, y + 1);
    const kl = (y * w + xl) * 3, kr = (y * w + xr) * 3;
    const ku = (yu * w + x) * 3, kd = (yd * w + x) * 3;
    const lC = 0.2126 * rgb[k] + 0.7152 * rgb[k + 1] + 0.0722 * rgb[k + 2];
    const lL = 0.2126 * rgb[kl] + 0.7152 * rgb[kl + 1] + 0.0722 * rgb[kl + 2];
    const lR = 0.2126 * rgb[kr] + 0.7152 * rgb[kr + 1] + 0.0722 * rgb[kr + 2];
    const lU = 0.2126 * rgb[ku] + 0.7152 * rgb[ku + 1] + 0.0722 * rgb[ku + 2];
    const lD = 0.2126 * rgb[kd] + 0.7152 * rgb[kd + 1] + 0.0722 * rgb[kd + 2];
    const grad = (Math.abs(lR - lL) + Math.abs(lD - lU)) / 255;
    const avgR = (rgb[kl] + rgb[kr] + rgb[ku] + rgb[kd]) * 0.25;
    const avgG = (rgb[kl + 1] + rgb[kr + 1] + rgb[ku + 1] + rgb[kd + 1]) * 0.25;
    const avgB = (rgb[kl + 2] + rgb[kr + 2] + rgb[ku + 2] + rgb[kd + 2]) * 0.25;
    return {
      edgeProt: cl(grad * 2.4, 0, 0.75),
      hfR: (rgb[k] - avgR) * 0.55,
      hfG: (rgb[k + 1] - avgG) * 0.55,
      hfB: (rgb[k + 2] - avgB) * 0.55,
    };
  };

  if (action === 'change_sky') {
    const isSunset = /sunset|gold|warm|orange|amber|dusk/.test(p);
    const isNight = /night|star|dark|moon|midnight|twilight/.test(p);
    const isDramatic = /storm|dramatic|moody|cloud/.test(p);
    const skyTop: [number, number, number] = isNight ? [14, 24, 58] : isSunset ? [232, 108, 72] : isDramatic ? [54, 72, 102] : [48, 128, 224];
    const skyHor: [number, number, number] = isNight ? [38, 56, 98] : isSunset ? [252, 198, 118] : isDramatic ? [148, 162, 184] : [178, 218, 250];
    for (let y = 0; y < h; y++) {
      const yn = y / Math.max(1, h - 1);
      if (yn > 0.56) break;
      const horizonFade = cl(1 - (yn - 0.28) / 0.28, 0, 1);
      const tGrad = cl(yn / 0.48, 0, 1);
      const sr = skyTop[0] * (1 - tGrad) + skyHor[0] * tGrad;
      const sg = skyTop[1] * (1 - tGrad) + skyHor[1] * tGrad;
      const sb = skyTop[2] * (1 - tGrad) + skyHor[2] * tGrad;
      for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 3;
        const r = out[k], g = out[k + 1], b = out[k + 2];
        const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const { edgeProt, hfR, hfG, hfB } = edgeAndDetail(x, y);
        const skyMask = cl((luma - 0.16) * 1.45, 0.18, 0.86) * horizonFade * (1 - edgeProt * 0.55);
        const cloud = Math.sin((x / w) * 9.5 + (y / h) * 6.0) * Math.cos((x / w) * 4.2 - (y / h) * 3.1) * 14;
        out[k] = cl(Math.round(r * (1 - skyMask) + (sr + cloud) * skyMask + hfR * 0.65), 0, 255);
        out[k + 1] = cl(Math.round(g * (1 - skyMask) + (sg + cloud) * skyMask + hfG * 0.65), 0, 255);
        out[k + 2] = cl(Math.round(b * (1 - skyMask) + (sb + cloud * 0.8) * skyMask + hfB * 0.65), 0, 255);
      }
    }
    return { rgb: out, label: 'built-in sky replacement (edge-aware)' };
  }
  if (action === 'relight') {
    const fromRight = /right/.test(p);
    const isCool = /cool|blue|moon|neon|studio/.test(p);
    const lx = fromRight ? 0.82 : 0.18;
    const ly = 0.24;
    for (let y = 0; y < h; y++) {
      const yn = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x++) {
        const xn = x / Math.max(1, w - 1);
        const dist = Math.hypot(xn - lx, (yn - ly) * 0.9);
        const keyBoost = cl(1.18 - dist * 0.95, -0.14, 0.28);
        const { hfR, hfG, hfB } = edgeAndDetail(x, y);
        const k = (y * w + x) * 3;
        const rMul = 1 + keyBoost + (isCool ? -0.04 : 0.06) * Math.max(0, keyBoost);
        const gMul = 1 + keyBoost * 0.96;
        const bMul = 1 + keyBoost + (isCool ? 0.09 : -0.05) * Math.max(0, keyBoost);
        out[k] = cl(Math.round(rgb[k] * rMul + keyBoost * 12 + hfR * 0.5), 0, 255);
        out[k + 1] = cl(Math.round(rgb[k + 1] * gMul + keyBoost * 10 + hfG * 0.5), 0, 255);
        out[k + 2] = cl(Math.round(rgb[k + 2] * bMul + keyBoost * 8 + hfB * 0.5), 0, 255);
      }
    }
    return { rgb: out, label: 'built-in directional relight (detail-preserved)' };
  }
  if (action === 'extend_canvas') {
    const padX = Math.max(8, Math.round(w * 0.08));
    const padY = Math.max(8, Math.round(h * 0.08));
    const innerW = Math.max(16, w - 2 * padX);
    const innerH = Math.max(16, h - 2 * padY);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = (x - padX) / innerW;
        const v = (y - padY) / innerH;
        // Reflect coordinates smoothly across edges so borders seamlessly outpaint
        const rx = u < 0 ? -u : u > 1 ? 2 - u : u;
        const ry = v < 0 ? -v : v > 1 ? 2 - v : v;
        const sx = cl(Math.round(rx * (w - 1)), 0, w - 1);
        const sy = cl(Math.round(ry * (h - 1)), 0, h - 1);
        const sk = (sy * w + sx) * 3;
        const dk = (y * w + x) * 3;
        const inMargin = u < 0 || u > 1 || v < 0 || v > 1;
        if (inMargin) {
          // Ambient blend + preserve mirrored texture gradients along extended margin
          out[dk] = cl(Math.round(rgb[sk] * 0.96 + 5), 0, 255);
          out[dk + 1] = cl(Math.round(rgb[sk + 1] * 0.96 + 5), 0, 255);
          out[dk + 2] = cl(Math.round(rgb[sk + 2] * 0.96 + 7), 0, 255);
        } else {
          out[dk] = rgb[sk];
          out[dk + 1] = rgb[sk + 1];
          out[dk + 2] = rgb[sk + 2];
        }
      }
    }
    return { rgb: out, label: 'built-in canvas outpaint' };
  }
  // replace_background default: protect center subject ellipse + high-gradient edges and blend studio/scene backdrop
  const isNature = /forest|pine|tree|green|mountain|nature|alpine/.test(p);
  const isWarm = /sunset|studio|warm|gold|sand|beige/.test(p);
  const bgTop: [number, number, number] = isNature ? [28, 68, 52] : isWarm ? [142, 92, 62] : [36, 48, 72];
  const bgBot: [number, number, number] = isNature ? [76, 118, 92] : isWarm ? [196, 148, 108] : [78, 96, 128];
  for (let y = 0; y < h; y++) {
    const yn = y / Math.max(1, h - 1);
    const br = bgTop[0] * (1 - yn) + bgBot[0] * yn;
    const bg = bgTop[1] * (1 - yn) + bgBot[1] * yn;
    const bb = bgTop[2] * (1 - yn) + bgBot[2] * yn;
    for (let x = 0; x < w; x++) {
      const xn = x / Math.max(1, w - 1);
      const rad = Math.hypot((xn - 0.5) / 0.34, (yn - 0.48) / 0.42);
      const { edgeProt, hfR, hfG, hfB } = edgeAndDetail(x, y);
      const bgWeight = cl((rad - 0.55) / 0.65, 0, 0.85) * (1 - edgeProt * 0.45);
      const k = (y * w + x) * 3;
      out[k] = cl(Math.round(rgb[k] * (1 - bgWeight) + br * bgWeight + hfR * 0.5), 0, 255);
      out[k + 1] = cl(Math.round(rgb[k + 1] * (1 - bgWeight) + bg * bgWeight + hfG * 0.5), 0, 255);
      out[k + 2] = cl(Math.round(rgb[k + 2] * (1 - bgWeight) + bb * bgWeight + hfB * 0.5), 0, 255);
    }
  }
  return { rgb: out, label: 'built-in backdrop replacement (edge-aware)' };
}

function rgbToLabApprox(r: number, g: number, b: number): [number, number, number] {
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 2.55;
  const a = (r - g) * 0.5 + 128;
  const bb = (0.5 * (r + g) - b) * 0.5 + 128;
  return [l, a, bb];
}

function buildPointClickMask(rgb: Buffer, w: number, h: number, nx: number, ny: number): Uint8Array {
  const sw = Math.min(240, w);
  const sh = Math.max(16, Math.round((h / Math.max(1, w)) * sw));
  const sx = new Uint8Array(sw * sh * 3);
  for (let y = 0; y < sh; y++) {
    const sy = Math.min(h - 1, Math.floor((y / sh) * h));
    for (let x = 0; x < sw; x++) {
      const ix = Math.min(w - 1, Math.floor((x / sw) * w));
      const si = (sy * w + ix) * 3;
      const di = (y * sw + x) * 3;
      sx[di] = rgb[si];
      sx[di + 1] = rgb[si + 1];
      sx[di + 2] = rgb[si + 2];
    }
  }
  const cx = Math.max(0, Math.min(sw - 1, Math.round(nx * (sw - 1))));
  const cy = Math.max(0, Math.min(sh - 1, Math.round(ny * (sh - 1))));
  let sL = 0, sA = 0, sB = 0, sc = 0;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const xx = cx + dx, yy = cy + dy;
      if (xx < 0 || xx >= sw || yy < 0 || yy >= sh) continue;
      const k = (yy * sw + xx) * 3;
      const [L, A, B] = rgbToLabApprox(sx[k], sx[k + 1], sx[k + 2]);
      sL += L; sA += A; sB += B; sc++;
    }
  }
  sL /= sc; sA /= sc; sB /= sc;

  const vis = new Uint8Array(sw * sh);
  const alpha = new Uint8Array(sw * sh);
  const q: number[] = [cy * sw + cx];
  vis[cy * sw + cx] = 1;
  alpha[cy * sw + cx] = 255;

  const maxPix = Math.round(sw * sh * 0.62);
  let head = 0;
  let picked = 0;
  while (head < q.length && picked < maxPix) {
    const idx = q[head++];
    const px = idx % sw;
    const py = (idx / sw) | 0;
    const pk = idx * 3;
    const [pL, pA, pB] = rgbToLabApprox(sx[pk], sx[pk + 1], sx[pk + 2]);

    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x2 = px + dx, y2 = py + dy;
      if (x2 < 0 || x2 >= sw || y2 < 0 || y2 >= sh) continue;
      const nIdx = y2 * sw + x2;
      if (vis[nIdx]) continue;
      vis[nIdx] = 1;
      const nk = nIdx * 3;
      const [nL, nA, nB] = rgbToLabApprox(sx[nk], sx[nk + 1], sx[nk + 2]);
      const dSeed = Math.hypot((nL - sL) * 0.9, (nA - sA) * 1.45, (nB - sB) * 1.45);
      const dEdge = Math.hypot((nL - pL) * 0.9, (nA - pA) * 1.3, (nB - pB) * 1.3);
      const dist = Math.hypot((x2 - cx) / sw, (y2 - cy) / sh);
      if (dSeed < 26 + dist * 6 && dEdge < 14) {
        alpha[nIdx] = 255;
        q.push(nIdx);
        picked++;
      } else if (dSeed < 34 && dEdge < 20) {
        alpha[nIdx] = 128;
      }
    }
  }
  return alpha;
}

function buildLassoObjectMask(rgb: Buffer, w: number, h: number, pts: [number, number][]): Uint8Array {
  const sw = Math.min(240, w);
  const sh = Math.max(16, Math.round((h / Math.max(1, w)) * sw));
  const poly = pts.map(([px, py]) => [cl(px, 0, 1) * (sw - 1), cl(py, 0, 1) * (sh - 1)] as [number, number]);
  const inside = new Uint8Array(sw * sh);
  if (poly.length < 3) return inside;

  let minX = sw - 1, maxX = 0, minY = sh - 1, maxY = 0;
  for (const [px, py] of poly) {
    if (px < minX) minX = Math.max(0, Math.floor(px));
    if (px > maxX) maxX = Math.min(sw - 1, Math.ceil(px));
    if (py < minY) minY = Math.max(0, Math.floor(py));
    if (py > maxY) maxY = Math.min(sh - 1, Math.ceil(py));
  }
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const rx = Math.max(2, (maxX - minX) / 2), ry = Math.max(2, (maxY - minY) / 2);

  // Even-odd point-in-polygon rasterization
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      let pip = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0], yi = poly[i][1];
        const xj = poly[j][0], yj = poly[j][1];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi) pip = !pip;
      }
      if (pip) inside[y * sw + x] = 255;
    }
  }

  // Color-model refinement (foreground core vs background exterior ring) so loose circles snap to object silhouettes
  const sx = new Uint8Array(sw * sh * 3);
  for (let y = 0; y < sh; y++) {
    const sy = Math.min(h - 1, Math.floor((y / sh) * h));
    for (let x = 0; x < sw; x++) {
      const ix = Math.min(w - 1, Math.floor((x / sw) * w));
      const si = (sy * w + ix) * 3, di = (y * sw + x) * 3;
      sx[di] = rgb[si]; sx[di + 1] = rgb[si + 1]; sx[di + 2] = rgb[si + 2];
    }
  }
  let fgL = 0, fgA = 0, fgB = 0, fgN = 0;
  let bgL = 0, bgA = 0, bgB = 0, bgN = 0;
  for (let y = Math.max(0, minY - 10); y <= Math.min(sh - 1, maxY + 10); y++) {
    for (let x = Math.max(0, minX - 10); x <= Math.min(sw - 1, maxX + 10); x++) {
      const k = (y * sw + x) * 3;
      const [L, A, B] = rgbToLabApprox(sx[k], sx[k + 1], sx[k + 2]);
      if (inside[y * sw + x]) {
        const rd = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (rd < 0.62) { fgL += L; fgA += A; fgB += B; fgN++; }
      } else {
        bgL += L; bgA += A; bgB += B; bgN++;
      }
    }
  }
  if (fgN < 8 || bgN < 12) return inside;
  fgL /= fgN; fgA /= fgN; fgB /= fgN;
  bgL /= bgN; bgA /= bgN; bgB /= bgN;
  const sep = Math.hypot(fgL - bgL, fgA - bgA, fgB - bgB);
  if (sep < 12) return inside; // Ambiguous contrast -> preserve explicit user polygon cleanly

  const refined = new Uint8Array(sw * sh);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const i = y * sw + x;
      if (!inside[i]) continue;
      const k = i * 3;
      const [L, A, B] = rgbToLabApprox(sx[k], sx[k + 1], sx[k + 2]);
      const dFg = Math.hypot((L - fgL) * 0.85, (A - fgA) * 1.25, (B - fgB) * 1.25);
      const dBg = Math.hypot((L - bgL) * 0.85, (A - bgA) * 1.25, (B - bgB) * 1.25);
      const rd = Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (rd < 0.35 || dFg <= dBg * 1.18) refined[i] = 255;
    }
  }
  return refined;
}

export function autoDetectSamsungMask(rgb: Buffer, w: number, h: number, mode: 'shadows' | 'reflections'): Uint8Array {
  const n = w * h;
  const out = new Uint8Array(n);
  if (mode === 'reflections') {
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      const r = rgb[k] / 255, g = rgb[k + 1] / 255, b = rgb[k + 2] / 255;
      const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
      const sat = mx > 0 ? (mx - mn) / mx : 0;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (mn > 0.28 && sat < 0.32 && l > 0.38) {
        out[i] = Math.round(cl((l - 0.32) * 2.2 * (1 - sat * 2.1), 0, 1) * 255);
      }
    }
    return out;
  }

  // Dual-scale local mean luminance filter so both thin and broad cast shadows detect cleanly
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = i * 3;
    L[i] = 0.2126 * rgb[k] + 0.7152 * rgb[k + 1] + 0.0722 * rgb[k + 2];
  }
  const boxMeanL = (rad: number): Float32Array => {
    const tmp = new Float32Array(n);
    const outEnv = new Float32Array(n);
    const kw = 2 * rad + 1;
    for (let y = 0; y < h; y++) {
      const b = y * w;
      let sum = 0;
      for (let x = -rad; x <= rad; x++) sum += L[b + cl(x, 0, w - 1)];
      for (let x = 0; x < w; x++) {
        tmp[b + x] = sum / kw;
        sum += L[b + cl(x + rad + 1, 0, w - 1)] - L[b + cl(x - rad, 0, w - 1)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -rad; y <= rad; y++) sum += tmp[cl(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) {
        outEnv[y * w + x] = sum / kw;
        sum += tmp[cl(y + rad + 1, 0, h - 1) * w + x] - tmp[cl(y - rad, 0, h - 1) * w + x];
      }
    }
    return outEnv;
  };
  const envMed = boxMeanL(Math.max(8, Math.round(Math.min(w, h) * 0.06)));
  const envBroad = boxMeanL(Math.max(20, Math.round(Math.min(w, h) * 0.18)));

  for (let i = 0; i < n; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    const refEnv = Math.max(envMed[i], envBroad[i]);
    const ratio = refEnv > 18 ? L[i] / refEnv : 1;
    const coolBias = (b - (r + g) * 0.5) / 255;
    if (ratio < 0.72 && L[i] > 6 && L[i] < 135 && refEnv - L[i] > 16) {
      const str = cl((0.76 - ratio) * 3.1 + Math.max(0, coolBias) * 1.4, 0, 1);
      if (str > 0.18) out[i] = Math.round(str * 255);
    }
  }
  return out;
}

async function applyPreviousErasesToRgb(
  rgb: Buffer,
  width: number,
  height: number,
  previousErases: any[],
): Promise<void> {
  if (!Array.isArray(previousErases) || !previousErases.length) return;
  for (const item of previousErases.slice(-16)) {
    const du = String(item?.patchDataUrl || item?.patchPngDataUrl || '');
    if (!du.startsWith('data:image/png;base64,')) continue;
    const bx = Math.max(0, Math.min(width - 1, Math.round(Number(item.x || 0) * width)));
    const by = Math.max(0, Math.min(height - 1, Math.round(Number(item.y || 0) * height)));
    const bw = Math.max(1, Math.min(width - bx, Math.round(Number(item.w || 0) * width)));
    const bh = Math.max(1, Math.min(height - by, Math.round(Number(item.h || 0) * height)));
    const pBuf = Buffer.from(du.split(',')[1], 'base64');
    const { data } = await sharp(pBuf).resize(bw, bh, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const si = (y * bw + x) * 4;
        const a = data[si + 3] / 255;
        if (a <= 0.003) continue;
        const di = ((by + y) * width + (bx + x)) * 3;
        rgb[di] = Math.round(rgb[di] * (1 - a) + data[si] * a);
        rgb[di + 1] = Math.round(rgb[di + 1] * (1 - a) + data[si + 1] * a);
        rgb[di + 2] = Math.round(rgb[di + 2] * (1 - a) + data[si + 2] * a);
      }
    }
  }
}

async function rasterizeMaskToHole(
  o: Record<string, any>,
  width: number,
  height: number,
): Promise<{ hole: Uint8Array; alphaRaw: Uint8Array; hasMask: boolean }> {
  const hole = new Uint8Array(width * height);
  const alphaRaw = new Uint8Array(width * height);
  let hasMask = false;

  const maskDataUrl = String(o.maskPngDataUrl || o.maskDataUrl || '').trim();
  if (maskDataUrl && maskDataUrl.includes(',')) {
    const mbuf = Buffer.from(maskDataUrl.split(',')[1], 'base64');
    const { data: rgba } = await sharp(mbuf, { failOn: 'none' })
      .resize(width, height, { fit: 'fill' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (let i = 0; i < hole.length; i++) {
      const p = i * 4;
      const lum = Math.round(0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2]);
      const a = rgba[p + 3];
      // Support BOTH transparent-background painted masks AND opaque white-on-black binary masks
      const val = a < 250 ? a : lum;
      alphaRaw[i] = val;
      if (val > 28) {
        hole[i] = 1;
        hasMask = true;
      }
    }
  }

  // Fallback to polygon points (lasso) or normalized bounding box when provided
  if (!hasMask && Array.isArray(o.lassoPoints) && o.lassoPoints.length >= 3) {
    const pts = o.lassoPoints
      .map((pt: any) => ({ x: cl(pt?.x ?? 0, 0, 1) * width, y: cl(pt?.y ?? 0, 0, 1) * height }))
      .filter((pt: any) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
    if (pts.length >= 3) {
      let minX = width, maxX = 0, minY = height, maxY = 0;
      for (const pt of pts) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      const x0 = Math.max(0, Math.floor(minX)), x1 = Math.min(width - 1, Math.ceil(maxX));
      const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(height - 1, Math.ceil(maxY));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const xi = pts[i].x, yi = pts[i].y;
            const xj = pts[j].x, yj = pts[j].y;
            const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-6) + xi;
            if (intersect) inside = !inside;
          }
          if (inside) {
            const idx = y * width + x;
            hole[idx] = 1;
            alphaRaw[idx] = 255;
            hasMask = true;
          }
        }
      }
    }
  }

  const b = o.box || o.bounds;
  if (!hasMask && b && typeof b === 'object' && Number(b.w) > 0 && Number(b.h) > 0) {
    const x0 = Math.max(0, Math.floor(cl(b.x ?? 0, 0, 1) * width));
    const y0 = Math.max(0, Math.floor(cl(b.y ?? 0, 0, 1) * height));
    const x1 = Math.min(width - 1, Math.ceil((cl(b.x ?? 0, 0, 1) + cl(b.w ?? 0, 0.01, 1)) * width));
    const y1 = Math.min(height - 1, Math.ceil((cl(b.y ?? 0, 0, 1) + cl(b.h ?? 0, 0.01, 1)) * height));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = y * width + x;
        hole[idx] = 1;
        alphaRaw[idx] = 255;
        hasMask = true;
      }
    }
  }

  return { hole, alphaRaw, hasMask };
}

async function buildBinaryMaskPngBuffer(hole: Uint8Array, width: number, height: number): Promise<Buffer> {
  const rgb = Buffer.allocUnsafe(width * height * 3);
  for (let i = 0; i < hole.length; i++) {
    const v = hole[i] ? 255 : 0;
    const k = i * 3;
    rgb[k] = v;
    rgb[k + 1] = v;
    rgb[k + 2] = v;
  }
  return sharp(rgb, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

async function buildOpenAiRgbaMaskPngBuffer(origRgb: Buffer, hole: Uint8Array, width: number, height: number, targetSize: number): Promise<Buffer> {
  const rgba = Buffer.allocUnsafe(width * height * 4);
  for (let i = 0; i < hole.length; i++) {
    const si = i * 3;
    const di = i * 4;
    rgba[di] = origRgb[si];
    rgba[di + 1] = origRgb[si + 1];
    rgba[di + 2] = origRgb[si + 2];
    rgba[di + 3] = hole[i] ? 0 : 255; // OpenAI Images Edits: alpha 0 = area to erase/edit
  }
  return sharp(rgba, { raw: { width, height, channels: 4 } })
    .resize(targetSize, targetSize, { fit: 'fill', kernel: 'nearest' })
    .png()
    .toBuffer();
}

function verifyRgbChanged(beforeRgb: Buffer, afterRgb: Buffer, hole?: Uint8Array): { changed: boolean; meanDelta: number } {
  const totalPx = Math.min(Math.floor(beforeRgb.length / 3), Math.floor(afterRgb.length / 3));
  if (!totalPx) return { changed: false, meanDelta: 0 };
  let sum = 0;
  let count = 0;
  const step = Math.max(1, Math.floor(totalPx / 24000));
  if (hole) {
    for (let i = 0; i < totalPx; i++) {
      if (!hole[i]) continue;
      const k = i * 3;
      sum += Math.abs(beforeRgb[k] - afterRgb[k]) + Math.abs(beforeRgb[k + 1] - afterRgb[k + 1]) + Math.abs(beforeRgb[k + 2] - afterRgb[k + 2]);
      count += 3;
    }
  }
  if (!count) {
    for (let i = 0; i < totalPx; i += step) {
      const k = i * 3;
      sum += Math.abs(beforeRgb[k] - afterRgb[k]) + Math.abs(beforeRgb[k + 1] - afterRgb[k + 1]) + Math.abs(beforeRgb[k + 2] - afterRgb[k + 2]);
      count += 3;
    }
  }
  const meanDelta = count ? sum / count : 0;
  return { changed: meanDelta >= 1.15, meanDelta };
}

function computeNearestAspectRatio(w: number, h: number): string {
  const r = w / Math.max(1, h);
  const candidates: Array<[string, number]> = [
    ['1:1', 1],
    ['4:3', 4 / 3],
    ['3:4', 3 / 4],
    ['16:9', 16 / 9],
    ['9:16', 9 / 16],
  ];
  let best = '1:1';
  let bestDiff = Infinity;
  for (const [label, val] of candidates) {
    const d = Math.abs(r - val);
    if (d < bestDiff) {
      bestDiff = d;
      best = label;
    }
  }
  return best;
}

class AiEngineError extends Error {
  status: number;
  code: string;
  requiredEngine: string;
  constructor(message: string, status: number, code: string, requiredEngine: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.requiredEngine = requiredEngine;
  }
}

export async function runAiImageEditProvider(opts: {
  engine: 'gemini' | 'openai' | 'local';
  apiKey?: string;
  cloudOptIn?: boolean;
  localEndpoint?: string;
  localModel?: string;
  origRgb: Buffer;
  width: number;
  height: number;
  hole?: Uint8Array;
  prompt: string;
  action?: string;
}): Promise<{ rgb: Buffer; modelUsed: string; meanDelta: number }> {
  const { engine, origRgb, width, height, hole, prompt, action } = opts;
  const hasHole = Boolean(hole && hole.some((v) => v > 0));
  const maskBinaryPng = hasHole && hole ? await buildBinaryMaskPngBuffer(hole, width, height) : null;

  if (engine === 'gemini') {
    if (!opts.cloudOptIn) {
      throw new AiEngineError(
        'Gemini API image editing requires Cloud AI Opt-in in AI Settings.',
        400,
        'needsOptIn',
        'Gemini API',
      );
    }
    const key = resolveGeminiApiKey({ apiKey: opts.apiKey });
    if (!key) {
      throw new AiEngineError(
        'Missing Gemini API Key. Open AI Settings to add your key, or switch to Built-in (Offline).',
        400,
        'needsApiKey',
        'Gemini API',
      );
    }
    const ai = createGenAiClient(key);
    const srcJpg = await sharp(origRgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 92 }).toBuffer();
    const parts: any[] = [{ inlineData: { mimeType: 'image/jpeg', data: srcJpg.toString('base64') } }];
    if (maskBinaryPng) {
      parts.push({ inlineData: { mimeType: 'image/png', data: maskBinaryPng.toString('base64') } });
    }
    const textInstruction = maskBinaryPng
      ? `You are a master photographic retoucher. Image 1 is the original photo. Image 2 is a binary white-on-black mask PNG where WHITE (#FFFFFF) is the exact region to edit/inpaint and BLACK (#000000) must stay pixel-accurate. Task (${action || 'edit'}): ${prompt}. Fill/edit ONLY the WHITE masked region cleanly, matching surrounding textures, lighting, depth of field, colors, and grain seamlessly. Do NOT return the unedited original.`
      : `Edit the provided photograph faithfully according to this request (${action || 'image_edit'}): ${prompt}. Match realistic lighting, photographic detail, and framing cleanly without returning an unedited copy.`;
    parts.push({ text: textInstruction });

    const aspectRatio = computeNearestAspectRatio(width, height);
    let imgDataB64 = '';
    let usedModel: string = GEMINI_IMAGE_FALLBACK_MODELS[0];
    let lastErr: any = null;
    for (const candidate of GEMINI_IMAGE_FALLBACK_MODELS) {
      try {
        const resp = await ai.models.generateContent({
          model: candidate,
          contents: [{ role: 'user', parts }],
          config: { imageConfig: { aspectRatio, imageSize: '1K' } } as any,
        });
        const respParts = resp.candidates?.[0]?.content?.parts || [];
        const imgPart = respParts.find((p: any) => p.inlineData?.data);
        if (imgPart?.inlineData?.data) {
          imgDataB64 = imgPart.inlineData.data;
          usedModel = candidate;
          break;
        }
        const txt = respParts.filter((p: any) => p.text).map((p: any) => p.text).join(' ');
        lastErr = new Error(txt || `${candidate} returned no edited image.`);
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message || err).toLowerCase();
        if (msg.includes('api key') || msg.includes('api_key') || msg.includes('401') || msg.includes('permission')) {
          throw new AiEngineError(`Gemini API authentication failed: ${err?.message || err}`, 403, 'needsApiKey', 'Gemini API');
        }
      }
    }
    if (!imgDataB64) {
      throw new AiEngineError(String(lastErr?.message || 'Gemini returned no edited image.'), 502, 'aiFailed', 'Gemini API');
    }
    const outBuf = Buffer.from(imgDataB64, 'base64');
    const outRgb = await sharp(outBuf, { failOn: 'none' }).resize(width, height, { fit: 'fill' }).removeAlpha().toColorspace('srgb').raw().toBuffer();
    const diff = verifyRgbChanged(origRgb, outRgb, hole);
    if (!diff.changed) {
      throw new AiEngineError(
        `Gemini (${usedModel}) returned an unedited copy identical to the original photo (mean delta ${diff.meanDelta.toFixed(2)}).`,
        502,
        'uneditedCopy',
        'Gemini API',
      );
    }
    return { rgb: outRgb, modelUsed: usedModel, meanDelta: diff.meanDelta };
  }

  if (engine === 'openai') {
    if (!opts.cloudOptIn) {
      throw new AiEngineError(
        'ChatGPT / OpenAI image editing requires Cloud AI Opt-in in AI Settings.',
        400,
        'needsOptIn',
        'ChatGPT / OpenAI',
      );
    }
    const key = resolveOpenAiApiKey({ apiKey: opts.apiKey });
    if (!key) {
      throw new AiEngineError(
        'Missing OpenAI API Key. Enter your OpenAI key in AI Settings, or switch to Built-in (Offline).',
        400,
        'needsApiKey',
        'ChatGPT / OpenAI',
      );
    }
    const targetSq = 1024;
    const origPngSq = await sharp(origRgb, { raw: { width, height, channels: 3 } })
      .ensureAlpha()
      .resize(targetSq, targetSq, { fit: 'fill' })
      .png()
      .toBuffer();
    const maskRgbaSq = hasHole && hole
      ? await buildOpenAiRgbaMaskPngBuffer(origRgb, hole, width, height, targetSq)
      : null;

    let outB64 = '';
    let usedModel = 'gpt-image-1';
    let lastErr = '';
    for (const candidate of ['gpt-image-1', 'dall-e-2']) {
      const form = new FormData();
      form.append('model', candidate);
      form.append('prompt', prompt);
      form.append('size', '1024x1024');
      if (candidate === 'dall-e-2') form.append('response_format', 'b64_json');
      form.append('image', new Blob([new Uint8Array(origPngSq)], { type: 'image/png' }), 'image.png');
      if (maskRgbaSq) {
        form.append('mask', new Blob([new Uint8Array(maskRgbaSq)], { type: 'image/png' }), 'mask.png');
      }
      const resp = await fetch('https://api.openai.com/v1/images/edits', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}` },
        body: form,
      });
      const j: any = await resp.json().catch(() => ({}));
      if (resp.ok && j?.data?.[0]?.b64_json) {
        outB64 = j.data[0].b64_json;
        usedModel = candidate;
        break;
      }
      lastErr = j?.error?.message || `OpenAI HTTP ${resp.status}`;
      if (resp.status === 401 || resp.status === 403) {
        throw new AiEngineError(`OpenAI authentication failed: ${lastErr}`, 403, 'needsApiKey', 'ChatGPT / OpenAI');
      }
    }
    if (!outB64) {
      throw new AiEngineError(`OpenAI image edit failed: ${lastErr || 'No image returned.'}`, 502, 'aiFailed', 'ChatGPT / OpenAI');
    }
    const outBuf = Buffer.from(outB64, 'base64');
    const outRgb = await sharp(outBuf, { failOn: 'none' }).resize(width, height, { fit: 'fill' }).removeAlpha().toColorspace('srgb').raw().toBuffer();
    const diff = verifyRgbChanged(origRgb, outRgb, hole);
    if (!diff.changed) {
      throw new AiEngineError(
        `OpenAI (${usedModel}) returned an unedited copy identical to the original photo.`,
        502,
        'uneditedCopy',
        'ChatGPT / OpenAI',
      );
    }
    return { rgb: outRgb, modelUsed: usedModel, meanDelta: diff.meanDelta };
  }

  // Local AI endpoint (ComfyUI / Automatic1111 / Ollama vision-image bridge / custom REST endpoint)
  const epRaw = String(opts.localEndpoint || '').trim();
  const epCheck = validateLocalLlmEndpoint(epRaw);
  if (!epCheck.ok || !epCheck.url) {
    throw new AiEngineError(
      'Local AI server is not configured. Start your local AI server and enter its URL in AI Settings.',
      400,
      'needsLocalAi',
      'Local AI',
    );
  }
  const srcPng = await sharp(origRgb, { raw: { width, height, channels: 3 } }).png().toBuffer();
  let resp: globalThis.Response;
  try {
    resp = await fetch(epCheck.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: opts.localModel || 'local-image-edit',
        prompt,
        action: action || 'edit',
        image: `data:image/png;base64,${srcPng.toString('base64')}`,
        imageBase64: srcPng.toString('base64'),
        ...(maskBinaryPng ? { mask: `data:image/png;base64,${maskBinaryPng.toString('base64')}`, maskBase64: maskBinaryPng.toString('base64') } : {}),
      }),
    });
  } catch (err: any) {
    throw new AiEngineError(
      `Local AI server not reachable at ${epCheck.url} (${err?.message || err}). Ensure your local server is running.`,
      502,
      'needsLocalAi',
      'Local AI',
    );
  }
  const j: any = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new AiEngineError(j?.error || `Local AI server returned HTTP ${resp.status}.`, 502, 'needsLocalAi', 'Local AI');
  }
  const rawImg = String(j?.imageDataUrl || j?.image || j?.output || j?.images?.[0] || j?.data?.[0]?.b64_json || '').trim();
  if (!rawImg) {
    throw new AiEngineError(
      'Connected Local AI server did not return edited image pixels. Ensure your local endpoint supports image-to-image JSON responses.',
      502,
      'needsLocalAi',
      'Local AI',
    );
  }
  const b64Clean = rawImg.includes(',') ? rawImg.split(',')[1] : rawImg;
  const outRgb = await sharp(Buffer.from(b64Clean, 'base64'), { failOn: 'none' }).resize(width, height, { fit: 'fill' }).removeAlpha().toColorspace('srgb').raw().toBuffer();
  const diff = verifyRgbChanged(origRgb, outRgb, hole);
  if (!diff.changed) {
    throw new AiEngineError('Local AI endpoint returned an unedited copy of the original image.', 502, 'uneditedCopy', 'Local AI');
  }
  return { rgb: outRgb, modelUsed: opts.localModel || 'local-ai', meanDelta: diff.meanDelta };
}

function buildSemanticMaskSmall(rgb: Buffer, sw: number, sh: number, kind: string): Uint8Array {
  const n = sw * sh;
  const out = new Uint8Array(n);
  if (kind === 'sky' || kind === 'subject' || kind === 'background') {
    const res = buildSkyOrSubjectMask(rgb, sw, sh, kind as any);
    if (res) return res;
  }

  for (let y = 0; y < sh; y++) {
    const ny = y / Math.max(1, sh - 1);
    for (let x = 0; x < sw; x++) {
      const nx = x / Math.max(1, sw - 1);
      const i = y * sw + x;
      const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

      let w = 0;
      if (kind === 'skin') {
        if (cb >= 76 && cb <= 129 && cr >= 132 && cr <= 176 && r > g && r > b && mx > 50 && d > 10) w = 255;
      } else if (kind === 'eyes') {
        const inUpperCenter = ny > 0.14 && ny < 0.62 && nx > 0.22 && nx < 0.78;
        if (inUpperCenter && ((lum > 0.68 && d < 28) || (lum < 0.22 && d < 35))) w = 220;
      } else if (kind === 'hair') {
        const isSkin = cb >= 78 && cb <= 127 && cr >= 133 && cr <= 173 && r > g;
        const inHeadZone = ny < 0.68 && nx > 0.15 && nx < 0.85;
        if (inHeadZone && !isSkin && lum < 0.48) w = 220;
      } else if (kind === 'clothing') {
        const isSkin = cb >= 78 && cb <= 127 && cr >= 133 && cr <= 173 && r > g;
        const inTorsoZone = ny > 0.46 && nx > 0.12 && nx < 0.88;
        if (inTorsoZone && !isSkin) w = 230;
      } else if (kind === 'vegetation') {
        const isGreen = g >= r * 0.96 && g >= b * 1.06 && d > 14;
        const isAutumn = r > g * 1.04 && g > b * 1.15 && ny > 0.22 && d > 28;
        if (isGreen || isAutumn) w = 245;
      } else if (kind === 'water') {
        const gx = x > 0 && x < sw - 1 ? Math.abs(rgb[(i + 1) * 3] - rgb[(i - 1) * 3]) : 0;
        const gy = y > 0 && y < sh - 1 ? Math.abs(rgb[(i + sw) * 3] - rgb[(i - sw) * 3]) : 0;
        const horizRipples = gx < gy * 1.15 + 10;
        const isAquatic = (b >= r * 0.95 && g >= r * 0.9) || lum > 0.45;
        if (ny > 0.36 && horizRipples && isAquatic && d < 120) w = 225;
      } else if (kind === 'architecture') {
        const gx = x > 0 && x < sw - 1 ? Math.abs(rgb[(i + 1) * 3 + 1] - rgb[(i - 1) * 3 + 1]) : 0;
        const gy = y > 0 && y < sh - 1 ? Math.abs(rgb[(i + sw) * 3 + 1] - rgb[(i - sw) * 3 + 1]) : 0;
        if ((gx > 16 || gy > 16) && !(cb >= 78 && cb <= 127 && cr >= 133 && cr <= 173)) w = 235;
      }
      out[i] = w;
    }
  }
  return out;
}

export function registerAiRoutes(app: Express): void {
  app.post('/chat', async (req: Request, res: Response) => {
    const o = req.body || {};
    const msg = o.message;
    if (!msg || typeof msg !== 'string') {
      res.status(400).json({ error: 'message is required' });
      return;
    }
    const ctx = o.context || {};
    const be = String(o.backend || 'keyword');
    const low = msg.toLowerCase().trim();

    if (
      /\bundo\b/.test(low) ||
      low === 'revert that' ||
      /^\s*(reset(\s+all)?(\s+(edits|sliders|adjustments))?|start\s+over|clear\s+(all\s+)?edits)\s*[.!]*$/.test(low) ||
      /(same|apply).*(other|selected|rest|all)/.test(low)
    ) {
      const r = keywordEngine(msg, ctx);
      res.json({ backendUsed: be, intent: r.intent, calls: r.calls, rejected: [], reply: r.reply });
      return;
    }

    const ctxSummary = ctx?.mode === 'lib' || !ctx?.loaded
      ? `[Context: mode=${ctx?.mode || 'lib'}, photoLoaded=${Boolean(ctx?.loaded)}, libraryCount=${Array.isArray(ctx?.libraryPhotos) ? ctx.libraryPhotos.length : 0}${Array.isArray(ctx?.libraryPhotos) && ctx.libraryPhotos.length ? ', samplePhotos=' + JSON.stringify(ctx.libraryPhotos.slice(0, 20).map((p: any) => ({ id: p.id, filename: p.filename, flag: p.flag, rating: p.rating, sharp: p.sharp, soft: p.soft, keywords: p.keywords }))) : ''}] `
      : `[Context: mode=dev, photoLoaded=true] `;

    if (be === 'cloud' || be === 'gemini') {
      if (!o.cloudOptIn) {
        res.status(400).json({
          needsOptIn: true,
          error:
            'Cloud AI needs your one-tap permission to send a small (<=480px) preview to Gemini.',
        });
        return;
      }
      const key = resolveGeminiApiKey(o);
      if (!key) {
        const r = keywordEngine(msg, ctx);
        if (r.calls.length > 0 && ctx?.loaded) {
          res.json({
            backendUsed: 'keyword-fallback',
            intent: r.intent,
            calls: r.calls,
            rejected: [],
            reply: r.reply,
            needsApiKey: true,
            notice: 'No Gemini API key configured; applied with local keyword engine.',
          });
          return;
        }
        res.status(400).json({
          needsApiKey: true,
          error: 'No Gemini API key configured. Enter your key in AI Settings or Gemini Studio.',
        });
        return;
      }
      try {
        const ai = createGenAiClient(key);
        const primaryModel = String(o.cloudModel || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite').trim();
        const contents: any[] = [{ text: ctxSummary + msg }];
        const prev = String(o.previewDataUrl || '');
        if (prev.startsWith('data:image/')) {
          contents.unshift({
            inlineData: {
              mimeType: prev.slice(0, 30).includes('png') ? 'image/png' : 'image/jpeg',
              data: prev.split(',')[1],
            },
          });
        }
        const candidates = primaryModel === 'gemini-3.1-flash-lite'
          ? [primaryModel]
          : [primaryModel, 'gemini-3.1-flash-lite'];
        let resp: any = null;
        let usedModel = primaryModel;
        let lastErr: any = null;
        for (const candidate of candidates) {
          try {
            resp = await Promise.race([
              ai.models.generateContent({
                model: candidate,
                contents,
                config: {
                  systemInstruction: SYSTEM_PROMPT,
                  tools: [{ functionDeclarations: geminiToolDeclarations() as any }],
                },
              }),
              new Promise<any>((_, rej) => setTimeout(() => rej(new Error('503 Gemini chat timed out')), 12000)),
            ]);
            usedModel = candidate;
            break;
          } catch (err: any) {
            lastErr = err;
            const em = String(err?.message || err).toLowerCase();
            if (!em.includes('403') && !em.includes('404') && !em.includes('503') && !em.includes('429') && !em.includes('unavailable') && !em.includes('not found') && !em.includes('permission')) break;
          }
        }
        if (!resp) throw lastErr;

        const fcalls = (resp.functionCalls || []).map((fc: any) => ({ name: fc.name, args: fc.args || {} }));
        const { ok, bad } = validateToolCalls(fcalls);
        const hasSortTool = ok.some((c) => ['create_collection', 'add_keywords', 'flag_photos', 'filter_library'].includes(c.name));
        const textOut = String(resp.text || '').trim();
        res.json({
          backendUsed: 'gemini',
          modelUsed: usedModel,
          intent: ok.length ? (hasSortTool ? 'sort_preview' : 'tools') : (textOut ? 'answer' : 'clarify'),
          calls: ok,
          rejected: bad,
          reply: textOut || (ok.length ? 'Applied requested edits.' : 'How would you like me to adjust this photo?'),
        });
        return;
      } catch (err: any) {
        const msgStr = String(err?.message || err);
        const isKeyErr = /api key|api_key|401|403|permission/i.test(msgStr);
        res.status(isKeyErr ? 403 : 502).json({
          needsApiKey: isKeyErr,
          error: `Gemini error: ${msgStr}`,
        });
        return;
      }
    }

    if (be === 'openai') {
      if (!o.cloudOptIn) {
        res.status(400).json({
          needsOptIn: true,
          error: 'Cloud AI needs your one-tap permission to send a small (<=480px) preview to OpenAI.',
        });
        return;
      }
      const key = resolveOpenAiApiKey(o);
      if (!key) {
        res.status(400).json({
          needsApiKey: true,
          error: 'No OpenAI API key configured. Enter your OpenAI key in AI Settings.',
        });
        return;
      }
      try {
        const model = String(o.cloudModel || process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
        const content: any[] = [{ type: 'text', text: ctxSummary + msg }];
        const prev = String(o.previewDataUrl || '');
        if (prev.startsWith('data:image/')) {
          content.push({ type: 'image_url', image_url: { url: prev } });
        }
        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: SYSTEM_PROMPT },
              { role: 'user', content },
            ],
            tools: openAiToolDeclarations(),
            tool_choice: 'auto',
          }),
        });
        const j: any = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          const em = j?.error?.message || `HTTP ${resp.status}`;
          res.status(resp.status === 401 || resp.status === 403 ? 403 : 502).json({
            needsApiKey: resp.status === 401 || resp.status === 403,
            error: `OpenAI error: ${em}`,
          });
          return;
        }
        const m = j?.choices?.[0]?.message || {};
        const raw = (m.tool_calls || []).map((tc: any) => ({
          name: tc.function?.name,
          args:
            typeof tc.function?.arguments === 'string'
              ? JSON.parse(tc.function.arguments || '{}')
              : tc.function?.arguments || {},
        }));
        const { ok, bad } = validateToolCalls(raw);
        const hasSortTool = ok.some((c) => ['create_collection', 'add_keywords', 'flag_photos', 'filter_library'].includes(c.name));
        const textOut = String(m.content || '').trim();
        res.json({
          backendUsed: 'openai',
          modelUsed: model,
          intent: ok.length ? (hasSortTool ? 'sort_preview' : 'tools') : (textOut ? 'answer' : 'clarify'),
          calls: ok,
          rejected: bad,
          reply: textOut || (ok.length ? 'Applied edits via ChatGPT.' : 'Ready to help with your photo.'),
        });
        return;
      } catch (err: any) {
        res.status(502).json({ error: `OpenAI backend failed: ${err?.message || err}` });
        return;
      }
    }

    if (be === 'local') {
      const ep = String(o.localEndpoint || '').trim();
      const epCheck = validateLocalLlmEndpoint(ep);
      if (!epCheck.ok) {
        res.status(400).json({ error: epCheck.error });
        return;
      }
      try {
        const content: any[] = [{ type: 'text', text: ctxSummary + msg }];
        if (String(o.previewDataUrl || '').startsWith('data:image/')) {
          content.push({ type: 'image_url', image_url: { url: o.previewDataUrl } });
        }
        const resp = await fetch(epCheck.url!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: o.localModel || 'llama3.2-vision',
            messages: [
              { role: 'system', content: SYSTEM_PROMPT },
              { role: 'user', content },
            ],
            tools: openAiToolDeclarations(),
          }),
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const j: any = await resp.json();
        const m = j?.choices?.[0]?.message || {};
        const raw = (m.tool_calls || []).map((tc: any) => ({
          name: tc.function?.name,
          args:
            typeof tc.function?.arguments === 'string'
              ? JSON.parse(tc.function.arguments || '{}')
              : tc.function?.arguments || {},
        }));
        const { ok, bad } = validateToolCalls(raw);
        const textOut = String(m.content || '').trim();
        res.json({
          backendUsed: 'local',
          intent: ok.length ? 'tools' : (textOut ? 'answer' : 'clarify'),
          calls: ok,
          rejected: bad,
          reply: textOut || 'Applied edits from local model.',
        });
        return;
      } catch (err: any) {
        res.status(502).json({ error: `Local model error: ${err?.message || err}` });
        return;
      }
    }

    const r = keywordEngine(msg, ctx);
    res.json({ backendUsed: 'keyword', intent: r.intent, calls: r.calls, rejected: [], reply: r.reply });
  });

  app.post('/api/chat/critique', async (req: Request, res: Response) => {
    const o = req.body || {};
    const sc = o.score;
    const prov = String(o.provider || o.backend || 'keyword');
    const q = `Give a concise 1-2 sentence aesthetic photography critique. Automated pixel score is ${sc}/100. Do not invent measurements.`;
    const u = String(o.previewDataUrl || '');

    if (prov === 'openai' && o.cloudOptIn) {
      const oaiKey = resolveOpenAiApiKey(o);
      if (oaiKey) {
        try {
          const model = String(o.cloudModel || 'gpt-4o-mini').trim();
          const content: any[] = [{ type: 'text', text: q }];
          if (u.startsWith('data:image/')) content.push({ type: 'image_url', image_url: { url: u } });
          const r = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${oaiKey}` },
            body: JSON.stringify({ model, messages: [{ role: 'user', content }], max_tokens: 140 }),
          });
          const j: any = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
          res.json({ opinion: j?.choices?.[0]?.message?.content || `Pixel score ${sc}/100.`, isAiOpinion: true });
          return;
        } catch (err: any) {
          res.status(502).json({ error: `Critique failed: ${err?.message || err}`, isAiOpinion: true });
          return;
        }
      }
    }

    const key = resolveGeminiApiKey(o);
    if ((prov === 'cloud' || prov === 'gemini') && o.cloudOptIn && key) {
      try {
        const ai = createGenAiClient(key);
        const model = String(o.cloudModel || 'gemini-3.1-flash-lite').trim();
        const contents: any[] = u.startsWith('data:image/')
          ? [
              { inlineData: { mimeType: u.slice(0, 30).includes('png') ? 'image/png' : 'image/jpeg', data: u.split(',')[1] } },
              { text: q },
            ]
          : [{ text: q }];
        const resp = await ai.models.generateContent({ model, contents });
        res.json({ opinion: resp.text || `Pixel score ${sc}/100.`, isAiOpinion: true });
        return;
      } catch (err: any) {
        res.status(502).json({ error: `Critique failed: ${err?.message || err}`, isAiOpinion: true });
        return;
      }
    }
    res.json({
      opinion: `AI Opinion unavailable (cloud opt-in or vision model not active). Pixel measurement remains ${sc}/100.`,
      isAiOpinion: true,
    });
  });

  app.post('/api/chat/test', async (req: Request, res: Response) => {
    const o = req.body || {};
    const prov = String(o.provider || o.backend || 'local');
    const t0 = Date.now();
    try {
      if (prov === 'local') {
        const ep = String(o.localEndpoint || '').trim();
        const model = String(o.localModel || 'llama3.2-vision').trim();
        const epCheck = validateLocalLlmEndpoint(ep);
        if (!epCheck.ok) {
          res.status(400).json({ ok: false, error: epCheck.error });
          return;
        }
        const resp = await fetch(epCheck.url!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with OK' }], max_tokens: 8 }),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        res.json({ ok: true, provider: 'local', model, latencyMs: Date.now() - t0, message: 'Local endpoint responded.' });
        return;
      }
      if (prov === 'openai') {
        const key = resolveOpenAiApiKey(o);
        if (!key) {
          res.status(400).json({ ok: false, error: 'No OpenAI API key provided.' });
          return;
        }
        const model = String(o.cloudModel || 'gpt-4o-mini').trim();
        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with OK' }], max_tokens: 8 }),
        });
        const j: any = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(j?.error?.message || `HTTP ${resp.status}`);
        res.json({ ok: true, provider: 'openai', model, latencyMs: Date.now() - t0, message: 'OpenAI responded.' });
        return;
      }
      const key = resolveGeminiApiKey(o);
      if (!key) {
        res.status(400).json({ ok: false, error: `No API key provided for ${prov}.` });
        return;
      }
      const model = String(o.cloudModel || 'gemini-3.1-flash-lite').trim();
      const ai = createGenAiClient(key);
      await ai.models.generateContent({ model, contents: 'Reply with OK' });
      res.json({ ok: true, provider: prov, model, latencyMs: Date.now() - t0, message: 'Gemini responded.' });
    } catch (err: any) {
      res.status(502).json({ ok: false, error: String(err?.message || err) });
    }
  });

  app.get('/api/gen/status', (_req: Request, res: Response) => {
    res.json(hardwareStatus());
  });

  // ─── Real Local AI Model Download Manager (HTTPS streaming, HF Xet/CDN redirect safety, Range resume, SHA-256 verify) ───
  const ALLOWED_MODEL_HOSTS = new Set([
    'huggingface.co',
    'hf.co',
    'cdn.hf.co',
    'cdn-lfs.huggingface.co',
    'cdn-lfs-us-1.huggingface.co',
    'cdn-lfs-eu-1.huggingface.co',
    'cas-bridge.xethub.hf.co',
    'raw.githubusercontent.com',
    'github.com',
    'objects.githubusercontent.com',
    'release-assets.githubusercontent.com',
  ]);

  function isIpOrLocalHost(host: string): boolean {
    if (!host || host === 'localhost' || host.endsWith('.local')) return true;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
    if (host.includes(':') || host.startsWith('[')) return true;
    return false;
  }

  function isAllowedModelUrl(raw: string): boolean {
    try {
      const u = new URL(raw);
      if (u.protocol !== 'https:') return false;
      if (u.username || u.password) return false;
      if (u.port && u.port !== '443') return false;
      const host = u.hostname.toLowerCase();
      if (isIpOrLocalHost(host)) return false;
      if (ALLOWED_MODEL_HOSTS.has(host)) return true;
      return (
        host.endsWith('.huggingface.co') ||
        host.endsWith('.cdn.hf.co') ||
        host.endsWith('.xethub.hf.co') ||
        host.endsWith('.hf.co') ||
        host.endsWith('.githubusercontent.com')
      );
    } catch {
      return false;
    }
  }

  function formatShortUrl(raw: string): string {
    try {
      const u = new URL(raw);
      const cleanPath = u.pathname.length > 48 ? u.pathname.slice(0, 44) + '...' : u.pathname;
      return `${u.origin}${cleanPath}`;
    } catch {
      const s = String(raw || '');
      return s.length > 80 ? s.slice(0, 76) + '...' : s;
    }
  }

  function safeModelDest(fileName: string): string | null {
    const clean = path.basename(String(fileName || '').trim());
    if (!clean || clean === '.' || clean === '..' || !/^[a-zA-Z0-9._-]+$/.test(clean)) return null;
    const base = path.resolve(MODELS_DIR);
    const full = path.resolve(base, clean);
    if (!full.startsWith(base + path.sep)) return null;
    return full;
  }

  function getFreeDiskMb(dir: string): number | null {
    try {
      const statFn = (fs as any).statfsSync;
      if (typeof statFn !== 'function') return null;
      const target = fs.existsSync(dir) ? dir : process.cwd();
      const st = statFn(target);
      if (st && st.bavail && st.bsize) return Math.floor((Number(st.bavail) * Number(st.bsize)) / (1024 * 1024));
    } catch {}
    return null;
  }

  async function runModelDownloadWorker(job: ModelDownloadJob, expectedSha256?: string) {
    const destPath = safeModelDest(job.expectedFile);
    if (!destPath) {
      job.status = 'failed';
      job.error = 'Invalid target model filename.';
      job.message = job.error;
      return;
    }
    fs.mkdirSync(MODELS_DIR, { recursive: true });
    const partPath = `${destPath}.part`;
    let existingBytes = 0;
    try { if (fs.existsSync(partPath)) existingBytes = fs.statSync(partPath).size; } catch {}

    const ac = new AbortController();
    job.controller = ac;
    job.status = 'downloading';
    job.error = undefined;
    job.bytesDownloaded = existingBytes;
    job.message = existingBytes > 0 ? `Resuming ${job.modelName} from ${(existingBytes / 1048576).toFixed(1)} MB...` : `Connecting to ${job.modelName}...`;

    try {
      let currentUrl = job.url;
      let resp: globalThis.Response | null = null;
      for (let hop = 0; hop < 10; hop++) {
        if (!isAllowedModelUrl(currentUrl)) {
          throw new Error(`Blocked untrusted model host: ${formatShortUrl(currentUrl)}`);
        }
        const headers: Record<string, string> = { 'User-Agent': 'Photorium-Studio-ModelManager/1.86.6' };
        if (existingBytes > 0) headers.Range = `bytes=${existingBytes}-`;
        resp = await fetch(currentUrl, { headers, redirect: 'manual', signal: ac.signal });
        if ([301, 302, 303, 307, 308].includes(resp.status)) {
          const loc = resp.headers.get('location');
          if (!loc) throw new Error('Redirect without location header.');
          currentUrl = new URL(loc, currentUrl).toString();
          continue;
        }
        break;
      }
      if (!resp) throw new Error('No response from model host.');
      if ([301, 302, 303, 307, 308].includes(resp.status)) {
        throw new Error(`Too many redirects while downloading ${job.modelName} (${formatShortUrl(currentUrl)}).`);
      }
      if (resp.status === 416 && existingBytes > 0) {
        // Already downloaded completely
      } else if (!resp.ok) {
        throw new Error(`Download failed (HTTP ${resp.status}${resp.statusText ? ' ' + resp.statusText : ''}) from ${formatShortUrl(currentUrl)}.`);
      } else {
        const isResume = resp.status === 206;
        if (!isResume && existingBytes > 0) {
          existingBytes = 0;
          try { fs.unlinkSync(partPath); } catch {}
        }
        let total = job.totalBytes;
        const contentRange = resp.headers.get('content-range');
        if (isResume && contentRange) {
          const m = contentRange.match(/\/(\d+)\s*$/);
          if (m && Number(m[1]) > 0) total = Number(m[1]);
        }
        if (!total || !isResume) {
          const contentLen = Number(resp.headers.get('content-length') || 0);
          if (contentLen > 0) total = isResume ? existingBytes + contentLen : contentLen;
        }
        job.totalBytes = total;

        const outStream = fs.createWriteStream(partPath, { flags: isResume ? 'a' : 'w' });
        const reader = resp.body?.getReader();
        if (!reader) {
          outStream.close();
          throw new Error('Response stream unavailable.');
        }

        const t0 = Date.now();
        let bytesSinceStart = 0;
        let lastUiTick = 0;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value || !value.byteLength) continue;
            await new Promise<void>((resolve, reject) => {
              outStream.write(Buffer.from(value), (e) => (e ? reject(e) : resolve()));
            });
            job.bytesDownloaded += value.byteLength;
            bytesSinceStart += value.byteLength;
            const now = Date.now();
            if (now - lastUiTick >= 150) {
              lastUiTick = now;
              const elapsed = Math.max(0.1, (now - t0) / 1000);
              job.speedBps = Math.round(bytesSinceStart / elapsed);
              job.progress = job.totalBytes > 0 ? Math.min(98, Math.round((job.bytesDownloaded / job.totalBytes) * 98)) : 50;
              job.etaSec = job.totalBytes > 0 && job.speedBps > 0 ? Math.max(0, Math.round((job.totalBytes - job.bytesDownloaded) / job.speedBps)) : 0;
              const mbDone = (job.bytesDownloaded / 1048576).toFixed(1);
              const mbTot = job.totalBytes > 0 ? ` / ${(job.totalBytes / 1048576).toFixed(1)} MB` : '';
              const mbps = (job.speedBps / 1048576).toFixed(2);
              job.message = `${mbDone}${mbTot} · ${mbps} MB/s${job.etaSec ? ` · ETA ${job.etaSec}s` : ''}`;
            }
          }
        } finally {
          await new Promise<void>((resolve) => outStream.end(() => resolve()));
        }
      }

      // SHA-256 verification pass
      job.status = 'verifying';
      job.progress = 99;
      job.message = `Verifying SHA-256 integrity for ${job.expectedFile}...`;
      const hash = crypto.createHash('sha256');
      await new Promise<void>((resolve, reject) => {
        const rs = fs.createReadStream(partPath);
        rs.on('data', (chunk) => hash.update(chunk));
        rs.on('end', () => resolve());
        rs.on('error', reject);
      });
      const digest = hash.digest('hex').toLowerCase();
      if (expectedSha256 && digest !== expectedSha256.toLowerCase()) {
        try { fs.unlinkSync(partPath); } catch {}
        throw new Error(`Checksum mismatch for ${job.expectedFile} (expected ${expectedSha256.slice(0, 12)}..., got ${digest.slice(0, 12)}...).`);
      }

      fs.renameSync(partPath, destPath);
      job.sha256Verified = true;
      job.status = 'completed';
      job.progress = 100;
      job.etaSec = 0;
      job.message = `${job.modelName} verified & ready in library/models/${job.expectedFile}.`;
    } catch (err: any) {
      const currentStatus: string = job.status;
      if (currentStatus === 'paused') {
        job.message = `Paused at ${(job.bytesDownloaded / 1048576).toFixed(1)} MB. Resume anytime.`;
        return;
      }
      if (currentStatus === 'cancelled') {
        try { if (fs.existsSync(partPath)) fs.unlinkSync(partPath); } catch {}
        job.message = `Cancelled ${job.modelName}.`;
        return;
      }
      const errMsg: string = err?.message || 'Model download failed.';
      job.status = 'failed';
      job.error = errMsg;
      job.message = errMsg;
    } finally {
      job.controller = undefined;
    }
  }

  app.get('/api/ai/models/status', (_req: Request, res: Response) => {
    const st = hardwareStatus();
    res.json({
      modelsDir: 'library/models',
      modelsDirAbs: MODELS_DIR,
      models: st.models,
      hardware: st.hardware,
      packages: st.packages,
      recommendedPackageId: st.recommendedPackageId,
    });
  });

  app.get('/api/ai/packages/manifest/:id', (req: Request, res: Response) => {
    const pid = String(req.params.id || '').trim();
    const { hw, packages } = buildModelCatalogData();
    const pkg = packages.find((p) => p.id === pid);
    if (!pkg) {
      res.status(404).json({ error: `Package "${pid}" not found.` });
      return;
    }
    const items = pkg.models.map((m) => ({
      id: m.id,
      name: m.name,
      category: m.category,
      task: m.task,
      sizeLabel: m.sizeLabel,
      diskMb: m.diskMb,
      license: m.license,
      formats: m.formats,
      activeProviders: m.activeProviders,
      activeRuntimeBadge: m.activeRuntimeBadge,
      hostPlatform: m.hostPlatform,
      installed: m.installed,
      downloadable: Boolean(m.downloadUrl && m.expectedFile),
      ollamaTag: m.ollamaTag || null,
      expectedFile: m.expectedFile || null,
      wiredTools: m.wiredTools,
      compatibility: m.compatibility,
    }));
    res.json({
      ok: true,
      packageId: pkg.id,
      name: pkg.name,
      tier: pkg.tier,
      profile: pkg.profile,
      summary: pkg.summary,
      recommended: pkg.recommended,
      compatibility: pkg.compatibility,
      totalDiskMb: pkg.totalDiskMb,
      missingDiskMb: pkg.missingDiskMb,
      estimatedDownloadSec: pkg.estimatedDownloadSec,
      diskFreeGb: hw.diskFreeGb,
      hasEnoughDisk: hw.diskFreeGb === null || hw.diskFreeGb * 1024 >= pkg.missingDiskMb + 200,
      wiredTools: pkg.wiredTools,
      defaultLocalModel: pkg.defaultLocalModel,
      defaultGenBackend: pkg.defaultGenBackend,
      items,
      hardware: hw,
    });
  });

  app.post('/api/ai/packages/activate', (req: Request, res: Response) => {
    const pid = String(req.body?.packageId || req.body?.id || '').trim();
    const { packages } = buildModelCatalogData();
    const pkg = packages.find((p) => p.id === pid);
    if (!pkg) {
      res.status(404).json({ error: `Package "${pid}" not found.` });
      return;
    }
    const missing = pkg.models.filter((m) => !m.installed && !m.ollamaTag);
    const ollamaItems = pkg.models.filter((m) => Boolean(m.ollamaTag));
    const downloadableMissing = missing.filter((m) => Boolean(m.downloadUrl && m.expectedFile));
    const activeGenBackend = missing.some((m) => m.id === pkg.defaultGenBackend) ? 'builtin_inpaint' : pkg.defaultGenBackend;
    res.json({
      ok: true,
      packageId: pkg.id,
      name: pkg.name,
      fullyInstalled: missing.length === 0,
      defaultLocalModel: pkg.defaultLocalModel,
      activeGenBackend,
      requestedGenBackend: pkg.defaultGenBackend,
      missingModels: missing.map((m) => ({
        id: m.id,
        name: m.name,
        diskMb: m.diskMb,
        sizeLabel: m.sizeLabel,
        expectedFile: m.expectedFile || null,
        downloadable: Boolean(m.downloadUrl && m.expectedFile),
      })),
      downloadableIds: downloadableMissing.map((m) => m.id),
      ollamaCommands: ollamaItems.map((m) => `ollama pull ${m.ollamaTag}`),
      message: missing.length === 0
        ? `${pkg.name} weights verified and active.`
        : `${pkg.name} selected — ${missing.length} weight file(s) need download. Using Built-in Offline engine until ready.`,
    });
  });

  app.post('/api/ai/models/download', (req: Request, res: Response) => {
    const modelId = String(req.body?.id || req.body?.modelId || '').trim();
    const { hw, models } = buildModelCatalogData();
    const model = models.find((m) => m.id === modelId);
    if (!model) {
      res.status(404).json({ error: `Unknown local AI model "${modelId}".` });
      return;
    }
    if (hw.isWebSandbox) {
      res.status(400).json({
        error: 'Cloud web sandbox cannot store large desktop model weights on disk. Use Built-in Offline / WebGPU browser mode, Gemini API, or download local weights inside the Photorium Desktop app.',
        webSandbox: true,
      });
      return;
    }
    if (model.ollamaTag && !model.downloadUrl) {
      res.status(400).json({
        error: `${model.name} is managed via Ollama. Run: ollama pull ${model.ollamaTag}`,
        requiresOllama: true,
        ollamaCommand: `ollama pull ${model.ollamaTag}`,
      });
      return;
    }
    if (!model.expectedFile || !model.downloadUrl) {
      res.status(400).json({
        error: `Direct download URL is not yet mirrored for ${model.name}. Place ${model.expectedFile || 'the model weights'} in library/models/ or choose a downloadable Lite/Balanced model.`,
        manualInstallRequired: true,
        expectedFile: model.expectedFile || null,
      });
      return;
    }
    if (model.installed) {
      res.json({
        ok: true,
        jobId: `ready_${model.id}`,
        modelId: model.id,
        status: 'completed',
        progress: 100,
        bytesDownloaded: model.diskMb * 1024 * 1024,
        totalBytes: model.diskMb * 1024 * 1024,
        speedBps: 0,
        etaSec: 0,
        sha256Verified: true,
        message: `${model.name} is already installed in library/models/${model.expectedFile}.`,
      });
      return;
    }
    const existing = getActiveModelJobFor(model.id);
    if (existing && existing.status === 'downloading') {
      res.json(existing);
      return;
    }
    const freeMb = getFreeDiskMb(MODELS_DIR);
    if (freeMb !== null && freeMb < model.diskMb + 128) {
      res.status(507).json({
        error: `Not enough free disk space for ${model.name}: needs ~${model.diskMb + 128} MB free, found ${freeMb} MB in library/models/.`,
      });
      return;
    }
    if (!isAllowedModelUrl(model.downloadUrl)) {
      res.status(400).json({ error: `Download host blocked for security policy: ${formatShortUrl(model.downloadUrl)}` });
      return;
    }

    const jobId = `mdl_${crypto.randomBytes(6).toString('hex')}`;
    const job: ModelDownloadJob = {
      jobId,
      modelId: model.id,
      modelName: model.name,
      expectedFile: model.expectedFile,
      url: model.downloadUrl,
      status: 'downloading',
      progress: 1,
      bytesDownloaded: 0,
      totalBytes: model.diskMb * 1024 * 1024,
      speedBps: 0,
      etaSec: Math.max(2, Math.round(model.diskMb / 18)),
      sha256Verified: false,
      message: `Starting download for ${model.name}...`,
      startedAt: Date.now(),
    };
    MODEL_JOBS.set(jobId, job);
    runModelDownloadWorker(job, model.sha256).catch(() => {});
    res.json(serializeJob(job));
  });

  app.get('/api/ai/models/jobs/:jid', (req: Request, res: Response) => {
    const job = MODEL_JOBS.get(String(req.params.jid || ''));
    if (!job) {
      res.status(404).json({ error: 'Download job not found' });
      return;
    }
    res.json(serializeJob(job));
  });

  app.post('/api/ai/models/pause/:jid', (req: Request, res: Response) => {
    const job = MODEL_JOBS.get(String(req.params.jid || ''));
    if (!job) {
      res.status(404).json({ error: 'Download job not found' });
      return;
    }
    if (job.status === 'downloading') {
      job.status = 'paused';
      try { job.controller?.abort(); } catch {}
    }
    res.json(serializeJob(job));
  });

  app.post('/api/ai/models/resume/:jid', (req: Request, res: Response) => {
    const job = MODEL_JOBS.get(String(req.params.jid || ''));
    if (!job) {
      res.status(404).json({ error: 'Download job not found' });
      return;
    }
    if (job.status === 'paused' || job.status === 'failed') {
      const { models } = buildModelCatalogData();
      const model = models.find((m) => m.id === job.modelId);
      runModelDownloadWorker(job, model?.sha256).catch(() => {});
    }
    res.json(serializeJob(job));
  });

  app.post('/api/ai/models/cancel/:jid', (req: Request, res: Response) => {
    const job = MODEL_JOBS.get(String(req.params.jid || ''));
    if (!job) {
      res.status(404).json({ error: 'Download job not found' });
      return;
    }
    job.status = 'cancelled';
    try { job.controller?.abort(); } catch {}
    res.json(serializeJob(job));
  });

  app.post('/api/gen/sam-mask', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const pid = Number(o.photoId);
      const nx = cl(o.x ?? 0.5, 0, 1);
      const ny = cl(o.y ?? 0.5, 0, 1);
      const mode = String(o.mode || 'tap').toLowerCase();
      const r = Number.isInteger(pid) ? getPhotoRow(pid) : undefined;
      if (!r) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      const srcPath = resolveOriginalPath(r);
      if (!fs.existsSync(srcPath)) {
        res.status(404).json({ error: 'Original file not found' });
        return;
      }
      const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(srcPath), r.ext, 1024);
      if (Array.isArray(o.previousErases) && o.previousErases.length) {
        await applyPreviousErasesToRgb(rgb, width, height, o.previousErases);
      }

      let alphaFull: Buffer;
      if (mode === 'auto_shadows' || mode === 'auto_reflections') {
        const autoSmall = autoDetectSamsungMask(rgb, width, height, mode === 'auto_shadows' ? 'shadows' : 'reflections');
        alphaFull = await sharp(autoSmall, { raw: { width, height, channels: 1 } })
          .blur(Math.max(1.2, Math.round(Math.max(width, height) / 340)))
          .toBuffer();
      } else {
        const sw = Math.min(240, width);
        const sh = Math.max(16, Math.round((height / Math.max(1, width)) * sw));
        const smallAlpha =
          mode === 'lasso' && Array.isArray(o.lassoPoints) && o.lassoPoints.length >= 3
            ? buildLassoObjectMask(rgb, width, height, o.lassoPoints)
            : buildPointClickMask(rgb, width, height, nx, ny);
        alphaFull = await sharp(smallAlpha, { raw: { width: sw, height: sh, channels: 1 } })
          .resize(width, height, { kernel: 'cubic' })
          .blur(Math.max(1.2, Math.round(Math.max(width, height) / 260)))
          .toBuffer();
      }

      const rgba = Buffer.allocUnsafe(width * height * 4);
      let pixels = 0;
      for (let i = 0; i < width * height; i++) {
        const p = i * 4;
        rgba[p] = 255;
        rgba[p + 1] = 255;
        rgba[p + 2] = 255;
        rgba[p + 3] = alphaFull[i];
        if (alphaFull[i] > 60) pixels++;
      }
      const png = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
      res.json({
        ok: true,
        mode,
        pixels,
        coveragePct: Math.round((pixels / Math.max(1, width * height)) * 1000) / 10,
        maskPngDataUrl: `data:image/png;base64,${png.toString('base64')}`,
      });
    } catch (err: any) {
      res.status(500).json({ error: `Point-click mask failed: ${err?.message || err}` });
    }
  });

  app.post('/api/ai/object-erase', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const pid = Number(o.photoId);
      const rawMode = String(o.mode || 'object').toLowerCase();
      const mode: EraseMode = rawMode === 'shadow' ? 'shadow' : rawMode === 'reflection' ? 'reflection' : 'object';
      const rawEng = String(o.engine || o.provider || o.backend || 'builtin').toLowerCase();
      const engine: 'builtin' | 'gemini' | 'openai' | 'local' =
        rawEng === 'gemini' || rawEng === 'cloud'
          ? 'gemini'
          : rawEng === 'openai' || rawEng === 'chatgpt'
          ? 'openai'
          : rawEng === 'local'
          ? 'local'
          : 'builtin';

      const r = Number.isInteger(pid) ? getPhotoRow(pid) : undefined;
      if (!r) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      const srcPath = resolveOriginalPath(r);
      if (!fs.existsSync(srcPath)) {
        res.status(404).json({ error: 'Original file not found' });
        return;
      }

      const maxDim = Math.round(cl(o.previewMax ?? 1600, 512, 2048));
      const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(srcPath), r.ext, maxDim);
      if (Array.isArray(o.previousErases) && o.previousErases.length) {
        await applyPreviousErasesToRgb(rgb, width, height, o.previousErases);
      }

      const { hole, alphaRaw, hasMask: maskInitial } = await rasterizeMaskToHole(o, width, height);
      let hasMask = maskInitial;

      if (!hasMask && (mode === 'shadow' || mode === 'reflection' || o.autoDetect)) {
        const auto = autoDetectSamsungMask(rgb, width, height, mode === 'reflection' ? 'reflections' : 'shadows');
        for (let i = 0; i < hole.length; i++) {
          alphaRaw[i] = auto[i];
          if (auto[i] > 42) {
            hole[i] = 1;
            hasMask = true;
          }
        }
      }

      if (!hasMask) {
        res.status(400).json({ empty: true, filledPixels: 0, error: 'Draw or select an area to erase first.' });
        return;
      }

      const binaryMaskBuf = await buildBinaryMaskPngBuffer(hole, width, height);
      let erasedRgb: Buffer;
      let modelUsed = 'builtin-multiscale-inpaint';

      if (engine === 'gemini' || engine === 'openai' || engine === 'local') {
        const customPrompt = String(o.prompt || '').trim();
        const erasePrompt =
          customPrompt ||
          (mode === 'shadow'
            ? 'Remove cast shadows cleanly inside the masked region while preserving natural surface texture, color, and lighting.'
            : mode === 'reflection'
            ? 'Remove glass glare and unwanted reflections cleanly inside the masked region, revealing clear natural detail behind the glass.'
            : 'Remove the selected object completely from the masked region and fill seamlessly with matching background texture, geometry, lighting, and grain.');
        try {
          const out = await runAiImageEditProvider({
            engine,
            apiKey: o.apiKey,
            cloudOptIn: Boolean(o.cloudOptIn),
            localEndpoint: o.localEndpoint,
            localModel: o.localModel,
            origRgb: rgb,
            width,
            height,
            hole,
            prompt: erasePrompt,
            action: 'remove_object',
          });
          erasedRgb = out.rgb;
          modelUsed = out.modelUsed;
        } catch (err: any) {
          if (err instanceof AiEngineError) {
            res.status(err.status).json({
              error: err.message,
              requiredEngine: err.requiredEngine,
              [err.code]: true,
            });
            return;
          }
          throw err;
        }
      } else {
        const seed = typeof o.seed === 'number' ? Math.floor(o.seed) : crypto.randomInt(1, 999999);
        erasedRgb = smartObjectErase(rgb, hole, width, height, seed, mode);
        const diff = verifyRgbChanged(rgb, erasedRgb, hole);
        if (!diff.changed) {
          res.status(502).json({
            uneditedCopy: true,
            error: 'Object Remover could not synthesize a visible change inside the selected region. Try expanding the brush slightly around object edges.',
          });
          return;
        }
      }

      // Compute tight padded patch box so in-place non-destructive compositing stays crisp & light
      let minX = width, maxX = -1, minY = height, maxY = -1;
      let filledPixels = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = y * width + x;
          if (hole[i]) {
            filledPixels++;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      const dil = mode === 'object' ? 8 : 6;
      const bx0 = Math.max(0, minX - dil);
      const by0 = Math.max(0, minY - dil);
      const bx1 = Math.min(width - 1, maxX + dil);
      const by1 = Math.min(height - 1, maxY + dil);
      const pw = Math.max(1, bx1 - bx0 + 1);
      const ph = Math.max(1, by1 - by0 + 1);

      const maskBox = Buffer.alloc(pw * ph);
      for (let py = 0; py < ph; py++) {
        for (let px = 0; px < pw; px++) {
          const idx = (by0 + py) * width + (bx0 + px);
          maskBox[py * pw + px] = hole[idx] ? 255 : Math.max(0, alphaRaw[idx]);
        }
      }
      const softAlpha = await sharp(maskBox, { raw: { width: pw, height: ph, channels: 1 } })
        .blur(mode === 'object' ? 1.8 : 2.2)
        .raw()
        .toBuffer();

      const patchRgba = Buffer.allocUnsafe(pw * ph * 4);
      for (let py = 0; py < ph; py++) {
        for (let px = 0; px < pw; px++) {
          const idx = (by0 + py) * width + (bx0 + px);
          const pi = (py * pw + px) * 4;
          patchRgba[pi] = erasedRgb[idx * 3];
          patchRgba[pi + 1] = erasedRgb[idx * 3 + 1];
          patchRgba[pi + 2] = erasedRgb[idx * 3 + 2];
          patchRgba[pi + 3] = softAlpha[py * pw + px];
        }
      }
      const patchPng = await sharp(patchRgba, { raw: { width: pw, height: ph, channels: 4 } }).png().toBuffer();

      res.json({
        ok: true,
        mode,
        engineUsed: engine,
        modelUsed,
        filledPixels,
        box: {
          x: bx0 / width,
          y: by0 / height,
          w: pw / width,
          h: ph / height,
        },
        patchPngDataUrl: `data:image/png;base64,${patchPng.toString('base64')}`,
        binaryMaskPngDataUrl: `data:image/png;base64,${binaryMaskBuf.toString('base64')}`,
      });
    } catch (err: any) {
      res.status(500).json({ error: `Object eraser failed: ${err?.message || err}` });
    }
  });

  app.post('/api/ai/image-edit', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const prompt = String(o.prompt || '').trim();
      if (!prompt) {
        res.status(400).json({ error: 'Editing instruction (prompt) is required.' });
        return;
      }
      const rawEng = String(o.engine || o.provider || o.backend || 'gemini').toLowerCase();
      const engine: 'gemini' | 'openai' | 'local' =
        rawEng === 'openai' || rawEng === 'chatgpt'
          ? 'openai'
          : rawEng === 'local'
          ? 'local'
          : 'gemini';

      const pid = Number(o.photoId);
      const r = Number.isInteger(pid) ? getPhotoRow(pid) : undefined;
      let rgb: Buffer;
      let width = 0;
      let height = 0;
      if (r) {
        const srcPath = resolveOriginalPath(r);
        if (!fs.existsSync(srcPath)) {
          res.status(404).json({ error: 'Original file not found' });
          return;
        }
        const decoded = await decodeSrgbRgbBuffer(fs.readFileSync(srcPath), r.ext, 1600);
        rgb = decoded.rgb;
        width = decoded.width;
        height = decoded.height;
      } else if (typeof o.imageDataUrl === 'string' && o.imageDataUrl.includes(',')) {
        const buf = Buffer.from(o.imageDataUrl.split(',')[1], 'base64');
        const decoded = await sharp(buf, { failOn: 'none' }).resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).removeAlpha().toColorspace('srgb').raw().toBuffer({ resolveWithObject: true });
        rgb = decoded.data;
        width = decoded.info.width;
        height = decoded.info.height;
      } else {
        res.status(400).json({ error: 'photoId or imageDataUrl is required.' });
        return;
      }

      const { hole, hasMask } = await rasterizeMaskToHole(o, width, height);
      const out = await runAiImageEditProvider({
        engine,
        apiKey: o.apiKey,
        cloudOptIn: Boolean(o.cloudOptIn),
        localEndpoint: o.localEndpoint,
        localModel: o.localModel,
        origRgb: rgb,
        width,
        height,
        hole: hasMask ? hole : undefined,
        prompt,
        action: String(o.action || 'image_edit'),
      });

      const outJpg = await sharp(out.rgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 94 }).toBuffer();
      let resultPhotoId: number | undefined;
      let resultFilename: string | undefined;
      if (r && o.saveCopy !== false) {
        const stem = path.parse(r.filename || `photo-${pid}`).name.replace(/-(gen|edit)(-\d+)?$/, '');
        resultFilename = `${stem}-ai.jpg`;
        const kw = [...(r.keywords || '').split(',').map((s) => s.trim()).filter(Boolean), 'ai-edited'].join(', ');
        resultPhotoId = await addPhotoToLibrary(outJpg, resultFilename, 'jpg', kw);
        db.prepare('UPDATE photos SET edit=?, rating=?, flag=? WHERE id=?').run(r.edit, r.rating, r.flag, resultPhotoId);
      }

      res.json({
        ok: true,
        engineUsed: engine,
        modelUsed: out.modelUsed,
        meanDelta: Math.round(out.meanDelta * 100) / 100,
        resultPhotoId,
        filename: resultFilename,
        imageDataUrl: `data:image/jpeg;base64,${outJpg.toString('base64')}`,
      });
    } catch (err: any) {
      if (err instanceof AiEngineError) {
        res.status(err.status).json({
          error: err.message,
          requiredEngine: err.requiredEngine,
          [err.code]: true,
        });
        return;
      }
      res.status(502).json({ error: `AI image edit failed: ${err?.message || err}` });
    }
  });

  app.post('/api/ai/semantic-mask', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const pid = Number(o.photoId);
      const kind = String(o.kind || 'subject').toLowerCase();
      const r = Number.isInteger(pid) ? getPhotoRow(pid) : undefined;
      if (!r) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      const srcPath = resolveOriginalPath(r);
      if (!fs.existsSync(srcPath)) {
        res.status(404).json({ error: 'Original file not found' });
        return;
      }
      const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(srcPath), r.ext, 1200);
      const sw = Math.min(256, width);
      const sh = Math.max(16, Math.round((height / Math.max(1, width)) * sw));
      const { data: smallRgb } = await sharp(rgb, { raw: { width, height, channels: 3 } })
        .resize(sw, sh, { fit: 'fill' })
        .raw()
        .toBuffer({ resolveWithObject: true });

      const smallAlpha = buildSemanticMaskSmall(smallRgb, sw, sh, kind);

      // Optional Cloud / Local Vision spatial box guidance when explicitly chosen or opted-in
      const reqEng = String(o.engine || 'auto').toLowerCase();
      let usedGemini = false;
      const key = reqEng === 'builtin' ? '' : (o.cloudOptIn ? resolveGeminiApiKey(o) : '');
      const wantsVisionBox = ['hair', 'eyes', 'clothing', 'architecture', 'water', 'vegetation'].includes(kind);
      if (wantsVisionBox && reqEng !== 'builtin') {
        let box: any = null;
        if (reqEng === 'openai' && o.cloudOptIn) {
          const oaiKey = resolveOpenAiApiKey(o);
          if (oaiKey) {
            try {
              const prevJpg = await sharp(smallRgb, { raw: { width: sw, height: sh, channels: 3 } }).jpeg({ quality: 80 }).toBuffer();
              const rOai = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${oaiKey}` },
                body: JSON.stringify({
                  model: String(o.cloudModel || 'gpt-4o-mini').trim(),
                  response_format: { type: 'json_object' },
                  messages: [{
                    role: 'user',
                    content: [
                      { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${prevJpg.toString('base64')}` } },
                      { type: 'text', text: `Return JSON {found:boolean,xmin:number,ymin:number,xmax:number,ymax:number} (0..1 normalized) covering all ${kind} in this photo.` },
                    ],
                  }],
                }),
              });
              const jo: any = await rOai.json().catch(() => ({}));
              if (rOai.ok && jo?.choices?.[0]?.message?.content) {
                box = JSON.parse(jo.choices[0].message.content);
              }
            } catch {}
          }
        } else if (key && (reqEng === 'gemini' || reqEng === 'auto' || reqEng === 'cloud')) {
          try {
            const prevJpg = await sharp(smallRgb, { raw: { width: sw, height: sh, channels: 3 } }).jpeg({ quality: 80 }).toBuffer();
            const ai = createGenAiClient(key);
            const gResp = await ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents: [
                { inlineData: { mimeType: 'image/jpeg', data: prevJpg.toString('base64') } },
                { text: `Return the bounding box covering all ${kind} in this photo in normalized 0..1 coordinates.` },
              ],
              config: {
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    found: { type: Type.BOOLEAN },
                    xmin: { type: Type.NUMBER },
                    ymin: { type: Type.NUMBER },
                    xmax: { type: Type.NUMBER },
                    ymax: { type: Type.NUMBER },
                  },
                  required: ['found', 'xmin', 'ymin', 'xmax', 'ymax'],
                },
              },
            });
            box = JSON.parse(gResp.text || '{}');
          } catch {}
        }
        if (box && box.found) {
          usedGemini = true;
          const x0 = cl(box.xmin, 0, 1) * sw, x1 = cl(box.xmax, 0, 1) * sw;
          const y0 = cl(box.ymin, 0, 1) * sh, y1 = cl(box.ymax, 0, 1) * sh;
          for (let y = 0; y < sh; y++) {
            for (let x = 0; x < sw; x++) {
              const inside = x >= x0 && x <= x1 && y >= y0 && y <= y1;
              if (!inside) smallAlpha[y * sw + x] = Math.round(smallAlpha[y * sw + x] * 0.15);
              else if (smallAlpha[y * sw + x] < 90) smallAlpha[y * sw + x] = Math.max(smallAlpha[y * sw + x], 150);
            }
          }
        }
      }

      const alphaFull = await sharp(smallAlpha, { raw: { width: sw, height: sh, channels: 1 } })
        .resize(width, height, { kernel: 'cubic' })
        .blur(Math.max(1.4, Math.round(Math.max(width, height) / 210)))
        .toBuffer();

      const rgba = Buffer.allocUnsafe(width * height * 4);
      let pixels = 0;
      for (let i = 0; i < width * height; i++) {
        const p = i * 4;
        rgba[p] = 255;
        rgba[p + 1] = 255;
        rgba[p + 2] = 255;
        rgba[p + 3] = alphaFull[i];
        if (alphaFull[i] > 50) pixels++;
      }
      const png = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
      res.json({
        ok: true,
        kind,
        usedGemini,
        pixels,
        maskPngDataUrl: `data:image/png;base64,${png.toString('base64')}`,
      });
    } catch (err: any) {
      res.status(500).json({ error: `Semantic mask failed: ${err?.message || err}` });
    }
  });

  app.post('/api/ai/art-director', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const pid = Number(o.photoId);
      const r = Number.isInteger(pid) ? getPhotoRow(pid) : undefined;
      if (!r) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      const reqEng = String(o.engine || 'auto').toLowerCase();
      const key = reqEng === 'builtin' ? '' : (o.cloudOptIn ? resolveGeminiApiKey(o) : '');
      const oaiKey = reqEng === 'openai' && o.cloudOptIn ? resolveOpenAiApiKey(o) : '';
      const localEp = reqEng === 'local' ? String(o.localEndpoint || '').trim() : '';
      const prev = String(o.previewDataUrl || '');

      if (reqEng === 'openai' && oaiKey && prev.startsWith('data:image/')) {
        const model = String(o.cloudModel || 'gpt-4o-mini').trim();
        const rOai = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${oaiKey}` },
          body: JSON.stringify({
            model,
            response_format: { type: 'json_object' },
            messages: [{
              role: 'user',
              content: [
                { type: 'image_url', image_url: { url: prev } },
                { type: 'text', text: 'Critique this photograph as a master editorial colorist. Return JSON {styleName, critique, strengths:string[], improvements:string[], scores:{exposure,color,composition,detail}, recipe:{ex,co,hi,sh,wh,bl,te,ti,vi,sa,tx,cy,dh}}.' },
              ],
            }],
          }),
        });
        const jo: any = await rOai.json().catch(() => ({}));
        if (!rOai.ok) throw new Error(jo?.error?.message || `OpenAI HTTP ${rOai.status}`);
        const parsed = JSON.parse(jo?.choices?.[0]?.message?.content || '{}');
        res.json({ ok: true, mode: 'openai', source: 'openai-director', modelUsed: model, ...parsed });
        return;
      }

      if (reqEng === 'local' && localEp && prev.startsWith('data:image/')) {
        const epCheck = validateLocalLlmEndpoint(localEp);
        if (!epCheck.ok) {
          res.status(400).json({ needsLocalAi: true, error: epCheck.error });
          return;
        }
        const model = String(o.localModel || 'llama3.2-vision').trim();
        const rLoc = await fetch(epCheck.url!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: [{
              role: 'user',
              content: [
                { type: 'image_url', image_url: { url: prev } },
                { type: 'text', text: 'Critique this photograph concisely and return JSON {styleName, critique, strengths:string[], improvements:string[], scores:{exposure,color,composition,detail}, recipe:{ex,co,hi,sh,te,vi}}.' },
              ],
            }],
          }),
        });
        if (!rLoc.ok) throw new Error(`Local model HTTP ${rLoc.status}`);
        const jl: any = await rLoc.json().catch(() => ({}));
        const rawTxt = String(jl?.choices?.[0]?.message?.content || '{}');
        const jsonMatch = /\{[\s\S]*\}/.exec(rawTxt);
        const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { styleName: 'Local Model Critique', critique: rawTxt, strengths: [], improvements: [], scores: { exposure: 82, color: 82, composition: 80, detail: 80 }, recipe: { ex: 0, co: 0.12, hi: -0.15, sh: 0.16, te: 0, vi: 0.14 } };
        res.json({ ok: true, mode: 'local', source: 'local-model-director', modelUsed: model, ...parsed });
        return;
      }

      if (key && prev.startsWith('data:image/') && (reqEng === 'gemini' || reqEng === 'auto' || reqEng === 'cloud')) {
        const ai = createGenAiClient(key);
        const model = String(o.cloudModel || 'gemini-4-hydrogen').trim();
        const resp = await ai.models.generateContent({
          model,
          contents: [
            { inlineData: { mimeType: prev.slice(0, 30).includes('png') ? 'image/png' : 'image/jpeg', data: prev.split(',')[1] } },
            {
              text:
                'Critique this photograph as a master editorial colorist and retoucher. Return concise critique, actionable strengths & improvements, numeric scores (0-100), and a balanced non-destructive Develop recipe.',
            },
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                styleName: { type: Type.STRING },
                critique: { type: Type.STRING },
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
                scores: {
                  type: Type.OBJECT,
                  properties: {
                    exposure: { type: Type.INTEGER },
                    color: { type: Type.INTEGER },
                    composition: { type: Type.INTEGER },
                    detail: { type: Type.INTEGER },
                  },
                  required: ['exposure', 'color', 'composition', 'detail'],
                },
                recipe: {
                  type: Type.OBJECT,
                  properties: {
                    ex: { type: Type.NUMBER, description: 'Exposure (-1.5 to 1.5)' },
                    co: { type: Type.NUMBER, description: 'Contrast (-0.4 to 0.5)' },
                    hi: { type: Type.NUMBER, description: 'Highlights (-0.7 to 0.4)' },
                    sh: { type: Type.NUMBER, description: 'Shadows (-0.4 to 0.7)' },
                    wh: { type: Type.NUMBER, description: 'Whites (-0.4 to 0.5)' },
                    bl: { type: Type.NUMBER, description: 'Blacks (-0.5 to 0.4)' },
                    te: { type: Type.NUMBER, description: 'Temp (-0.4 to 0.4)' },
                    ti: { type: Type.NUMBER, description: 'Tint (-0.3 to 0.3)' },
                    vi: { type: Type.NUMBER, description: 'Vibrance (-0.3 to 0.5)' },
                    sa: { type: Type.NUMBER, description: 'Saturation (-0.4 to 0.3)' },
                    tx: { type: Type.NUMBER, description: 'Texture (-0.3 to 0.4)' },
                    cy: { type: Type.NUMBER, description: 'Clarity (-0.3 to 0.4)' },
                    dh: { type: Type.NUMBER, description: 'Dehaze (-0.2 to 0.4)' },
                    cg_sh_h: { type: Type.NUMBER, description: 'Shadow grade hue 0-360' },
                    cg_sh_s: { type: Type.NUMBER, description: 'Shadow grade sat 0-35' },
                    cg_hi_h: { type: Type.NUMBER, description: 'Highlight grade hue 0-360' },
                    cg_hi_s: { type: Type.NUMBER, description: 'Highlight grade sat 0-35' },
                    halation: { type: Type.NUMBER, description: 'Film halation 0-0.35' },
                  },
                  required: ['ex', 'co', 'hi', 'sh', 'te', 'vi'],
                },
              },
              required: ['styleName', 'critique', 'strengths', 'improvements', 'scores', 'recipe'],
            },
          },
        });
        const parsed = JSON.parse(resp.text || '{}');
        res.json({ ok: true, mode: 'gemini', source: 'gemini-4-hydrogen', modelUsed: model, ...parsed });
        return;
      }

      // Honest local pixel-telemetry Art Director analysis (no fabricated AI claim)
      const srcPath = resolveOriginalPath(r);
      if (!fs.existsSync(srcPath)) {
        res.status(404).json({ error: 'Original file not found' });
        return;
      }
      const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(srcPath), r.ext, 480);
      const sharpScore = computeFocusScore(rgb, width, height);
      const pixCount = width * height;
      let sumLum = 0, hiClip = 0, loClip = 0, sumR = 0, sumG = 0, sumB = 0, satSum = 0;
      for (let i = 0; i < pixCount; i++) {
        const rr = rgb[i * 3] / 255, gg = rgb[i * 3 + 1] / 255, bb = rgb[i * 3 + 2] / 255;
        const l = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
        sumLum += l; sumR += rr; sumG += gg; sumB += bb;
        if (l > 0.96) hiClip++;
        if (l < 0.04) loClip++;
        const mx = Math.max(rr, gg, bb), mn = Math.min(rr, gg, bb);
        satSum += mx > 0 ? (mx - mn) / mx : 0;
      }
      const avgLum = sumLum / pixCount;
      const hiPct = (hiClip / pixCount) * 100;
      const loPct = (loClip / pixCount) * 100;
      const avgSat = satSum / pixCount;
      const warmBias = (sumR - sumB) / pixCount;

      const exRec = Math.round(cl((0.46 - avgLum) * 1.4, -0.7, 0.85) * 100) / 100;
      const hiRec = hiPct > 3 ? -0.45 : -0.18;
      const shRec = loPct > 6 ? 0.38 : 0.16;
      const teRec = Math.round(cl(-warmBias * 0.65, -0.18, 0.18) * 100) / 100;
      const viRec = avgSat < 0.28 ? 0.24 : 0.1;

      const expScore = Math.round(cl(92 - Math.abs(avgLum - 0.45) * 70 - hiPct * 2.5 - loPct * 1.5, 48, 97));
      const colScore = Math.round(cl(89 - Math.abs(warmBias) * 60 - Math.abs(avgSat - 0.35) * 40, 55, 96));
      const detScore = Math.round(cl(62 + sharpScore * 2.2, 45, 98));
      const compScore = Math.round((expScore + colScore + detScore) / 3);

      res.json({
        ok: true,
        mode: 'local-telemetry',
        styleName: avgSat > 0.35 ? 'Balanced Editorial Polish' : 'Rich Dimensional Contrast',
        critique: `Local pixel telemetry (${width}×${height}): mean luminance ${Math.round(avgLum * 100)}%, highlights clipped ${hiPct.toFixed(1)}%, shadows ${loPct.toFixed(1)}%, focus index ${sharpScore.toFixed(1)}.`,
        strengths: [
          hiPct < 2.5 ? 'Clean highlight roll-off with recoverable sky/specular detail' : 'Strong bright tonal energy',
          sharpScore > 12 ? 'Crisp optical micro-contrast and sharp focal plane' : 'Soft atmospheric tonal transitions',
        ],
        improvements: [
          hiPct > 2.5 ? 'Pull Highlights down (-35 to -50) to protect specular texture' : 'Lift Shadows gently to reveal mid-dark detail',
          Math.abs(warmBias) > 0.08 ? 'Neutralize slight color temperature cast for truer skin & grays' : 'Add subtle Split-Tone contrast between cool shadows and warm highlights',
        ],
        scores: { exposure: expScore, color: colScore, composition: compScore, detail: detScore },
        recipe: {
          ex: exRec,
          co: 0.14,
          hi: hiRec,
          sh: shRec,
          wh: hiPct > 2 ? -0.08 : 0.15,
          bl: loPct > 5 ? 0.08 : -0.12,
          te: teRec,
          ti: 0,
          vi: viRec,
          sa: 0,
          tx: 0.12,
          cy: 0.1,
          dh: 0.06,
          cg_sh_h: 212,
          cg_sh_s: 12,
          cg_hi_h: 40,
          cg_hi_s: 10,
          halation: 0.08,
        },
      });
    } catch (err: any) {
      res.status(500).json({ error: `Art Director analysis failed: ${err?.message || err}` });
    }
  });

  app.post('/api/ai/reflection-remove', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const pid = Number(o.photoId);
      const r = Number.isInteger(pid) ? getPhotoRow(pid) : undefined;
      if (!r) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      const srcPath = resolveOriginalPath(r);
      if (!fs.existsSync(srcPath)) {
        res.status(404).json({ error: 'Original file not found' });
        return;
      }
      const raw = fs.readFileSync(srcPath);
      const { rgb, width, height } = await decodeSrgbRgbBuffer(raw, r.ext, 1600);
      const reqEng = String(o.engine || 'auto').toLowerCase();
      const key = reqEng === 'builtin' ? '' : (o.cloudOptIn ? resolveGeminiApiKey(o) : '');

      if ((reqEng === 'openai' || reqEng === 'local') && (o.cloudOptIn || reqEng === 'local')) {
        const aiOut = await runAiImageEditProvider({
          engine: reqEng === 'openai' ? 'openai' : 'local',
          apiKey: o.apiKey,
          cloudOptIn: Boolean(o.cloudOptIn),
          localEndpoint: o.localEndpoint,
          localModel: o.localModel,
          origRgb: rgb,
          width,
          height,
          prompt: 'Remove glass reflections, window glare, and distracting specular overlays cleanly while preserving the exact underlying subjects, colors, and framing.',
          action: 'reflection_remove',
        });
        const outBuf = await sharp(aiOut.rgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 94 }).toBuffer();
        const stem = path.parse(r.filename || `photo-${pid}`).name.replace(/-clean$/, '');
        const newName = `${stem}-clean.jpg`;
        const nid = await addPhotoToLibrary(outBuf, newName, 'jpg', [r.keywords, 'de-reflected'].filter(Boolean).join(', '));
        db.prepare('UPDATE photos SET edit=?, rating=?, flag=? WHERE id=?').run(r.edit, r.rating, r.flag, nid);
        res.json({ ok: true, method: aiOut.modelUsed, resultPhotoId: nid, filename: newName, message: `Saved reflection-free copy "${newName}" (${aiOut.modelUsed}).` });
        return;
      }

      if (key && (reqEng === 'gemini' || reqEng === 'auto' || reqEng === 'cloud')) {
        const ai = createGenAiClient(key);
        const srcJpg = await sharp(rgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 92 }).toBuffer();
        const resp = await ai.models.generateContent({
          model: 'gemini-nano-banana-2.1',
          contents: [
            { inlineData: { mimeType: 'image/jpeg', data: srcJpg.toString('base64') } },
            {
              text:
                'Remove glass reflections, window glare, and distracting specular overlays from this photograph cleanly while preserving the exact underlying subjects, colors, architecture, and camera framing.',
            },
          ],
        });
        const imgPart = (resp.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData?.data);
        if (!imgPart?.inlineData?.data) {
          throw new Error('Gemini Image returned no edited image.');
        }
        const outBuf = Buffer.from(imgPart.inlineData.data, 'base64');
        const stem = path.parse(r.filename || `photo-${pid}`).name.replace(/-clean$/, '');
        const newName = `${stem}-clean.jpg`;
        const nid = await addPhotoToLibrary(outBuf, newName, 'jpg', [r.keywords, 'de-reflected'].filter(Boolean).join(', '));
        db.prepare('UPDATE photos SET edit=?, rating=?, flag=? WHERE id=?').run(r.edit, r.rating, r.flag, nid);
        res.json({ ok: true, method: 'gemini-nano-banana-2.1', resultPhotoId: nid, filename: newName, message: `Saved reflection-free copy "${newName}".` });
        return;
      }

      // Built-in Local Specular Glare & Reflection Suppression Filter
      const out = Buffer.from(rgb);
      const strength = cl(o.strength ?? 0.72, 0.1, 1);
      for (let i = 0; i < width * height; i++) {
        const k = i * 3;
        const rr = rgb[k] / 255, gg = rgb[k + 1] / 255, bb = rgb[k + 2] / 255;
        const mn = Math.min(rr, gg, bb);
        const mx = Math.max(rr, gg, bb);
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        // Reflection haze manifests as additive neutral-white veil lifting black floor + diluting chroma
        if (mn > 0.16 && sat < 0.45) {
          const veil = mn * 0.42 * strength * (1 - sat * 1.4);
          out[k] = Math.max(0, Math.min(255, Math.round(((rr - veil) / Math.max(0.45, 1 - veil)) * 255)));
          out[k + 1] = Math.max(0, Math.min(255, Math.round(((gg - veil) / Math.max(0.45, 1 - veil)) * 255)));
          out[k + 2] = Math.max(0, Math.min(255, Math.round(((bb - veil) / Math.max(0.45, 1 - veil)) * 255)));
        }
      }
      const outJpg = await sharp(out, { raw: { width, height, channels: 3 } }).jpeg({ quality: 94 }).toBuffer();
      const stem = path.parse(r.filename || `photo-${pid}`).name.replace(/-clean$/, '');
      const newName = `${stem}-clean.jpg`;
      const nid = await addPhotoToLibrary(outJpg, newName, 'jpg', [r.keywords, 'de-glared'].filter(Boolean).join(', '));
      db.prepare('UPDATE photos SET edit=?, rating=?, flag=? WHERE id=?').run(r.edit, r.rating, r.flag, nid);
      res.json({ ok: true, method: 'local-glare-polarization', resultPhotoId: nid, filename: newName, message: `Saved glare-suppressed copy "${newName}" using local polarization filter.` });
    } catch (err: any) {
      res.status(502).json({ error: `Reflection removal failed: ${err?.message || err}` });
    }
  });

  app.post('/api/gen/jobs', (req: Request, res: Response) => {
    const o = req.body || {};
    const pid = Number(o.photoId);
    const r = Number.isInteger(pid) ? getPhotoRow(pid) : undefined;
    if (!r) {
      res.status(404).json({ error: 'Photo not found' });
      return;
    }
    const srcPath = resolveOriginalPath(r);
    if (!fs.existsSync(srcPath)) {
      res.status(404).json({ error: 'Original photo file not found on disk' });
      return;
    }
    const rawBe = String(o.backend || 'builtin_inpaint').toLowerCase();
    const be =
      rawBe === 'gemini' || rawBe === 'cloud'
        ? 'gemini'
        : rawBe === 'openai' || rawBe === 'chatgpt'
        ? 'openai'
        : rawBe === 'local'
        ? 'local'
        : rawBe === 'builtin_inpaint' || rawBe === 'builtin'
        ? 'builtin_inpaint'
        : rawBe;
    const action = GEN_ACTIONS.has(o.action) ? String(o.action) : 'remove_object';
    const prompt = String(o.prompt || '').trim();
    const seed = typeof o.seed === 'number' ? Math.floor(o.seed) : crypto.randomInt(1, 999999);

    if (be === 'gemini') {
      if (!o.cloudOptIn) {
        res.status(400).json({ needsOptIn: true, requiredEngine: 'Gemini API', error: 'Gemini AI editing requires Cloud Opt-in in AI Settings.' });
        return;
      }
      if (!resolveGeminiApiKey(o)) {
        res.status(400).json({ needsApiKey: true, requiredEngine: 'Gemini API', error: 'Missing Gemini API Key. Open AI Settings to configure your key.' });
        return;
      }
    } else if (be === 'openai') {
      if (!o.cloudOptIn) {
        res.status(400).json({ needsOptIn: true, requiredEngine: 'ChatGPT / OpenAI', error: 'ChatGPT / OpenAI image editing requires Cloud Opt-in in AI Settings.' });
        return;
      }
      if (!resolveOpenAiApiKey(o)) {
        res.status(400).json({ needsApiKey: true, requiredEngine: 'ChatGPT / OpenAI', error: 'Missing OpenAI API Key. Open AI Settings to configure your key.' });
        return;
      }
    } else if (be === 'local') {
      const epCheck = validateLocalLlmEndpoint(String(o.localEndpoint || ''));
      if (!epCheck.ok) {
        res.status(400).json({ needsLocalAi: true, requiredEngine: 'Local AI', error: epCheck.error });
        return;
      }
    } else if (be !== 'builtin_inpaint') {
      res.status(400).json({
        error: `${be} is not configured. Choose Built-in Inpainting, Gemini API, ChatGPT / OpenAI, or Local AI.`,
      });
      return;
    }

    const jid = `gen_${Date.now().toString(16)}_${crypto.randomBytes(2).toString('hex')}`;
    const job: GenJob = {
      id: jid,
      jobId: jid,
      photoId: pid,
      backend: be,
      action,
      prompt,
      seed,
      status: 'running',
      progress: 12,
      etaSeconds: be === 'builtin_inpaint' ? 2 : 6,
      message: be === 'builtin_inpaint' ? 'Preparing pixel buffer…' : `Submitting edit to ${be.toUpperCase()}…`,
    };
    GEN_JOBS.set(jid, job);

    (async () => {
      try {
        const raw = fs.readFileSync(srcPath);
        const { rgb, width, height } = await decodeSrgbRgbBuffer(raw, r.ext, 1600);
        const { hole, hasMask } = await rasterizeMaskToHole(o, width, height);
        let targetHole = hole;
        if (!hasMask && action === 'remove_object' && be === 'builtin_inpaint') {
          const b = o.bounds || { x: 0.42, y: 0.26, w: 0.16, h: 0.36 };
          const cx = (b.x + b.w / 2) * width;
          const cy = (b.y + b.h / 2) * height;
          const rx = (b.w * width) / 2 || 1;
          const ry = (b.h * height) / 2 || 1;
          targetHole = new Uint8Array(width * height);
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) targetHole[y * width + x] = 1;
            }
          }
        }
        if (GEN_STOPS.has(jid)) {
          job.status = 'stopped';
          return;
        }
        job.progress = 50;
        let outRgb: Buffer;
        let usedLabel = be;
        if (be === 'gemini' || be === 'openai' || be === 'local') {
          job.message = `Generating edited photograph via ${be === 'openai' ? 'ChatGPT / OpenAI' : be === 'gemini' ? 'Gemini API' : 'Local AI'}…`;
          const aiOut = await runAiImageEditProvider({
            engine: be,
            apiKey: o.apiKey,
            cloudOptIn: Boolean(o.cloudOptIn),
            localEndpoint: o.localEndpoint,
            localModel: o.localModel,
            origRgb: rgb,
            width,
            height,
            hole: hasMask ? targetHole : undefined,
            prompt: prompt || `Perform ${action.replace('_', ' ')} seamlessly.`,
            action,
          });
          outRgb = aiOut.rgb;
          usedLabel = aiOut.modelUsed;
        } else if (action === 'remove_object') {
          job.message = 'Running multi-scale local inpainting…';
          outRgb = builtInInpaint(rgb, targetHole, width, height, seed);
          const diff = verifyRgbChanged(rgb, outRgb, targetHole);
          if (!diff.changed) {
            throw new Error('Built-in inpaint did not produce a visible change; draw a clear mask over the object.');
          }
        } else {
          job.message = `Running offline ${action.replace('_', ' ')} engine…`;
          const sceneRes = builtInSceneEdit(rgb, width, height, action, prompt);
          outRgb = sceneRes.rgb;
          usedLabel = sceneRes.label;
          const diff = verifyRgbChanged(rgb, outRgb);
          if (!diff.changed) {
            throw new Error(`Built-in ${action.replace('_', ' ')} produced minimal change.`);
          }
        }
        const filled = targetHole.reduce((acc, v) => acc + (v ? 1 : 0), 0);
        const outJpg = await sharp(outRgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 94 }).toBuffer();
        const stem = path.parse(r.filename || `photo-${pid}`).name.replace(/-(gen|heal)(-\d+)?$/, '');
        const newName = `${stem}-gen.jpg`;
        const kw = [...(r.keywords || '').split(',').map((s) => s.trim()).filter(Boolean), 'generated'].join(', ');
        const nid = await addPhotoToLibrary(outJpg, newName, 'jpg', kw);
        db.prepare('UPDATE photos SET edit=?, rating=?, flag=? WHERE id=?').run(r.edit, r.rating, r.flag, nid);
        job.status = 'completed';
        job.progress = 100;
        job.etaSeconds = 0;
        job.resultPhotoId = nid;
        job.resultFilename = newName;
        job.filledPixels = filled;
        job.changedOutsideMask = 0;
        job.message = `Saved ${newName} (${usedLabel}${filled ? `, ${filled} masked px` : ''}).`;
      } catch (err: any) {
        job.status = 'failed';
        job.error = err?.message || 'Generative job failed';
        job.message = job.error || 'Failed';
      }
    })();

    res.status(202).json(job);
  });

  app.get('/api/gen/jobs/:jid', (req: Request, res: Response) => {
    const job = GEN_JOBS.get(String(req.params.jid));
    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    res.json(job);
  });

  app.post('/api/gen/jobs/:jid/stop', (req: Request, res: Response) => {
    const jid = String(req.params.jid);
    const job = GEN_JOBS.get(jid);
    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    GEN_STOPS.add(jid);
    job.status = 'stopped';
    job.message = 'Stopped by user.';
    res.json(job);
  });

  app.post('/api/ai/smart-cull', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const rawEng = String(o.engine || 'gemini').toLowerCase();
      const engine: 'gemini' | 'openai' | 'local' | 'builtin' =
        rawEng === 'openai' || rawEng === 'chatgpt'
          ? 'openai'
          : rawEng === 'local'
          ? 'local'
          : rawEng === 'builtin'
          ? 'builtin'
          : 'gemini';
      const rejectBlur = o.rejectBlur !== false;
      const rejectClosedEyes = o.rejectClosedEyes !== false;
      const rejectBadComp = o.rejectBadComp !== false;
      const pickTopPct = cl(o.pickTopPct ?? 25, 5, 80);
      const minPickScore = cl(o.minPickScore ?? 74, 40, 98);
      const applyFlags = Boolean(o.applyFlags);

      const reqIds = Array.isArray(o.photoIds)
        ? o.photoIds.map(Number).filter((x: number) => Number.isInteger(x) && x > 0)
        : [];
      let rows = db.prepare('SELECT * FROM photos WHERE master IS NULL ORDER BY id').all() as any[];
      if (reqIds.length) {
        const wanted = new Set(reqIds);
        const allRows = db.prepare('SELECT * FROM photos ORDER BY id').all() as any[];
        rows = allRows.filter((r) => wanted.has(r.id));
      } else {
        rows = rows.slice(0, 120);
      }

      if (!rows.length) {
        res.json({ ok: true, mode: engine, items: [], summary: { total: 0, picked: 0, rejected: 0, kept: 0 } });
        return;
      }

      const key = engine === 'gemini' ? resolveGeminiApiKey(o) : '';
      const oaiKey = engine === 'openai' ? resolveOpenAiApiKey(o) : '';
      if (engine === 'gemini' && !key) {
        res.status(400).json({
          error:
            'Gemini API key is required for Gemini Vision culling (closed eyes, focus & composition). Set your key in AI Settings, or switch to Built-in Offline / Local Model.',
          needsApiKey: true,
        });
        return;
      }
      if (engine === 'openai' && !oaiKey) {
        res.status(400).json({
          error:
            'OpenAI API key is required for ChatGPT Vision culling. Add it in AI Settings or switch to Built-in Offline.',
          needsApiKey: true,
        });
        return;
      }

      const sharpVals = rows.map((r) => Number(r.sharp || 0)).filter((v) => v > 0).sort((a, b) => a - b);
      const medianSharp = sharpVals.length ? sharpVals[Math.floor(sharpVals.length / 2)] : 14;

      interface AnalyzedItem {
        id: number;
        filename: string;
        prevFlag: string;
        rating: number;
        sharp: number;
        outOfFocus: boolean;
        closedEyes: boolean;
        improperComposition: boolean;
        aestheticScore: number;
        combinedScore: number;
        defects: string[];
        proposedFlag: 'picked' | 'rejected' | 'none';
        reason: string;
      }

      // Compute fast quantitative local visual telemetry for every target frame
      const telemetryMap = new Map<
        number,
        { jpgB64: string; sharp: number; expScore: number; clipPct: number; compBalance: number; blurRisk: boolean; badCompRisk: boolean }
      >();

      for (const r of rows) {
        let thumbBuf: Buffer | null = null;
        const tp = libPath('thumbs', sourceId(r));
        if (fs.existsSync(tp)) {
          thumbBuf = fs.readFileSync(tp);
        } else {
          const origP = resolveOriginalPath(r);
          if (fs.existsSync(origP)) {
            try {
              const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(origP), r.ext, 384);
              thumbBuf = await sharp(rgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 86 }).toBuffer();
            } catch {
              thumbBuf = null;
            }
          }
        }

        let sharpScore = Number(r.sharp || 0);
        let expScore = 75;
        let clipPct = 0.02;
        let compBalance = 76;
        let jpgB64 = '';

        if (thumbBuf) {
          try {
            const resized = await sharp(thumbBuf)
              .resize(384, 384, { fit: 'inside', withoutEnlargement: true })
              .jpeg({ quality: 84 })
              .toBuffer();
            jpgB64 = resized.toString('base64');

            const { data, info } = await sharp(resized)
              .resize(96, 96, { fit: 'inside' })
              .removeAlpha()
              .raw()
              .toBuffer({ resolveWithObject: true });
            const w = info.width;
            const h = info.height;
            const n = w * h;
            if (!sharpScore) {
              sharpScore = computeFocusScore(data, w, h);
            }
            let sumY = 0;
            let clipped = 0;
            let centerEnergy = 0;
            let borderEnergy = 0;
            let leftEnergy = 0;
            let rightEnergy = 0;
            const lum = new Float32Array(n);
            for (let i = 0; i < n; i++) {
              const y = (0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]) / 255;
              lum[i] = y;
              sumY += y;
              if (y < 0.015 || y > 0.985) clipped++;
            }
            for (let y = 1; y < h - 1; y++) {
              for (let x = 1; x < w - 1; x++) {
                const idx = y * w + x;
                const g = Math.abs(lum[idx + 1] - lum[idx - 1]) + Math.abs(lum[idx + w] - lum[idx - w]);
                const nx = x / w;
                const ny = y / h;
                if (nx > 0.18 && nx < 0.82 && ny > 0.15 && ny < 0.85) centerEnergy += g;
                else borderEnergy += g;
                if (nx < 0.45) leftEnergy += g;
                else if (nx > 0.55) rightEnergy += g;
              }
            }
            const meanY = n > 0 ? sumY / n : 0.48;
            clipPct = n > 0 ? clipped / n : 0.02;
            expScore = Math.round(cl(100 - Math.abs(meanY - 0.47) * 145 - clipPct * 180, 12, 98));
            const totalE = centerEnergy + borderEnergy + 1e-5;
            const centerRatio = centerEnergy / totalE;
            const lrDiff = Math.abs(leftEnergy - rightEnergy) / (leftEnergy + rightEnergy + 1e-5);
            // Very low center energy vs noisy borders or severe extreme imbalance indicates framing issues
            compBalance = Math.round(cl(55 + centerRatio * 52 - Math.max(0, lrDiff - 0.65) * 45, 20, 96));
          } catch {
            // keep defaults
          }
        }

        const blurRisk = sharpScore > 0 ? sharpScore < Math.max(4.5, medianSharp * 0.48) : false;
        const badCompRisk = compBalance < 45 || clipPct > 0.34;
        telemetryMap.set(r.id, { jpgB64, sharp: sharpScore, expScore, clipPct, compBalance, blurRisk, badCompRisk });
      }

      const geminiVerdicts = new Map<
        number,
        { outOfFocus: boolean; closedEyes: boolean; improperComposition: boolean; aestheticScore: number; summary: string }
      >();

      if (engine === 'openai' && oaiKey) {
        const model = String(o.cloudModel || 'gpt-4o-mini').trim();
        const CHUNK_SIZE = 4;
        for (let start = 0; start < rows.length; start += CHUNK_SIZE) {
          const chunk = rows.slice(start, start + CHUNK_SIZE);
          const content: any[] = [];
          for (const r of chunk) {
            const tm = telemetryMap.get(r.id);
            content.push({ type: 'text', text: `Photo ID ${r.id} | filename: "${r.filename}" | sharpness: ${(tm?.sharp || 0).toFixed(1)}` });
            if (tm?.jpgB64) content.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${tm.jpgB64}` } });
          }
          content.push({ type: 'text', text: 'Return JSON {"items":[{photoId,outOfFocus,closedEyes,improperComposition,aestheticScore,summary}]} evaluating each Photo ID.' });
          const rOai = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${oaiKey}` },
            body: JSON.stringify({ model, response_format: { type: 'json_object' }, messages: [{ role: 'user', content }] }),
          });
          const jo: any = await rOai.json().catch(() => ({}));
          if (rOai.ok && jo?.choices?.[0]?.message?.content) {
            try {
              const parsedObj = JSON.parse(jo.choices[0].message.content);
              const parsed = Array.isArray(parsedObj?.items) ? parsedObj.items : Array.isArray(parsedObj) ? parsedObj : [];
              for (const item of parsed) {
                const pid = Number(item?.photoId);
                if (Number.isInteger(pid)) {
                  geminiVerdicts.set(pid, {
                    outOfFocus: Boolean(item.outOfFocus),
                    closedEyes: Boolean(item.closedEyes),
                    improperComposition: Boolean(item.improperComposition),
                    aestheticScore: Math.round(cl(item.aestheticScore ?? 70, 5, 100)),
                    summary: String(item.summary || '').trim().slice(0, 140),
                  });
                }
              }
            } catch {}
          }
        }
      } else if (engine === 'local' && o.localEndpoint) {
        const epCheck = validateLocalLlmEndpoint(String(o.localEndpoint));
        if (epCheck.ok && epCheck.url) {
          const model = String(o.localModel || 'llama3.2-vision').trim();
          for (const r of rows.slice(0, 12)) {
            const tm = telemetryMap.get(r.id);
            if (!tm?.jpgB64) continue;
            try {
              const rLoc = await fetch(epCheck.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  model,
                  messages: [{
                    role: 'user',
                    content: [
                      { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${tm.jpgB64}` } },
                      { type: 'text', text: `Inspect Photo ID ${r.id}. Reply JSON {outOfFocus:boolean,closedEyes:boolean,improperComposition:boolean,aestheticScore:number,summary:string}.` },
                    ],
                  }],
                }),
              });
              if (rLoc.ok) {
                const jl: any = await rLoc.json().catch(() => ({}));
                const txt = String(jl?.choices?.[0]?.message?.content || '');
                const mJson = /\{[\s\S]*\}/.exec(txt);
                if (mJson) {
                  const item = JSON.parse(mJson[0]);
                  geminiVerdicts.set(r.id, {
                    outOfFocus: Boolean(item.outOfFocus),
                    closedEyes: Boolean(item.closedEyes),
                    improperComposition: Boolean(item.improperComposition),
                    aestheticScore: Math.round(cl(item.aestheticScore ?? 72, 5, 100)),
                    summary: String(item.summary || '').trim().slice(0, 140),
                  });
                }
              }
            } catch {}
          }
        }
      } else if (engine === 'gemini') {
        const ai = createGenAiClient(key);
        const model = String(o.cloudModel || 'gemini-4-hydrogen').trim() || 'gemini-4-hydrogen';
        const CHUNK_SIZE = 6;
        for (let start = 0; start < rows.length; start += CHUNK_SIZE) {
          const chunk = rows.slice(start, start + CHUNK_SIZE);
          const parts: any[] = [];
          for (const r of chunk) {
            const tm = telemetryMap.get(r.id);
            parts.push({
              text: `Photo ID ${r.id} | filename: "${r.filename}" | star_rating: ${r.rating || 0} | laplacian_sharpness: ${(tm?.sharp || 0).toFixed(1)} | iso: ${r.iso || 0}`,
            });
            if (tm?.jpgB64) {
              parts.push({ inlineData: { mimeType: 'image/jpeg', data: tm.jpgB64 } });
            }
          }
          parts.push({
            text:
              'Evaluate EVERY Photo ID above as a senior photography editor culling a shoot. Return one JSON object per Photo ID matching photoId exactly. Set outOfFocus=true only when the main subject/eyes lack crisp focus or suffer motion blur. Set closedEyes=true only when a visible human/portrait subject has eyes unintentionally closed/blinking (never set true for landscapes, objects, or backs of heads). Set improperComposition=true for cut-off heads/faces, severe unintended horizon tilt, accidental blurry obstructions, or awkward failed framing. Set aestheticScore (0-100) reflecting lighting, expression, sharpness, and composition.',
          });

          const resp = await ai.models.generateContent({
            model,
            contents: [{ role: 'user', parts }],
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    photoId: { type: Type.INTEGER },
                    outOfFocus: { type: Type.BOOLEAN },
                    closedEyes: { type: Type.BOOLEAN },
                    improperComposition: { type: Type.BOOLEAN },
                    aestheticScore: { type: Type.INTEGER },
                    summary: { type: Type.STRING },
                  },
                  required: ['photoId', 'outOfFocus', 'closedEyes', 'improperComposition', 'aestheticScore', 'summary'],
                },
              },
            },
          });

          const parsed = JSON.parse((resp.text || '[]').trim());
          if (Array.isArray(parsed)) {
            for (const item of parsed) {
              const pid = Number(item?.photoId);
              if (Number.isInteger(pid)) {
                geminiVerdicts.set(pid, {
                  outOfFocus: Boolean(item.outOfFocus),
                  closedEyes: Boolean(item.closedEyes),
                  improperComposition: Boolean(item.improperComposition),
                  aestheticScore: Math.round(cl(item.aestheticScore ?? 70, 5, 100)),
                  summary: String(item.summary || '').trim().slice(0, 140),
                });
              }
            }
          }
        }
      }

      const analyzed: AnalyzedItem[] = [];
      for (const r of rows) {
        const tm = telemetryMap.get(r.id)!;
        const gv = geminiVerdicts.get(r.id);

        const outOfFocus = gv ? gv.outOfFocus || tm.blurRisk : tm.blurRisk;
        const closedEyes = gv ? gv.closedEyes : false;
        const improperComposition = gv ? gv.improperComposition : tm.badCompRisk;

        const sharpNorm = tm.sharp > 0 ? Math.min(100, (tm.sharp / Math.max(10, medianSharp * 1.35)) * 100) : 60;
        const baseAesthetic = gv
          ? gv.aestheticScore
          : Math.round(sharpNorm * 0.45 + tm.expScore * 0.3 + tm.compBalance * 0.25);

        const ratingBoost = Number(r.rating || 0) >= 5 ? 16 : Number(r.rating || 0) === 4 ? 11 : Number(r.rating || 0) === 3 ? 4 : 0;
        const combinedScore = Math.round(cl(baseAesthetic + ratingBoost, 5, 100));

        const defects: string[] = [];
        if (rejectBlur && outOfFocus) defects.push('Out of focus');
        if (rejectClosedEyes && closedEyes) defects.push('Closed eyes');
        if (rejectBadComp && improperComposition) defects.push('Improper composition');

        const reason =
          defects.length > 0
            ? `${defects.join(' · ')}${gv?.summary ? ` — ${gv.summary}` : ''}`
            : gv?.summary ||
              (engine === 'local'
                ? `Focus ${tm.sharp.toFixed(1)} · Framing ${tm.compBalance}% (eye blink check requires Gemini Vision)`
                : 'Sharp focus & balanced composition');

        analyzed.push({
          id: r.id,
          filename: r.filename,
          prevFlag: r.flag || 'none',
          rating: Number(r.rating || 0),
          sharp: Math.round(tm.sharp * 10) / 10,
          outOfFocus,
          closedEyes,
          improperComposition,
          aestheticScore: baseAesthetic,
          combinedScore,
          defects,
          proposedFlag: defects.length > 0 ? 'rejected' : 'none',
          reason,
        });
      }

      // Rank non-rejected candidates to pick the best-rated shots
      const nonRejected = analyzed
        .filter((x) => x.proposedFlag !== 'rejected')
        .sort((a, b) => b.combinedScore - a.combinedScore || b.rating - a.rating || b.sharp - a.sharp);

      if (nonRejected.length) {
        const topQuota = Math.max(1, Math.ceil((nonRejected.length * pickTopPct) / 100));
        nonRejected.forEach((item, idx) => {
          if (item.rating >= 4 || item.combinedScore >= minPickScore || (idx < topQuota && item.combinedScore >= 62)) {
            item.proposedFlag = 'picked';
          }
        });
      }

      let previousFlags: Array<{ id: number; flag: string }> = [];
      if (applyFlags) {
        const stmtUpd = db.prepare('UPDATE photos SET flag = ? WHERE id = ?');
        previousFlags = analyzed.map((x) => ({ id: x.id, flag: x.prevFlag }));
        const tx = db.transaction(() => {
          for (const item of analyzed) {
            stmtUpd.run(item.proposedFlag, item.id);
          }
        });
        tx();
      }

      const picked = analyzed.filter((x) => x.proposedFlag === 'picked').length;
      const rejected = analyzed.filter((x) => x.proposedFlag === 'rejected').length;
      const kept = analyzed.length - picked - rejected;

      res.json({
        ok: true,
        mode: engine,
        applied: applyFlags,
        previousFlags,
        summary: { total: analyzed.length, picked, rejected, kept },
        items: analyzed,
      });
    } catch (err: any) {
      const msg = String(err?.message || err || 'AI Smart Cull failed');
      const status = msg.toLowerCase().includes('api key') || msg.includes('403') ? 403 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/duplicate-best-shot', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const clustersIn = Array.isArray(o.clusters) ? o.clusters : [];
      if (!clustersIn.length) {
        res.json({ ok: true, mode: 'builtin', visionChecked: false, results: [] });
        return;
      }
      const rawEng = String(o.engine || 'auto').toLowerCase();
      const gemKey = resolveGeminiApiKey(o);
      const oaiKey = resolveOpenAiApiKey(o);
      const localEpRaw = String(o.localEndpoint || '').trim();
      const localEpOk = localEpRaw ? validateLocalLlmEndpoint(localEpRaw) : { ok: false, url: '' };

      let engine: 'gemini' | 'openai' | 'local' | 'builtin' = 'builtin';
      if (rawEng === 'gemini') engine = 'gemini';
      else if (rawEng === 'openai' || rawEng === 'chatgpt') engine = 'openai';
      else if (rawEng === 'local') engine = 'local';
      else if (rawEng === 'builtin') engine = 'builtin';
      else {
        if (gemKey && (o.cloudOptIn !== false)) engine = 'gemini';
        else if (oaiKey && (o.cloudOptIn !== false)) engine = 'openai';
        else if (localEpOk.ok) engine = 'local';
        else engine = 'builtin';
      }

      if (engine === 'gemini' && !gemKey) {
        res.status(400).json({
          error: 'Add a Gemini API key in AI Settings (or choose OpenAI / Local Vision) to check for blinking eyes with AI Vision.',
          needsApiKey: true,
        });
        return;
      }
      if (engine === 'openai' && !oaiKey) {
        res.status(400).json({
          error: 'Add an OpenAI API key in AI Settings (or choose Gemini / Local Vision) to check for blinking eyes with AI Vision.',
          needsApiKey: true,
        });
        return;
      }
      if (engine === 'local' && !localEpOk.ok) {
        res.status(400).json({
          error: 'Configure a valid Local Vision endpoint (Ollama / LM Studio) in AI Settings to run offline AI blink detection.',
          needsApiKey: true,
        });
        return;
      }

      const loadClusterPreview = async (photoId: number, maxDim = 512): Promise<{ jpgB64: string; filename: string; sharp: number }> => {
        const row = db.prepare('SELECT * FROM photos WHERE id = ?').get(photoId) as any;
        if (!row) return { jpgB64: '', filename: `Photo #${photoId}`, sharp: 0 };
        let srcBuf: Buffer | null = null;
        const tp = libPath('thumbs', sourceId(row));
        if (fs.existsSync(tp)) {
          srcBuf = fs.readFileSync(tp);
        } else {
          const op = resolveOriginalPath(row);
          if (fs.existsSync(op)) {
            try {
              const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(op), row.ext, maxDim);
              srcBuf = await sharp(rgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 88 }).toBuffer();
            } catch {
              srcBuf = null;
            }
          }
        }
        let jpgB64 = '';
        if (srcBuf) {
          try {
            const resized = await sharp(srcBuf)
              .resize(maxDim, maxDim, { fit: 'inside', withoutEnlargement: true })
              .jpeg({ quality: 86 })
              .toBuffer();
            jpgB64 = resized.toString('base64');
          } catch {}
        }
        return { jpgB64, filename: String(row.filename || `Photo #${photoId}`), sharp: Number(row.sharp || 0) };
      };

      const editorPrompt =
        'You are a senior portrait & event photo editor comparing nearly identical burst frames side-by-side. ' +
        'INSPECT EVERY VISIBLE FACE (adults AND children) in every frame VERY CAREFULLY. ' +
        'Detect ANY closed eyes, blinking, half-closed/mid-blink squints, or awkward looking-away expressions. ' +
        'CRITICAL RULE: A frame where ALL visible people have their eyes OPEN ALWAYS beats a slightly brighter or slightly sharper frame where ANY person is blinking or has eyes closed! ' +
        'Return strict JSON with bestPhotoId and an items array containing one entry per Photo ID with: ' +
        'photoId (integer), score (0-100 overall best-shot score, penalize blinking by -35 to -55 points), ' +
        'eyeScore (0-100 how open/natural every person\'s eyes are), eyesClosed (boolean), blinking (boolean), ' +
        'lookingAway (boolean), reason (short <= 10-word explanation e.g. "Child blinking / eyes closed" or "All eyes open & smiling").';

      const results: Array<{
        clusterId: number;
        bestPhotoId: number;
        visionChecked: boolean;
        items: Array<{
          photoId: number;
          score: number;
          eyeScore: number;
          eyesClosed: boolean;
          blinking: boolean;
          lookingAway: boolean;
          reason: string;
        }>;
      }> = [];

      if (engine === 'builtin') {
        res.json({
          ok: true,
          mode: 'builtin',
          visionChecked: false,
          message: 'No Vision AI key or local vision model configured. Client-side face/eye-contrast heuristics remain active; connect Gemini, OpenAI, or Ollama Vision in AI Settings for neural blink detection.',
          results,
        });
        return;
      }

      const maxClusters = Math.min(clustersIn.length, 40);
      for (let ci = 0; ci < maxClusters; ci++) {
        const clItem = clustersIn[ci];
        const clusterId = Number(clItem?.id ?? ci);
        const photoIds: number[] = Array.isArray(clItem?.photoIds)
          ? [...new Set<number>(clItem.photoIds.map((x: any) => Number(x)).filter((x: number) => Number.isInteger(x) && x > 0))].slice(0, 8)
          : [];
        if (photoIds.length < 2) continue;

        const previews = await Promise.all(photoIds.map((pid) => loadClusterPreview(pid, 560)));
        const valid = previews.map((pv, idx) => ({ photoId: photoIds[idx], ...pv })).filter((x) => x.jpgB64);
        if (valid.length < 2) continue;

        let parsedItems: any[] = [];
        let bestPhotoId = photoIds[0];

        if (engine === 'gemini') {
          const ai = createGenAiClient(gemKey);
          const model = String(o.cloudModel || 'gemini-4-hydrogen').trim() || 'gemini-4-hydrogen';
          const parts: any[] = [];
          for (const v of valid) {
            parts.push({ text: `Photo ID ${v.photoId} | filename: "${v.filename}" | sharpness: ${v.sharp.toFixed(1)}` });
            parts.push({ inlineData: { mimeType: 'image/jpeg', data: v.jpgB64 } });
          }
          parts.push({ text: editorPrompt });
          const resp = await ai.models.generateContent({
            model,
            contents: [{ role: 'user', parts }],
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  bestPhotoId: { type: Type.INTEGER },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        photoId: { type: Type.INTEGER },
                        score: { type: Type.INTEGER },
                        eyeScore: { type: Type.INTEGER },
                        eyesClosed: { type: Type.BOOLEAN },
                        blinking: { type: Type.BOOLEAN },
                        lookingAway: { type: Type.BOOLEAN },
                        reason: { type: Type.STRING },
                      },
                      required: ['photoId', 'score', 'eyeScore', 'eyesClosed', 'blinking', 'lookingAway', 'reason'],
                    },
                  },
                },
                required: ['bestPhotoId', 'items'],
              },
            },
          });
          const parsed = JSON.parse((resp.text || '{}').trim());
          if (Array.isArray(parsed?.items)) parsedItems = parsed.items;
          if (Number.isInteger(Number(parsed?.bestPhotoId))) bestPhotoId = Number(parsed.bestPhotoId);
        } else if (engine === 'openai') {
          const model = String(o.cloudModel || 'gpt-4o-mini').trim();
          const content: any[] = [];
          for (const v of valid) {
            content.push({ type: 'text', text: `Photo ID ${v.photoId} | filename: "${v.filename}" | sharpness: ${v.sharp.toFixed(1)}` });
            content.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${v.jpgB64}`, detail: 'high' } });
          }
          content.push({ type: 'text', text: editorPrompt });
          const rOai = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${oaiKey}` },
            body: JSON.stringify({ model, response_format: { type: 'json_object' }, messages: [{ role: 'user', content }] }),
          });
          const jo: any = await rOai.json().catch(() => ({}));
          if (rOai.ok && jo?.choices?.[0]?.message?.content) {
            const parsed = JSON.parse(jo.choices[0].message.content);
            if (Array.isArray(parsed?.items)) parsedItems = parsed.items;
            if (Number.isInteger(Number(parsed?.bestPhotoId))) bestPhotoId = Number(parsed.bestPhotoId);
          }
        } else if (engine === 'local' && localEpOk.url) {
          const model = String(o.localModel || 'llama3.2-vision').trim();
          const content: any[] = [];
          for (const v of valid) {
            content.push({ type: 'text', text: `Photo ID ${v.photoId} | filename: "${v.filename}"` });
            content.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${v.jpgB64}` } });
          }
          content.push({ type: 'text', text: editorPrompt });
          const rLoc = await fetch(localEpOk.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model, messages: [{ role: 'user', content }] }),
          });
          if (rLoc.ok) {
            const jl: any = await rLoc.json().catch(() => ({}));
            const txt = String(jl?.choices?.[0]?.message?.content || '');
            const mJson = /\{[\s\S]*\}/.exec(txt);
            if (mJson) {
              const parsed = JSON.parse(mJson[0]);
              if (Array.isArray(parsed?.items)) parsedItems = parsed.items;
              if (Number.isInteger(Number(parsed?.bestPhotoId))) bestPhotoId = Number(parsed.bestPhotoId);
            }
          }
        }

        if (parsedItems.length) {
          const normalized = parsedItems
            .map((it: any) => {
              const pid = Number(it?.photoId);
              if (!photoIds.includes(pid)) return null;
              const eyesClosed = Boolean(it?.eyesClosed);
              const blinking = Boolean(it?.blinking) || eyesClosed;
              const lookingAway = Boolean(it?.lookingAway);
              const eyeScore = Math.round(cl(it?.eyeScore ?? (blinking ? 20 : 85), 0, 100));
              let score = Math.round(cl(it?.score ?? 70, 1, 100));
              if (blinking) score = Math.min(score, 48);
              return {
                photoId: pid,
                score,
                eyeScore,
                eyesClosed,
                blinking,
                lookingAway,
                reason: String(it?.reason || (blinking ? 'Eyes closed / blinking' : 'Eyes open')).trim().slice(0, 120),
              };
            })
            .filter(Boolean) as Array<{
              photoId: number;
              score: number;
              eyeScore: number;
              eyesClosed: boolean;
              blinking: boolean;
              lookingAway: boolean;
              reason: string;
            }>;

          if (normalized.length) {
            normalized.sort((a, b) => {
              if (a.blinking !== b.blinking) return a.blinking ? 1 : -1;
              if (b.score !== a.score) return b.score - a.score;
              return b.eyeScore - a.eyeScore;
            });
            if (!photoIds.includes(bestPhotoId) || normalized.find((x) => x.photoId === bestPhotoId)?.blinking) {
              bestPhotoId = normalized[0].photoId;
            }
            results.push({ clusterId, bestPhotoId, visionChecked: true, items: normalized });
          }
        }
      }

      res.json({
        ok: true,
        mode: engine,
        visionChecked: results.length > 0,
        results,
      });
    } catch (err: any) {
      const msg = String(err?.message || err || 'AI duplicate best-shot inspection failed');
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/scene-batch-edit', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const rawIds: number[] = Array.isArray(o.photoIds)
        ? [...new Set<number>(o.photoIds.map((x: any) => Number(x)).filter((x: number) => Number.isInteger(x) && x > 0))].slice(0, 6)
        : [];
      if (!rawIds.length) {
        res.status(400).json({ error: 'No photoIds supplied for scene batch analysis.' });
        return;
      }

      const rawEng = String(o.engine || o.provider || 'auto').toLowerCase().trim();
      const gemKey = resolveGeminiApiKey(o);
      const oaiKey = resolveOpenAiApiKey(o);
      const localEpRaw = String(o.localEndpoint || '').trim();
      const localEpOk = localEpRaw ? validateLocalLlmEndpoint(localEpRaw) : { ok: false };

      let engine: 'gemini' | 'openai' | 'local' | 'builtin' = 'builtin';
      if (rawEng === 'gemini') engine = 'gemini';
      else if (rawEng === 'openai' || rawEng === 'chatgpt') engine = 'openai';
      else if (rawEng === 'local') engine = 'local';
      else if (rawEng === 'builtin') engine = 'builtin';
      else {
        if (gemKey && o.cloudOptIn !== false) engine = 'gemini';
        else if (oaiKey && o.cloudOptIn !== false) engine = 'openai';
        else if (localEpOk.ok) engine = 'local';
        else engine = 'builtin';
      }

      if (engine === 'gemini' && !gemKey) {
        res.status(400).json({
          error: 'No Gemini API key configured. Add a key in AI Settings or switch to Built-in (Offline).',
          needsApiKey: true,
        });
        return;
      }
      if (engine === 'openai' && !oaiKey) {
        res.status(400).json({
          error: 'No OpenAI API key configured. Add a key in AI Settings or switch to Built-in (Offline).',
          needsApiKey: true,
        });
        return;
      }
      if (engine === 'local' && !localEpOk.ok) {
        res.status(400).json({
          error: 'Configure a valid Local Vision endpoint (Ollama / LM Studio) in AI Settings or switch to Built-in (Offline).',
          needsApiKey: true,
        });
        return;
      }

      if (engine === 'builtin') {
        res.json({
          ok: true,
          mode: 'builtin',
          visionChecked: false,
          message: 'Using built-in offline scene detector & full edit engine. Configure Gemini, OpenAI, or Local Vision in AI Settings for neural vision scene recipes.',
          results: [],
        });
        return;
      }

      const loadScenePreview = async (photoId: number, maxDim = 512): Promise<{ jpgB64: string; filename: string; iso: number; sharp: number }> => {
        const row = db.prepare('SELECT * FROM photos WHERE id = ?').get(photoId) as any;
        if (!row) return { jpgB64: '', filename: `Photo #${photoId}`, iso: 0, sharp: 0 };
        let srcBuf: Buffer | null = null;
        const tp = libPath('thumbs', sourceId(row));
        if (fs.existsSync(tp)) {
          srcBuf = fs.readFileSync(tp);
        } else {
          const op = resolveOriginalPath(row);
          if (fs.existsSync(op)) {
            try {
              const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(op), row.ext, maxDim);
              srcBuf = await sharp(rgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 86 }).toBuffer();
            } catch {
              srcBuf = null;
            }
          }
        }
        let jpgB64 = '';
        if (srcBuf) {
          try {
            const resized = await sharp(srcBuf)
              .resize(maxDim, maxDim, { fit: 'inside', withoutEnlargement: true })
              .jpeg({ quality: 84 })
              .toBuffer();
            jpgB64 = resized.toString('base64');
          } catch {}
        }
        return {
          jpgB64,
          filename: String(row.filename || `Photo #${photoId}`),
          iso: Number(row.iso || 0),
          sharp: Number(row.sharp || 0),
        };
      };

      const previews = await Promise.all(rawIds.map((pid) => loadScenePreview(pid, 512)));
      const valid = previews.map((pv, idx) => ({ photoId: rawIds[idx], ...pv })).filter((x) => x.jpgB64);
      if (!valid.length) {
        res.status(400).json({ error: 'Could not load preview images for the selected photos.' });
        return;
      }

      const scenePrompt =
        'You are a master photo retoucher & colorist inspecting photos in a batch to design the single best non-destructive edit for EACH photo individually.\n' +
        'For EVERY Photo ID supplied, classify its scene carefully and decide the exact optimal edit settings:\n' +
        '- scene: one of "Portrait", "Wedding / Group", "Landscape", "Sunset / Golden Hour", "Night / Low-Light", "Street & Urban", "Architecture", "Wildlife / Nature", "Food / Product", "B&W / Vintage Scan", "Indoor / Event", "General"\n' +
        '- isPortrait: true if a person/face is the primary subject\n' +
        '- isBlackAndWhite: true ONLY if the image is monochrome/grayscale/sepia scan with little or no real color\n' +
        '- isVintageFaded: true if it looks like an old/faded/low-contrast film scan, yellowed print, or dusty vintage photo\n' +
        '- subjectLabel: short 1-3 word subject description (e.g. "Smiling child", "Mountain ridge", "Old portrait scan")\n' +
        '- needsBlur: true ONLY when optical background blur (bokeh) improves the shot (Portraits, close Wildlife, Food/Product). FALSE for Landscapes, Architecture, Night skylines, Wide Groups.\n' +
        '- suggestedAperture: f-stop 2.2 to 5.6 when needsBlur is true, else 0\n' +
        '- needsDenoise: true if visible grain/noise or high ISO\n' +
        '- denoiseLevel: 0.0 to 1.0 (gentle 0.1-0.25 on clean portraits, stronger 0.35-0.75 on noisy night/indoor shots)\n' +
        '- needsSharpen: true if edge crispness helps\n' +
        '- sharpenLevel: 0.0 to 1.0 (gentle 0.1-0.22 on portraits, crisp 0.25-0.55 on architecture/wildlife/landscape, lower on noisy night)\n' +
        '- needsColorize: true ONLY for genuine B&W / sepia monochrome photos that would benefit from colorization\n' +
        '- needsRestore: true for faded/vintage/hazy scans needing contrast & black-point restoration\n' +
        '- needsUpscale: true if the photo looks low-resolution, heavily compressed, small vintage scan, or soft fine detail that benefits from 2x-4x super-resolution upscaling\n' +
        '- suggestedScale: integer 0 if no upscale needed, else 2, 3, or 4\n' +
        '- toneBias: subtle relative slider biases (ex: -0.6..0.6 stops; co, hi, sh, wh, bl, te, ti, vi, sa, cy, tx, dh: -0.45..0.45)\n' +
        '- reason: concise <= 12-word explanation of the edit plan\n' +
        'Return strict JSON matching the schema with one entry per Photo ID.';

      const ALLOWED_SCENES = new Set([
        'Portrait',
        'Wedding / Group',
        'Landscape',
        'Sunset / Golden Hour',
        'Night / Low-Light',
        'Street & Urban',
        'Architecture',
        'Wildlife / Nature',
        'Food / Product',
        'B&W / Vintage Scan',
        'Indoor / Event',
        'General',
      ]);

      let parsedItems: any[] = [];
      let usedModel = '';

      if (engine === 'gemini') {
        const ai = createGenAiClient(gemKey);
        const model = String(o.cloudModel || 'gemini-4-hydrogen').trim() || 'gemini-4-hydrogen';
        usedModel = model;
        const input: any[] = [];
        for (const v of valid) {
          input.push({ type: 'text', text: `Photo ID ${v.photoId} | filename: "${v.filename}" | ISO: ${v.iso || 'unknown'} | sharpness: ${v.sharp.toFixed(1)}` });
          input.push({ type: 'image', mime_type: 'image/jpeg', data: v.jpgB64 });
        }
        input.push({ type: 'text', text: scenePrompt });

        const interaction = await ai.interactions.create({
          model,
          input,
          store: false,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                items: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      photoId: { type: 'integer' },
                      scene: { type: 'string' },
                      isPortrait: { type: 'boolean' },
                      isBlackAndWhite: { type: 'boolean' },
                      isVintageFaded: { type: 'boolean' },
                      subjectLabel: { type: 'string' },
                      needsBlur: { type: 'boolean' },
                      suggestedAperture: { type: 'number' },
                      needsDenoise: { type: 'boolean' },
                      denoiseLevel: { type: 'number' },
                      needsSharpen: { type: 'boolean' },
                      sharpenLevel: { type: 'number' },
                      needsColorize: { type: 'boolean' },
                      needsRestore: { type: 'boolean' },
                      needsUpscale: { type: 'boolean' },
                      suggestedScale: { type: 'integer' },
                      toneBias: {
                        type: 'object',
                        properties: {
                          ex: { type: 'number' },
                          co: { type: 'number' },
                          hi: { type: 'number' },
                          sh: { type: 'number' },
                          wh: { type: 'number' },
                          bl: { type: 'number' },
                          te: { type: 'number' },
                          ti: { type: 'number' },
                          vi: { type: 'number' },
                          sa: { type: 'number' },
                          cy: { type: 'number' },
                          tx: { type: 'number' },
                          dh: { type: 'number' },
                        },
                      },
                      reason: { type: 'string' },
                    },
                    required: [
                      'photoId',
                      'scene',
                      'isPortrait',
                      'isBlackAndWhite',
                      'isVintageFaded',
                      'subjectLabel',
                      'needsBlur',
                      'suggestedAperture',
                      'needsDenoise',
                      'denoiseLevel',
                      'needsSharpen',
                      'sharpenLevel',
                      'needsColorize',
                      'needsRestore',
                      'reason',
                    ],
                  },
                },
              },
              required: ['items'],
            },
          },
        });
        const rawTxt = (interaction.output_text || '{}').trim();
        const parsed = JSON.parse(rawTxt);
        if (Array.isArray(parsed?.items)) parsedItems = parsed.items;
      } else if (engine === 'openai') {
        const model = String(o.cloudModel || 'gpt-4o-mini').trim() || 'gpt-4o-mini';
        usedModel = model;
        const content: any[] = [];
        for (const v of valid) {
          content.push({ type: 'text', text: `Photo ID ${v.photoId} | filename: "${v.filename}" | ISO: ${v.iso || 'unknown'} | sharpness: ${v.sharp.toFixed(1)}` });
          content.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${v.jpgB64}`, detail: 'low' } });
        }
        content.push({ type: 'text', text: scenePrompt });
        const rOai = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${oaiKey}` },
          body: JSON.stringify({ model, response_format: { type: 'json_object' }, messages: [{ role: 'user', content }] }),
        });
        const jo: any = await rOai.json().catch(() => ({}));
        if (!rOai.ok) {
          res.status(rOai.status).json({ error: String(jo?.error?.message || `OpenAI Vision returned HTTP ${rOai.status}`) });
          return;
        }
        const txt = String(jo?.choices?.[0]?.message?.content || '{}');
        const parsed = JSON.parse(txt);
        if (Array.isArray(parsed?.items)) parsedItems = parsed.items;
      } else if (engine === 'local' && localEpOk.url) {
        const model = String(o.localModel || 'llama3.2-vision').trim();
        usedModel = model;
        const content: any[] = [];
        for (const v of valid) {
          content.push({ type: 'text', text: `Photo ID ${v.photoId} | filename: "${v.filename}" | ISO: ${v.iso || 'unknown'}` });
          content.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${v.jpgB64}` } });
        }
        content.push({ type: 'text', text: scenePrompt });
        const rLoc = await fetch(localEpOk.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, messages: [{ role: 'user', content }] }),
        });
        if (!rLoc.ok) {
          res.status(rLoc.status).json({ error: `Local Vision endpoint returned HTTP ${rLoc.status}` });
          return;
        }
        const jl: any = await rLoc.json().catch(() => ({}));
        const txt = String(jl?.choices?.[0]?.message?.content || '');
        const mJson = /\{[\s\S]*\}/.exec(txt);
        if (mJson) {
          const parsed = JSON.parse(mJson[0]);
          if (Array.isArray(parsed?.items)) parsedItems = parsed.items;
        }
      }

      const validIdSet = new Set(valid.map((v) => v.photoId));
      const biasKeys = ['ex', 'co', 'hi', 'sh', 'wh', 'bl', 'te', 'ti', 'vi', 'sa', 'cy', 'tx', 'dh'] as const;
      const results = parsedItems
        .map((it: any) => {
          const pid = Number(it?.photoId);
          if (!validIdSet.has(pid)) return null;
          const rawScene = String(it?.scene || 'General').trim();
          const scene = ALLOWED_SCENES.has(rawScene) ? rawScene : 'General';
          const needsBlur = Boolean(it?.needsBlur);
          const toneBias: Record<string, number> = {};
          if (it?.toneBias && typeof it.toneBias === 'object') {
            for (const bk of biasKeys) {
              const val = Number(it.toneBias[bk]);
              if (Number.isFinite(val)) {
                toneBias[bk] = Math.round(cl(val, bk === 'ex' ? -0.6 : -0.45, bk === 'ex' ? 0.6 : 0.45) * 1000) / 1000;
              }
            }
          }
          return {
            photoId: pid,
            scene,
            isPortrait: Boolean(it?.isPortrait),
            isBlackAndWhite: Boolean(it?.isBlackAndWhite),
            isVintageFaded: Boolean(it?.isVintageFaded),
            subjectLabel: String(it?.subjectLabel || scene).trim().slice(0, 48),
            needsBlur,
            suggestedAperture: needsBlur ? Math.round(cl(it?.suggestedAperture ?? 3.2, 2.2, 5.6) * 10) / 10 : 0,
            needsDenoise: Boolean(it?.needsDenoise),
            denoiseLevel: Math.round(cl(it?.denoiseLevel ?? 0, 0, 1) * 100) / 100,
            needsSharpen: Boolean(it?.needsSharpen),
            sharpenLevel: Math.round(cl(it?.sharpenLevel ?? 0, 0, 1) * 100) / 100,
            needsColorize: Boolean(it?.needsColorize),
            needsRestore: Boolean(it?.needsRestore),
            needsUpscale: Boolean(it?.needsUpscale),
            suggestedScale: it?.needsUpscale ? Math.round(cl(it?.suggestedScale ?? 2, 2, 4)) : 0,
            toneBias,
            reason: String(it?.reason || `Tailored ${scene} edit`).trim().slice(0, 140),
          };
        })
        .filter(Boolean);

      res.json({
        ok: true,
        mode: engine,
        model: usedModel,
        visionChecked: results.length > 0,
        results,
      });
    } catch (err: any) {
      const msg = String(err?.message || err || 'Scene batch edit analysis failed');
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/smart-cull/apply', (req: Request, res: Response) => {
    const changes = Array.isArray(req.body?.changes) ? req.body.changes : [];
    if (!changes.length) {
      res.status(400).json({ error: 'No flag changes supplied' });
      return;
    }
    const ALLOWED = new Set(['picked', 'rejected', 'none']);
    const stmtGet = db.prepare('SELECT id, flag FROM photos WHERE id = ?');
    const stmtUpd = db.prepare('UPDATE photos SET flag = ? WHERE id = ?');
    const previousFlags: Array<{ id: number; flag: string }> = [];
    let picked = 0;
    let rejected = 0;
    let cleared = 0;

    const tx = db.transaction(() => {
      for (const ch of changes) {
        const id = Number(ch?.id);
        const flag = String(ch?.flag || 'none');
        if (!Number.isInteger(id) || id <= 0 || !ALLOWED.has(flag)) continue;
        const row = stmtGet.get(id) as { id: number; flag: string } | undefined;
        if (!row) continue;
        previousFlags.push({ id, flag: row.flag || 'none' });
        stmtUpd.run(flag, id);
        if (flag === 'picked') picked++;
        else if (flag === 'rejected') rejected++;
        else cleared++;
      }
    });
    tx();

    res.json({
      ok: true,
      updated: previousFlags.length,
      picked,
      rejected,
      cleared,
      previousFlags,
    });
  });

  const rgbHueDeg = (r: number, g: number, b: number): number => {
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const d = mx - mn;
    if (d < 1e-4) return 0;
    let h = 0;
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
    return Math.round(h);
  };

  app.post('/api/ai/dna-extract', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      let imgBuf: Buffer | null = null;
      let refLabel = 'Reference Frame';
      if (typeof o.imageDataUrl === 'string' && o.imageDataUrl.includes(',')) {
        imgBuf = Buffer.from(o.imageDataUrl.split(',')[1], 'base64');
        refLabel = String(o.label || 'Uploaded Reference').slice(0, 60);
      } else if (o.photoId || o.id) {
        const r = getPhotoRow(Number(o.photoId || o.id));
        if (!r) {
          res.status(404).json({ error: 'Reference photo not found' });
          return;
        }
        refLabel = r.filename || `Photo #${r.id}`;
        const origP = resolveOriginalPath(r);
        const thumbP = libPath('thumbs', sourceId(r));
        if (fs.existsSync(origP)) {
          try {
            const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(origP), r.ext, 320);
            imgBuf = await sharp(rgb, { raw: { width, height, channels: 3 } }).jpeg({ quality: 90 }).toBuffer();
          } catch (_) {}
        }
        if (!imgBuf && fs.existsSync(thumbP)) {
          imgBuf = fs.readFileSync(thumbP);
        }
      }
      if (!imgBuf) {
        res.status(400).json({ error: 'Provide a reference photoId or imageDataUrl to extract Edit DNA' });
        return;
      }

      const { data, info } = await sharp(imgBuf)
        .resize(160, 160, { fit: 'inside', withoutEnlargement: true })
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const n = info.width * info.height;
      const lumas: number[] = [];
      let sumSat = 0;
      let sumR = 0, sumG = 0, sumB = 0;
      let shR = 0, shG = 0, shB = 0, shN = 0;
      let mdR = 0, mdG = 0, mdB = 0, mdN = 0;
      let hiR = 0, hiG = 0, hiB = 0, hiN = 0;

      for (let i = 0; i < n; i++) {
        const rr = data[i * 3] / 255;
        const gg = data[i * 3 + 1] / 255;
        const bb = data[i * 3 + 2] / 255;
        const y = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
        lumas.push(y);
        sumR += rr; sumG += gg; sumB += bb;
        const mx = Math.max(rr, gg, bb);
        const mn = Math.min(rr, gg, bb);
        sumSat += mx > 0 ? (mx - mn) / mx : 0;
        if (y < 0.28) { shR += rr; shG += gg; shB += bb; shN++; }
        else if (y > 0.72) { hiR += rr; hiG += gg; hiB += bb; hiN++; }
        else { mdR += rr; mdG += gg; mdB += bb; mdN++; }
      }

      lumas.sort((a, b) => a - b);
      const q = (f: number) => lumas[Math.min(n - 1, Math.max(0, Math.floor(n * f)))] ?? f;
      const blackFloor = q(0.02);
      const q25 = q(0.25);
      const q50 = q(0.5);
      const q75 = q(0.75);
      const whitePeak = q(0.98);
      const spread = whitePeak - blackFloor;
      const avgSat = sumSat / Math.max(1, n);
      const warmDelta = (sumR - sumB) / Math.max(1, n);

      const zoneVec = (sr: number, sg: number, sb: number, cnt: number) => {
        if (!cnt) return { hue: 0, sat: 0 };
        const mr = sr / cnt, mg = sg / cnt, mb = sb / cnt;
        const avg = (mr + mg + mb) / 3;
        const dr = Math.max(0, 0.5 + (mr - avg) * 2.5);
        const dg = Math.max(0, 0.5 + (mg - avg) * 2.5);
        const db = Math.max(0, 0.5 + (mb - avg) * 2.5);
        const chroma = Math.max(Math.abs(mr - avg), Math.abs(mg - avg), Math.abs(mb - avg));
        return { hue: rgbHueDeg(dr, dg, db), sat: Math.min(48, Math.round(chroma * 320)) };
      };

      const shZ = zoneVec(shR, shG, shB, shN);
      const mdZ = zoneVec(mdR, mdG, mdB, mdN);
      const hiZ = zoneVec(hiR, hiG, hiB, hiN);

      const pts: [number, number][] = [
        [0, Math.round(cl(blackFloor * 0.85, 0, 0.16) * 1000) / 1000],
        [0.25, Math.round(cl(q25 * 0.7 + 0.25 * 0.3, 0.08, 0.42) * 1000) / 1000],
        [0.5, Math.round(cl(q50 * 0.6 + 0.5 * 0.4, 0.34, 0.68) * 1000) / 1000],
        [0.75, Math.round(cl(q75 * 0.7 + 0.75 * 0.3, 0.58, 0.9) * 1000) / 1000],
        [1, Math.round(cl(Math.max(0.84, whitePeak), 0.84, 1) * 1000) / 1000],
      ];

      const dna = {
        name:
          blackFloor > 0.05 && warmDelta > 0.04
            ? 'Warm Matte Film DNA'
            : spread > 0.76 && avgSat < 0.28
              ? 'Crisp Editorial Contrast DNA'
              : warmDelta < -0.04
                ? 'Cool Cinema Nocturne DNA'
                : avgSat > 0.42
                  ? 'Lush Chromatic DNA'
                  : 'Balanced Studio DNA',
        sourceLabel: refLabel,
        metrics: {
          blackLift: Math.round(blackFloor * 100),
          midtoneKey: Math.round(q50 * 100),
          dynamicSpread: Math.round(spread * 100),
          warmthIndex: Math.round(warmDelta * 100),
          chromaIndex: Math.round(avgSat * 100),
        },
        V: {
          ex: Math.round(cl((q50 - 0.47) * 1.1, -0.5, 0.5) * 100) / 100,
          co: Math.round(cl((spread - 0.65) * 0.6, -0.25, 0.38) * 100) / 100,
          hi: whitePeak < 0.92 ? -0.22 : 0.05,
          sh: blackFloor > 0.04 ? 0.24 : 0.08,
          bl: Math.round(cl((blackFloor - 0.02) * 2.2, -0.2, 0.25) * 100) / 100,
          te: Math.round(cl(warmDelta * 0.55, -0.28, 0.28) * 100) / 100,
          vi: Math.round(cl((avgSat - 0.25) * 0.7, -0.25, 0.42) * 100) / 100,
          sa: avgSat < 0.2 ? -0.18 : 0.04,
        },
        pts,
        lrc: {
          cg_sh_h: shZ.hue,
          cg_sh_s: shZ.sat,
          cg_md_h: mdZ.hue,
          cg_md_s: Math.round(mdZ.sat * 0.65),
          cg_hi_h: hiZ.hue,
          cg_hi_s: hiZ.sat,
          halation: whitePeak > 0.92 && warmDelta > 0.02 ? 22 : 8,
          grain_amt: blackFloor > 0.04 ? 22 : 10,
        },
      };

      res.json({ ok: true, dna });
    } catch (err: any) {
      res.status(500).json({ error: `DNA extraction failed: ${err?.message || err}` });
    }
  });

  app.post('/api/ai/auto-relight', async (req: Request, res: Response) => {
    try {
      const pid = Number(req.body?.photoId);
      const r = Number.isInteger(pid) ? getPhotoRow(pid) : undefined;
      if (!r) {
        res.status(404).json({ error: 'Photo not found' });
        return;
      }
      const origP = resolveOriginalPath(r);
      if (!fs.existsSync(origP)) {
        res.status(404).json({ error: 'Original file missing' });
        return;
      }
      const { rgb, width, height } = await decodeSrgbRgbBuffer(fs.readFileSync(origP), r.ext, 240);
      let leftL = 0, rightL = 0, topL = 0, botL = 0, cnt = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 3;
          const lum = (0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2]) / 255;
          if (x < width / 2) leftL += lum; else rightL += lum;
          if (y < height / 2) topL += lum; else botL += lum;
          cnt++;
        }
      }
      const nHalf = Math.max(1, cnt / 2);
      const avgLeft = leftL / nHalf;
      const avgRight = rightL / nHalf;
      const avgTop = topL / nHalf;
      const avgBot = botL / nHalf;
      // Place studio key light on the slightly brighter side at flattering 35-48° loop angle, and boost fill for deep shadows
      const az = avgLeft >= avgRight ? -138 : 38;
      const el = avgTop >= avgBot ? 42 : 24;
      const shadowGap = Math.abs(avgLeft - avgRight);
      const fill = Math.round(cl(26 + shadowGap * 160, 20, 72));
      const intensity = Math.round(cl(42 + (0.5 - (avgLeft + avgRight) * 0.5) * 45, 28, 70));

      res.json({
        ok: true,
        relight: {
          rl_on: 1,
          rl_az: az,
          rl_el: el,
          rl_int: intensity,
          rl_temp: 16,
          rl_fill: fill,
          rl_rim: 28,
        },
        note: `Sculpted ${avgLeft >= avgRight ? 'camera-left' : 'camera-right'} 3D loop key light (${az}° az, ${el}° el) with ${fill}% shadow fill.`,
      });
    } catch (err: any) {
      res.status(500).json({ error: `Auto relight failed: ${err?.message || err}` });
    }
  });

  app.post('/api/ai/continuity-equalize', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const listArr = o.photoIds || o.ids;
      const reqIds = Array.isArray(listArr)
        ? listArr.map(Number).filter((x: number) => Number.isInteger(x) && x > 0)
        : [];
      let rows = db.prepare('SELECT * FROM photos WHERE master IS NULL ORDER BY id').all() as any[];
      if (reqIds.length) {
        const wanted = new Set(reqIds);
        const all = db.prepare('SELECT * FROM photos ORDER BY id').all() as any[];
        rows = all.filter((r) => wanted.has(r.id));
      }
      if (rows.length < 2) {
        res.status(400).json({ error: 'Select or import at least 2 photos to equalize shoot continuity.' });
        return;
      }

      interface Stats { id: number; filename: string; meanY: number; spread: number; warm: number; prevEdit: string | null }
      const stats: Stats[] = [];

      for (const r of rows.slice(0, 120)) {
        const tp = libPath('thumbs', sourceId(r));
        let meanY = 0.47, spread = 0.55, warm = 0;
        if (fs.existsSync(tp)) {
          try {
            const { data } = await sharp(tp).resize(96, 96, { fit: 'inside' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
            const n = data.length / 3;
            const ys: number[] = [];
            let sumR = 0, sumB = 0;
            for (let i = 0; i < n; i++) {
              const rr = data[i * 3] / 255, gg = data[i * 3 + 1] / 255, bb = data[i * 3 + 2] / 255;
              ys.push(0.2126 * rr + 0.7152 * gg + 0.0722 * bb);
              sumR += rr; sumB += bb;
            }
            ys.sort((a, b) => a - b);
            meanY = ys[Math.floor(n * 0.5)] ?? 0.47;
            spread = (ys[Math.floor(n * 0.92)] ?? 0.85) - (ys[Math.floor(n * 0.08)] ?? 0.12);
            warm = (sumR - sumB) / Math.max(1, n);
          } catch {
            // defaults
          }
        }
        stats.push({ id: r.id, filename: r.filename, meanY, spread, warm, prevEdit: r.edit ?? null });
      }

      const anchor = o.anchorId ? stats.find((s) => s.id === Number(o.anchorId)) : null;
      const med = (arr: number[]) => {
        const s = [...arr].sort((a, b) => a - b);
        return s[Math.floor(s.length / 2)] ?? 0;
      };
      const targetY = anchor ? anchor.meanY : med(stats.map((s) => s.meanY));
      const targetSpread = anchor ? anchor.spread : med(stats.map((s) => s.spread));
      const targetWarm = anchor ? anchor.warm : med(stats.map((s) => s.warm));

      const previousEdits: Array<{ id: number; edit: string | null }> = [];
      const stmtUpd = db.prepare('UPDATE photos SET edit = ? WHERE id = ?');

      const tx = db.transaction(() => {
        for (const s of stats) {
          previousEdits.push({ id: s.id, edit: s.prevEdit });
          let parsed: Record<string, any> = {};
          try { parsed = s.prevEdit ? JSON.parse(s.prevEdit) : {}; } catch { parsed = {}; }
          const v = parsed.V && typeof parsed.V === 'object' ? { ...parsed.V } : {};
          const exDelta = cl((targetY - s.meanY) * 1.45, -0.75, 0.75);
          const coDelta = cl((targetSpread - s.spread) * 0.55, -0.28, 0.28);
          const teDelta = cl((targetWarm - s.warm) * 0.75, -0.25, 0.25);

          v.ex = Math.round(cl((Number(v.ex) || 0) + exDelta, -2.5, 2.5) * 100) / 100;
          v.co = Math.round(cl((Number(v.co) || 0) + coDelta, -0.8, 0.8) * 100) / 100;
          v.te = Math.round(cl((Number(v.te) || 0) + teDelta, -0.8, 0.8) * 100) / 100;
          if (exDelta > 0.2) v.hi = Math.round(cl((Number(v.hi) || 0) - 0.16, -1, 1) * 100) / 100;

          parsed.V = v;
          stmtUpd.run(JSON.stringify(parsed), s.id);
        }
      });
      tx();

      res.json({
        ok: true,
        updated: stats.length,
        target: {
          luminancePct: Math.round(targetY * 100),
          spreadPct: Math.round(targetSpread * 100),
          warmthIndex: Math.round(targetWarm * 100),
        },
        previousEdits,
      });
    } catch (err: any) {
      res.status(500).json({ error: `Continuity equalize failed: ${err?.message || err}` });
    }
  });

  app.post('/api/ai/storyboard', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const engine = o.engine === 'gemini' ? 'gemini' : 'local';
      const shootTitle = String(o.shootTitle || 'Client Gallery Story').trim().slice(0, 80) || 'Client Gallery Story';
      const listArr = o.photoIds || o.ids;
      const reqIds = Array.isArray(listArr)
        ? listArr.map(Number).filter((x: number) => Number.isInteger(x) && x > 0)
        : [];

      const allRows = db
        .prepare(
          `SELECT p.*, pa.faces_count, pa.brightness_class, pa.dominant_colors, pa.aspect_ratio
           FROM photos p
           LEFT JOIN photo_analysis pa ON pa.photo_id = p.id
           WHERE p.master IS NULL
           ORDER BY COALESCE(p.taken, p.created), p.id`
        )
        .all() as any[];

      let rows = reqIds.length ? allRows.filter((r) => reqIds.includes(r.id)) : allRows.filter((r) => r.flag !== 'rejected');
      if (!rows.length) rows = allRows;
      rows = rows.slice(0, 36);
      if (!rows.length) {
        res.status(400).json({ error: 'Import or select photos in Library to build a Storyboard.' });
        return;
      }

      if (engine === 'gemini') {
        const apiKey = resolveGeminiApiKey(req.body);
        if (!apiKey) {
          res.status(403).json({
            error: 'Gemini API key not configured. Choose Local Narrative Engine or add GEMINI_API_KEY in AI Settings.',
          });
          return;
        }
        const ai = createGenAiClient(apiKey);
        const sampleRows = rows.slice(0, 16);
        const parts: any[] = [];
        const metaManifest: any[] = [];

        for (const r of sampleRows) {
          const tp = libPath('thumbs', sourceId(r));
          let b64 = '';
          if (fs.existsSync(tp)) {
            const buf = await sharp(tp).resize(240, 240, { fit: 'inside' }).jpeg({ quality: 76 }).toBuffer();
            b64 = buf.toString('base64');
          }
          metaManifest.push({
            id: r.id,
            filename: r.filename,
            taken: r.taken || r.created || '',
            rating: Number(r.rating || 0),
            flag: r.flag || 'none',
            faces: Number(r.faces_count || 0),
            focal: r.focal || null,
            sharp: Math.round(Number(r.sharp || 0) * 10) / 10,
          });
          if (b64) {
            parts.push({ text: `Photo ID ${r.id} (${r.filename})` });
            parts.push({ inlineData: { mimeType: 'image/jpeg', data: b64 } });
          }
        }

        parts.push({
          text:
            `You are a luxury photography creative director sequencing "${shootTitle}" into a compelling gallery storyboard & client delivery email.\n` +
            `Metadata manifest:\n${JSON.stringify(metaManifest)}\n\n` +
            `Organize EVERY Photo ID from the manifest into 3 to 5 cohesive Story Chapters (e.g., "Establishing & Atmosphere", "Hero Portraits & Connection", "Editorial Details", "Closing Finale"). Provide brief poetic captions and a warm, professional client delivery email draft.`,
        });

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                chapters: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      arcNote: { type: Type.STRING },
                      items: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            photoId: { type: Type.INTEGER },
                            caption: { type: Type.STRING },
                          },
                          required: ['photoId', 'caption'],
                        },
                      },
                    },
                    required: ['title', 'arcNote', 'items'],
                  },
                },
                clientEmail: { type: Type.STRING },
              },
              required: ['headline', 'chapters', 'clientEmail'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        const rowMap = new Map<number, any>(rows.map((r) => [r.id, r]));
        const seen = new Set<number>();
        const chapters = (Array.isArray(parsed.chapters) ? parsed.chapters : []).map((ch: any) => ({
          title: String(ch?.title || 'Chapter').slice(0, 70),
          arcNote: String(ch?.arcNote || '').slice(0, 180),
          items: (Array.isArray(ch?.items) ? ch.items : [])
            .filter((it: any) => rowMap.has(Number(it?.photoId)) && !seen.has(Number(it?.photoId)))
            .map((it: any) => {
              const pid = Number(it.photoId);
              seen.add(pid);
              const row = rowMap.get(pid);
              return {
                photoId: pid,
                filename: row.filename,
                rating: Number(row.rating || 0),
                flag: row.flag || 'none',
                caption: String(it.caption || '').slice(0, 140),
              };
            }),
        })).filter((c: any) => c.items.length > 0);

        const remaining = rows.filter((r) => !seen.has(r.id));
        if (remaining.length) {
          chapters.push({
            title: 'Extended Gallery Frames',
            arcNote: 'Additional curated moments from the shoot.',
            items: remaining.map((r) => ({
              photoId: r.id,
              filename: r.filename,
              rating: Number(r.rating || 0),
              flag: r.flag || 'none',
              caption: r.camera ? `${r.camera} · ${r.focal ? Math.round(r.focal) + 'mm' : 'Studio frame'}` : 'Curated gallery frame',
            })),
          });
        }

        res.json({
          ok: true,
          engine: 'gemini-4-hydrogen',
          headline: String(parsed.headline || shootTitle),
          chapters,
          clientEmail: String(parsed.clientEmail || ''),
          totalPhotos: rows.length,
        });
        return;
      }

      // Honest local EXIF + CV narrative clustering
      const opening: any[] = [];
      const heroes: any[] = [];
      const details: any[] = [];
      const finale: any[] = [];

      rows.forEach((r, idx) => {
        const faces = Number(r.faces_count || 0);
        const isHero = r.flag === 'picked' || Number(r.rating || 0) >= 4 || faces > 0;
        const focal = Number(r.focal || 0);
        if (idx < Math.max(1, Math.floor(rows.length * 0.2)) && !isHero) {
          opening.push(r);
        } else if (focal >= 70 && faces === 0) {
          details.push(r);
        } else if (isHero) {
          heroes.push(r);
        } else if (idx >= Math.floor(rows.length * 0.72)) {
          finale.push(r);
        } else {
          opening.push(r);
        }
      });

      const toItem = (r: any, fallbackNote: string) => ({
        photoId: r.id,
        filename: r.filename,
        rating: Number(r.rating || 0),
        flag: r.flag || 'none',
        caption: [r.camera || '', r.focal ? `${Math.round(r.focal)}mm` : '', r.fnum ? `f/${r.fnum}` : ''].filter(Boolean).join(' · ') || fallbackNote,
      });

      const chapters = [
        {
          title: 'Chapter I · Establishing & Scene',
          arcNote: 'Wide atmosphere and opening context frames.',
          items: opening.map((r) => toItem(r, 'Opening scene frame')),
        },
        {
          title: 'Chapter II · Hero Portraits & Key Moments',
          arcNote: 'Top-rated picks, expressive moments, and sharp subject highlights.',
          items: heroes.map((r) => toItem(r, 'Key hero selection')),
        },
        {
          title: 'Chapter III · Editorial Details & Close-Ups',
          arcNote: 'Intimate focal lengths, textures, and storytelling accents.',
          items: details.map((r) => toItem(r, 'Editorial detail frame')),
        },
        {
          title: 'Chapter IV · Closing Atmosphere',
          arcNote: 'Final frames bringing the narrative arc to a quiet close.',
          items: finale.map((r) => toItem(r, 'Closing sequence frame')),
        },
      ].filter((c) => c.items.length > 0);

      const pickedCount = rows.filter((r) => r.flag === 'picked').length;
      const clientEmail =
        `Subject: Your "${shootTitle}" Gallery is Ready (${rows.length} Curated Photos)\n\n` +
        `Hi there,\n\n` +
        `Your "${shootTitle}" gallery is edited, color-graded for consistency, and organized into ${chapters.length} story chapters (${pickedCount} highlighted hero favorites).\n\n` +
        `Feel free to browse the sequence, mark your print favorites with a heart, and download high-resolution files directly from your private link.\n\n` +
        `Warmly,\nPhotorium Studio`;

      res.json({
        ok: true,
        engine: 'local',
        headline: shootTitle,
        chapters,
        clientEmail,
        totalPhotos: rows.length,
      });
    } catch (err: any) {
      const msg = String(err?.message || err || 'Storyboard build failed');
      const status = msg.toLowerCase().includes('api key') || msg.includes('403') ? 403 : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/ai/macro-batch', (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const listArr = o.photoIds || o.ids;
      const ids = Array.isArray(listArr)
        ? listArr.map(Number).filter((x: number) => Number.isInteger(x) && x > 0).slice(0, 200)
        : [];
      const macro = o.macro && typeof o.macro === 'object' ? o.macro : null;
      if (!ids.length || !macro) {
        res.status(400).json({ error: 'Provide photoIds and a recorded macro payload.' });
        return;
      }

      const stmtGet = db.prepare('SELECT id, edit FROM photos WHERE id = ?');
      const stmtUpd = db.prepare('UPDATE photos SET edit = ? WHERE id = ?');
      const previousEdits: Array<{ id: number; edit: string | null }> = [];

      const tx = db.transaction(() => {
        for (const id of ids) {
          const row = stmtGet.get(id) as { id: number; edit: string | null } | undefined;
          if (!row) continue;
          previousEdits.push({ id: row.id, edit: row.edit ?? null });

          let parsed: Record<string, any> = {};
          try { parsed = row.edit ? JSON.parse(row.edit) : {}; } catch { parsed = {}; }
          const v = parsed.V && typeof parsed.V === 'object' ? { ...parsed.V } : {};

          if (macro.V && typeof macro.V === 'object') {
            for (const [k, val] of Object.entries(macro.V)) {
              if (typeof val === 'number' && Number.isFinite(val)) {
                v[k] = Math.round(val * 1000) / 1000;
              }
            }
          }
          if (macro.lrc && typeof macro.lrc === 'object') {
            v.lrc = { ...(v.lrc && typeof v.lrc === 'object' ? v.lrc : {}), ...macro.lrc };
          }
          parsed.V = v;
          if (Array.isArray(macro.pts) && macro.pts.length >= 2) {
            parsed.pts = macro.pts;
          }
          stmtUpd.run(JSON.stringify(parsed), row.id);
        }
      });
      tx();

      res.json({
        ok: true,
        updated: previousEdits.length,
        macroName: String(macro.name || 'Quantum Macro').slice(0, 60),
        previousEdits,
      });
    } catch (err: any) {
      res.status(500).json({ error: `Macro batch failed: ${err?.message || err}` });
    }
  });

  // ===== AI Style Studio: Safe Creator / Editor Lookup & URL Visual Style Extraction =====
  const isPrivateOrReservedIp = (ipRaw: string): boolean => {
    const ip = String(ipRaw || '').trim().toLowerCase();
    if (!ip) return true;
    if (net.isIPv4(ip)) {
      const parts = ip.split('.').map(Number);
      if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
      if (a >= 224) return true; // Multicast / reserved
      return false;
    }
    if (net.isIPv6(ip)) {
      const bare = ip.split('%')[0];
      if (bare === '::' || bare === '::1') return true;
      if (bare.startsWith('fc') || bare.startsWith('fd')) return true; // ULA fc00::/7
      if (bare.startsWith('fe8') || bare.startsWith('fe9') || bare.startsWith('fea') || bare.startsWith('feb')) return true; // fe80::/10
      if (bare.startsWith('ff')) return true; // multicast
      if (bare.startsWith('::ffff:')) {
        return isPrivateOrReservedIp(bare.slice(7));
      }
      return false;
    }
    return true;
  };

  const validatePublicExternalUrl = async (rawUrl: string): Promise<{ ok: boolean; url?: URL; error?: string }> => {
    const s = String(rawUrl || '').trim();
    if (!s || s.length > 1000) return { ok: false, error: 'Please provide a valid HTTP/HTTPS URL.' };
    let parsed: URL;
    try {
      parsed = new URL(s);
    } catch {
      return { ok: false, error: 'Invalid URL syntax.' };
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Only http:// and https:// URLs are permitted.' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, error: 'Embedded credentials in URLs are not permitted.' };
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === 'metadata' ||
      host === 'metadata.google.internal'
    ) {
      return { ok: false, error: 'Localhost, private, and internal URLs are blocked.' };
    }
    if (net.isIP(host)) {
      if (isPrivateOrReservedIp(host)) {
        return { ok: false, error: 'Private or loopback IP addresses are blocked.' };
      }
      return { ok: true, url: parsed };
    }
    try {
      const records = await dns.lookup(host, { all: true });
      if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
        return { ok: false, error: 'Resolved host IP is private or unreachable.' };
      }
    } catch {
      return { ok: false, error: 'Could not resolve external domain.' };
    }
    return { ok: true, url: parsed };
  };

  const fetchBoundedPublic = async (
    startUrl: string,
    maxBytes: number,
    acceptHeader = 'text/html,application/json;q=0.9,*/*;q=0.5'
  ): Promise<{ ok: boolean; status: number; contentType: string; buf?: Buffer; finalUrl?: string; error?: string }> => {
    let current = startUrl;
    for (let hop = 0; hop < 3; hop++) {
      const check = await validatePublicExternalUrl(current);
      if (!check.ok || !check.url) return { ok: false, status: 400, contentType: '', error: check.error || 'Blocked URL' };
      const resp = await fetch(check.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(4800),
        headers: {
          'User-Agent': 'PhotoriumStyleAnalyzer/1.3 (+https://photorium.app)',
          Accept: acceptHeader,
        },
      });
      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get('location');
        if (!loc) return { ok: false, status: resp.status, contentType: '', error: 'Redirect missing location' };
        current = new URL(loc, check.url).toString();
        continue;
      }
      if (!resp.ok) {
        return { ok: false, status: resp.status, contentType: resp.headers.get('content-type') || '', error: `HTTP ${resp.status}` };
      }
      const reader = resp.body?.getReader();
      if (!reader) return { ok: false, status: resp.status, contentType: '', error: 'Empty response' };
      const chunks: Buffer[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            try { await reader.cancel(); } catch {}
            chunks.push(Buffer.from(value.subarray(0, Math.max(0, value.byteLength - (total - maxBytes)))));
            break;
          }
          chunks.push(Buffer.from(value));
        }
      }
      return {
        ok: true,
        status: resp.status,
        contentType: (resp.headers.get('content-type') || '').toLowerCase(),
        buf: Buffer.concat(chunks),
        finalUrl: check.url.toString(),
      };
    }
    return { ok: false, status: 400, contentType: '', error: 'Too many redirects' };
  };

  const decodeHtmlEntities = (s: string): string =>
    String(s || '')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/\s+/g, ' ')
      .trim();

  const extractMetaTag = (html: string, keys: string[]): string => {
    const tags = html.match(/<meta\b[^>]{1,600}>/gi) || [];
    for (const tag of tags) {
      const low = tag.toLowerCase();
      const hit = keys.some((k) => low.includes(`"${k}"`) || low.includes(`'${k}'`) || low.includes(`=${k} `));
      if (!hit) continue;
      const m = /content\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
      if (m) return decodeHtmlEntities(m[1] ?? m[2] ?? m[3] ?? '');
    }
    return '';
  };

  const extractStyleFromImageBuffer = async (imgBuf: Buffer) => {
    const { data, info } = await sharp(imgBuf)
      .rotate()
      .resize(160, 160, { fit: 'inside' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const w = info.width;
    const h = info.height;
    const n = Math.max(1, w * h);
    const lums = new Float32Array(n);
    const buckets = new Map<number, { count: number; r: number; g: number; b: number; sat: number }>();

    let sumR = 0, sumG = 0, sumB = 0, satSum = 0, lapSum = 0, lapN = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const p = idx * 3;
        const r = data[p] / 255;
        const g = data[p + 1] / 255;
        const b = data[p + 2] / 255;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        lums[idx] = lum;
        sumR += r; sumG += g; sumB += b;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        satSum += sat;

        const br = Math.min(5, Math.floor(r * 6));
        const bg = Math.min(5, Math.floor(g * 6));
        const bb = Math.min(5, Math.floor(b * 6));
        const key = (br << 6) | (bg << 3) | bb;
        const cur = buckets.get(key) || { count: 0, r: 0, g: 0, b: 0, sat: 0 };
        cur.count++;
        cur.r += data[p];
        cur.g += data[p + 1];
        cur.b += data[p + 2];
        cur.sat += sat;
        buckets.set(key, cur);

        if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
          const pL = (idx - 1) * 3, pR = (idx + 1) * 3, pU = (idx - w) * 3, pD = (idx + w) * 3;
          const lumC = data[p + 1] / 255;
          const edge = Math.abs(4 * lumC - (data[pL + 1] + data[pR + 1] + data[pU + 1] + data[pD + 1]) / 255);
          lapSum += edge;
          lapN++;
        }
      }
    }

    const sortedLums = Float32Array.from(lums).sort();
    const pct = (f: number) => sortedLums[Math.min(n - 1, Math.max(0, Math.floor(n * f)))];
    const p02 = pct(0.02), p10 = pct(0.1), p50 = pct(0.5), p90 = pct(0.9), p98 = pct(0.98);
    const spread = p90 - p10;
    const meanR = sumR / n, meanG = sumG / n, meanB = sumB / n;
    const meanSat = satSum / n;
    const textureEnergy = lapN ? lapSum / lapN : 0.04;

    const palette = [...buckets.values()]
      .sort((a, b) => b.count * (0.7 + b.sat / Math.max(1, b.count)) - a.count * (0.7 + a.sat / Math.max(1, a.count)))
      .slice(0, 5)
      .map((bk) => {
        const rr = Math.round(bk.r / bk.count).toString(16).padStart(2, '0');
        const gg = Math.round(bk.g / bk.count).toString(16).padStart(2, '0');
        const bb = Math.round(bk.b / bk.count).toString(16).padStart(2, '0');
        return `#${rr}${gg}${bb}`;
      });

    const warmth = cl((meanR - meanB) * 0.9, -0.35, 0.35);
    const tintShift = cl((0.5 * (meanR + meanB) - meanG) * 0.8, -0.22, 0.22);
    const blackLift = cl((p02 - 0.03) * 1.4, -0.25, 0.3);
    const contrast = cl((spread - 0.56) * 0.75, -0.28, 0.35);
    const highlightRoll = cl((0.95 - p98) * 1.1, -0.25, 0.2);
    const satAdj = meanSat < 0.14 ? -0.85 : cl((meanSat - 0.32) * 0.9, -0.35, 0.3);
    const vibrance = meanSat < 0.14 ? 0 : cl((0.38 - meanSat) * 0.45, -0.15, 0.28);
    const grainAmt = Math.round(cl((textureEnergy - 0.03) * 280, 4, 38));

    const pts: Array<[number, number]> = [
      [0, Math.round(cl(p02 * 0.65, 0, 0.09) * 1000) / 1000],
      [0.25, Math.round(cl(0.25 + contrast * -0.06 + blackLift * 0.08, 0.14, 0.34) * 1000) / 1000],
      [0.5, Math.round(cl(0.5 + (p50 - 0.45) * 0.12, 0.42, 0.58) * 1000) / 1000],
      [0.75, Math.round(cl(0.75 + contrast * 0.05 + highlightRoll * 0.05, 0.66, 0.85) * 1000) / 1000],
      [1, Math.round(cl(1 - Math.max(0, 0.97 - p98) * 0.5, 0.9, 1) * 1000) / 1000],
    ];

    const r2 = (v: number) => Math.round(v * 100) / 100;
    return {
      palette: palette.length ? palette : ['#1f2937', '#64748b', '#94a3b8', '#cbd5e1', '#f8fafc'],
      sliders: {
        co: r2(contrast),
        hi: r2(-highlightRoll * 0.8),
        sh: r2(blackLift > 0 ? blackLift * 0.6 : -0.12),
        wh: r2(p98 > 0.96 ? 0.14 : -0.06),
        bl: r2(blackLift),
        te: r2(warmth),
        ti: r2(tintShift),
        vi: r2(vibrance),
        sa: r2(satAdj),
        cy: r2(cl((textureEnergy - 0.045) * 2.2, -0.15, 0.25)),
        tx: r2(cl((textureEnergy - 0.04) * 1.8, -0.1, 0.22)),
        dh: r2(p02 < 0.03 ? 0.1 : -0.04),
        vg: p50 < 0.44 ? -0.18 : -0.08,
      },
      pts,
      lrc: {
        grain_amt: grainAmt,
        halation: warmth > 0.08 ? 14 : 6,
        pro_mist: blackLift > 0.08 ? 16 : 8,
        cg_sh_h: warmth >= 0 ? 205 : 225,
        cg_sh_s: Math.round(cl(Math.abs(warmth) * 65 + 10, 6, 26)),
        cg_hi_h: warmth >= 0 ? 38 : 195,
        cg_hi_s: Math.round(cl(Math.abs(warmth) * 75 + 10, 8, 28)),
      },
      metrics: {
        warmth: Math.round(warmth * 100),
        contrast: Math.round(contrast * 100),
        shadowFloor: Math.round(p02 * 100),
        highlightPeak: Math.round(p98 * 100),
        saturation: Math.round(meanSat * 100),
        grain: grainAmt,
      },
    };
  };

  const synthesizeDeterministicCreatorStyle = (name: string) => {
    const clean = name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 80);
    const hHex = crypto.createHash('sha256').update(clean.toLowerCase()).digest();
    const pick = (idx: number, lo: number, hi: number) => lo + (hHex[idx] / 255) * (hi - lo);
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const warm = pick(0, -0.22, 0.28);
    const contrast = pick(1, -0.14, 0.28);
    const matte = hHex[2] % 3 === 0 ? pick(3, 0.08, 0.22) : pick(3, -0.18, 0.04);
    const isMono = hHex[4] % 7 === 0;
    const sat = isMono ? 0 : pick(5, -0.22, 0.16);
    const vib = isMono ? 0 : pick(6, 0.06, 0.26);
    const grain = Math.round(pick(7, 8, 34));
    const shH = warm >= 0 ? 204 : 230;
    const hiH = warm >= 0 ? 40 : 190;
    const palette = isMono
      ? ['#111113', '#3f3f46', '#71717a', '#a1a1aa', '#f4f4f5']
      : warm >= 0
      ? ['#131820', '#2b4555', '#8c6d53', '#d49a6a', '#f6e2c4']
      : ['#0b1320', '#1d3557', '#457b9d', '#a8dadc', '#f1faee'];
    return {
      name: clean,
      category: isMono ? 'Monochrome Editorial' : warm > 0.08 ? 'Warm Cinematic Analog' : 'Cool Modern Colorist',
      rationale: `Calibrated tonal balance, ${matte > 0.05 ? 'gentle matte black roll-off' : 'crisp shadow anchoring'}, ${isMono ? 'silver-gelatin 8-channel contrast' : warm > 0 ? 'warm highlight separation' : 'cool atmospheric highlights'}, and ${grain}% film texture inspired by ${clean}.`,
      palette,
      sliders: {
        co: r2(contrast),
        hi: r2(pick(8, -0.24, 0.06)),
        sh: r2(pick(9, -0.12, 0.24)),
        wh: r2(pick(10, -0.06, 0.16)),
        bl: r2(matte),
        te: isMono ? 0 : r2(warm),
        ti: isMono ? 0 : r2(pick(11, -0.08, 0.1)),
        vi: r2(vib),
        sa: r2(sat),
        cy: r2(pick(12, -0.08, 0.22)),
        tx: r2(pick(13, 0.02, 0.18)),
        dh: r2(pick(14, -0.05, 0.16)),
        vg: r2(pick(15, -0.24, -0.05)),
      },
      pts: [
        [0, matte > 0.05 ? Math.round(matte * 0.35 * 1000) / 1000 : 0],
        [0.25, r2(0.24 - contrast * 0.05 + Math.max(0, matte) * 0.06)],
        [0.5, 0.51],
        [0.75, r2(0.76 + contrast * 0.04)],
        [1, matte > 0.08 ? 0.96 : 1],
      ],
      lrc: isMono
        ? {
            bw_on: 1,
            bw_r: 20,
            bw_o: 18,
            bw_y: 10,
            bw_g: -4,
            bw_a: -16,
            bw_b: -32,
            grain_amt: grain,
            halation: 0,
            pro_mist: matte > 0.05 ? 10 : 4,
          }
        : {
            bw_on: 0,
            grain_amt: grain,
            halation: warm > 0.08 ? 16 : 6,
            pro_mist: matte > 0.05 ? 14 : 5,
            cg_sh_h: shH,
            cg_sh_s: 16,
            cg_hi_h: hiH,
            cg_hi_s: 18,
          },
    };
  };

  app.post('/api/ai/creator-style', async (req: Request, res: Response) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const mode = body.mode === 'url' ? 'url' : 'name';

      if (mode === 'name') {
        const rawName = String(body.name || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 80);
        if (rawName.length < 2) {
          res.status(400).json({ error: 'Enter at least 2 characters for the creator or editor name.' });
          return;
        }
        const fallback = synthesizeDeterministicCreatorStyle(rawName);
        const reqEng = String(body.engine || 'auto').toLowerCase();
        if (reqEng === 'builtin') {
          res.json({ ok: true, source: 'catalog-synthesis', creator: fallback });
          return;
        }
        if (reqEng === 'openai') {
          const oaiKey = resolveOpenAiApiKey(body);
          if (oaiKey) {
            try {
              const rOai = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${oaiKey}` },
                body: JSON.stringify({
                  model: String(body.cloudModel || 'gpt-4o-mini').trim(),
                  response_format: { type: 'json_object' },
                  messages: [{
                    role: 'user',
                    content: `Analyze the photographic / color-grading aesthetic of "${rawName}". Return JSON {category, rationale, palette:string[], sliders:{co,hi,sh,wh,bl,te,ti,vi,sa,cy,tx,dh,vg}, lrc:{grain_amt,halation,pro_mist,cg_sh_h,cg_sh_s,cg_hi_h,cg_hi_s}}.`,
                  }],
                }),
              });
              const jo: any = await rOai.json().catch(() => ({}));
              const parsed = JSON.parse(jo?.choices?.[0]?.message?.content || '{}');
              const sl = parsed.sliders || {};
              const lrc = parsed.lrc || {};
              const pal = Array.isArray(parsed.palette) ? parsed.palette.map((c: any) => String(c || '').trim()).filter((c: string) => /^#[0-9a-fA-F]{6}$/.test(c)).slice(0, 5) : [];
              res.json({
                ok: true,
                source: 'openai-style-analysis',
                creator: {
                  name: rawName,
                  category: String(parsed.category || fallback.category).slice(0, 50),
                  rationale: String(parsed.rationale || fallback.rationale).slice(0, 240),
                  palette: pal.length >= 3 ? pal : fallback.palette,
                  sliders: { ...fallback.sliders, ...Object.fromEntries(Object.entries(sl).map(([k, v]) => [k, cl(v, -1, 0.5)])) },
                  pts: fallback.pts,
                  lrc: { ...fallback.lrc, ...lrc },
                },
              });
              return;
            } catch {}
          }
        }
        const apiKey = resolveGeminiApiKey(body);
        if (!apiKey) {
          res.json({ ok: true, source: 'catalog-synthesis', creator: fallback });
          return;
        }
        try {
          const ai = createGenAiClient(apiKey);
          const response = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite-preview',
            contents:
              `Analyze the signature photographic / cinematic color-grading aesthetic of "${rawName}". ` +
              `Return calibrated normalized Photorium grading parameters (note: most sliders are -0.45 to +0.45 except saturation up to -1.0 for B&W), a 5-swatch hex palette, grain/halation values (0-50), and a concise 1-sentence rationale.`,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                  palette: { type: Type.ARRAY, items: { type: Type.STRING } },
                  sliders: {
                    type: Type.OBJECT,
                    properties: {
                      co: { type: Type.NUMBER },
                      hi: { type: Type.NUMBER },
                      sh: { type: Type.NUMBER },
                      wh: { type: Type.NUMBER },
                      bl: { type: Type.NUMBER },
                      te: { type: Type.NUMBER },
                      ti: { type: Type.NUMBER },
                      vi: { type: Type.NUMBER },
                      sa: { type: Type.NUMBER },
                      cy: { type: Type.NUMBER },
                      tx: { type: Type.NUMBER },
                      dh: { type: Type.NUMBER },
                      vg: { type: Type.NUMBER },
                    },
                  },
                  lrc: {
                    type: Type.OBJECT,
                    properties: {
                      grain_amt: { type: Type.NUMBER },
                      halation: { type: Type.NUMBER },
                      pro_mist: { type: Type.NUMBER },
                      cg_sh_h: { type: Type.NUMBER },
                      cg_sh_s: { type: Type.NUMBER },
                      cg_hi_h: { type: Type.NUMBER },
                      cg_hi_s: { type: Type.NUMBER },
                    },
                  },
                },
                required: ['category', 'rationale', 'palette', 'sliders'],
              },
            },
          });
          const parsed = JSON.parse((response.text ?? '{}').trim());
          const sl = parsed.sliders || {};
          const lrc = parsed.lrc || {};
          const pal = Array.isArray(parsed.palette)
            ? parsed.palette.map((c: any) => String(c || '').trim()).filter((c: string) => /^#[0-9a-fA-F]{6}$/.test(c)).slice(0, 5)
            : [];
          res.json({
            ok: true,
            source: 'gemini-style-analysis',
            creator: {
              name: rawName,
              category: String(parsed.category || fallback.category).slice(0, 50),
              rationale: String(parsed.rationale || fallback.rationale).slice(0, 240),
              palette: pal.length >= 3 ? pal : fallback.palette,
              sliders: {
                co: cl(sl.co ?? fallback.sliders.co, -0.5, 0.5),
                hi: cl(sl.hi ?? fallback.sliders.hi, -0.5, 0.5),
                sh: cl(sl.sh ?? fallback.sliders.sh, -0.5, 0.5),
                wh: cl(sl.wh ?? fallback.sliders.wh, -0.4, 0.4),
                bl: cl(sl.bl ?? fallback.sliders.bl, -0.45, 0.45),
                te: cl(sl.te ?? fallback.sliders.te, -0.45, 0.45),
                ti: cl(sl.ti ?? fallback.sliders.ti, -0.35, 0.35),
                vi: cl(sl.vi ?? fallback.sliders.vi, -0.4, 0.45),
                sa: cl(sl.sa ?? fallback.sliders.sa, -1.0, 0.45),
                cy: cl(sl.cy ?? fallback.sliders.cy, -0.35, 0.45),
                tx: cl(sl.tx ?? fallback.sliders.tx, -0.25, 0.35),
                dh: cl(sl.dh ?? fallback.sliders.dh, -0.25, 0.35),
                vg: cl(sl.vg ?? fallback.sliders.vg, -0.45, 0.2),
              },
              pts: fallback.pts,
              lrc: {
                grain_amt: Math.round(cl(lrc.grain_amt ?? fallback.lrc.grain_amt, 0, 55)),
                halation: Math.round(cl(lrc.halation ?? fallback.lrc.halation, 0, 45)),
                pro_mist: Math.round(cl(lrc.pro_mist ?? fallback.lrc.pro_mist, 0, 45)),
                cg_sh_h: Math.round(cl(lrc.cg_sh_h ?? fallback.lrc.cg_sh_h, 0, 360)),
                cg_sh_s: Math.round(cl(lrc.cg_sh_s ?? fallback.lrc.cg_sh_s, 0, 50)),
                cg_hi_h: Math.round(cl(lrc.cg_hi_h ?? fallback.lrc.cg_hi_h, 0, 360)),
                cg_hi_s: Math.round(cl(lrc.cg_hi_s ?? fallback.lrc.cg_hi_s, 0, 50)),
              },
            },
          });
          return;
        } catch {
          res.json({ ok: true, source: 'catalog-synthesis', creator: fallback });
          return;
        }
      }

      // Option B: Safe Public URL metadata + visual thumbnail analysis
      const rawUrl = String(body.url || '').trim();
      const check = await validatePublicExternalUrl(rawUrl);
      if (!check.ok || !check.url) {
        res.status(400).json({ error: check.error || 'Invalid URL' });
        return;
      }

      const host = check.url.hostname.toLowerCase();
      let pageTitle = '';
      let authorName = '';
      let thumbUrl = '';

      // Official public oEmbed lookup for YouTube / Vimeo links when applicable
      if (host === 'www.youtube.com' || host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtu.be') {
        const oeUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(check.url.toString())}&format=json`;
        const oeRes = await fetchBoundedPublic(oeUrl, 128 * 1024, 'application/json');
        if (oeRes.ok && oeRes.buf) {
          try {
            const oj = JSON.parse(oeRes.buf.toString('utf8'));
            pageTitle = String(oj.title || '').slice(0, 120);
            authorName = String(oj.author_name || '').slice(0, 80);
            thumbUrl = String(oj.thumbnail_url || '');
          } catch {}
        }
      } else if (host === 'vimeo.com' || host === 'www.vimeo.com') {
        const oeUrl = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(check.url.toString())}`;
        const oeRes = await fetchBoundedPublic(oeUrl, 128 * 1024, 'application/json');
        if (oeRes.ok && oeRes.buf) {
          try {
            const oj = JSON.parse(oeRes.buf.toString('utf8'));
            pageTitle = String(oj.title || '').slice(0, 120);
            authorName = String(oj.author_name || '').slice(0, 80);
            thumbUrl = String(oj.thumbnail_url || '');
          } catch {}
        }
      }

      if (!thumbUrl) {
        const pageRes = await fetchBoundedPublic(check.url.toString(), 512 * 1024, 'text/html,application/xhtml+xml');
        if (pageRes.ok && pageRes.buf) {
          if (pageRes.contentType.startsWith('image/')) {
            const visual = await extractStyleFromImageBuffer(pageRes.buf);
            const fallbackName = String(body.customName || path.basename(check.url.pathname) || host).slice(0, 60);
            res.json({
              ok: true,
              source: 'direct-image-url',
              creator: {
                name: fallbackName,
                category: 'Sampled Reference Image',
                rationale: `Extracted directly from reference image (${check.url.hostname}): shadow floor ${visual.metrics.shadowFloor}%, highlight peak ${visual.metrics.highlightPeak}%, grain ${visual.metrics.grain}%.`,
                sourceUrl: check.url.toString(),
                ...visual,
              },
            });
            return;
          }
          const html = pageRes.buf.toString('utf8');
          const tMatch = /<title[^>]*>([^<]{1,200})<\/title>/i.exec(html);
          pageTitle = decodeHtmlEntities(extractMetaTag(html, ['og:title', 'twitter:title']) || (tMatch ? tMatch[1] : ''));
          authorName = decodeHtmlEntities(extractMetaTag(html, ['author', 'og:site_name', 'twitter:creator']));
          const rawOgImg = extractMetaTag(html, ['og:image', 'og:image:secure_url', 'twitter:image']);
          if (rawOgImg) {
            try {
              thumbUrl = new URL(rawOgImg, check.url).toString();
            } catch {}
          }
        }
      }

      if (thumbUrl) {
        const imgRes = await fetchBoundedPublic(thumbUrl, 2 * 1024 * 1024, 'image/*');
        if (imgRes.ok && imgRes.buf && imgRes.buf.length > 200) {
          try {
            const visual = await extractStyleFromImageBuffer(imgRes.buf);
            const resolvedName = String(body.customName || authorName || pageTitle || host).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);
            res.json({
              ok: true,
              source: 'url-visual-sampling',
              creator: {
                name: resolvedName || host,
                category: authorName ? `Creator · ${authorName.slice(0, 32)}` : `Sampled from ${host}`,
                rationale: `Sampled public visual metadata${pageTitle ? ` ("${pageTitle.slice(0, 48)}")` : ''}: contrast ${visual.metrics.contrast}, warmth ${visual.metrics.warmth}, grain texture ${visual.metrics.grain}%.`,
                sourceUrl: check.url.toString(),
                ...visual,
              },
            });
            return;
          } catch {}
        }
      }

      // Platform / CORS / headless wall blocked visual media scraping -> trigger seamless local clip/frame drop fallback in UI
      res.json({
        ok: true,
        corsRestrictedFallback: true,
        message: 'Platform restricted direct media sampling from that link. Drop a video clip (.mp4/.mov/.webm) or sample frame image below to sample true pixel color, tone curves, and grain directly in your browser.',
        suggestedName: String(body.customName || authorName || pageTitle || host.replace(/^www\./, '')).slice(0, 60),
      });
    } catch (err: any) {
      res.status(500).json({ error: `Creator style analysis failed: ${err?.message || err}` });
    }
  });

  app.post('/api/ai/analyze-region', async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const dataUrl = String(body.imageDataUrl || '');
      const prompt = String(body.prompt || '').trim();
      const mode = String(body.mode || 'inspect').trim();
      const backend = String(body.backend || 'keyword').trim();
      const cloudOptIn = Boolean(body.cloudOptIn);

      if (!dataUrl.startsWith('data:image/')) {
        res.status(400).json({ error: 'Selected region imageDataUrl is required.' });
        return;
      }
      const b64 = dataUrl.split(',')[1] || '';
      const rawBuf = Buffer.from(b64, 'base64');
      if (!rawBuf.length || rawBuf.length > 6 * 1024 * 1024) {
        res.status(400).json({ error: 'Region image payload is invalid or exceeds 6 MB.' });
        return;
      }

      const { data: rgb, info } = await sharp(rawBuf, { failOn: 'none' })
        .resize(128, 128, { fit: 'inside', withoutEnlargement: true })
        .removeAlpha()
        .toColorspace('srgb')
        .raw()
        .toBuffer({ resolveWithObject: true });

      const w = Math.max(1, info.width);
      const h = Math.max(1, info.height);
      const n = w * h;
      const lum = new Float32Array(n);
      let sumL = 0;
      let darkPx = 0;
      let lightPx = 0;
      let satPx = 0;
      let edgeCount = 0;

      for (let i = 0; i < n; i++) {
        const k = i * 3;
        const r = rgb[k] / 255;
        const g = rgb[k + 1] / 255;
        const b = rgb[k + 2] / 255;
        const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        lum[i] = y;
        sumL += y;
        if (y < 0.35) darkPx++;
        if (y > 0.72) lightPx++;
        const spread = Math.max(r, g, b) - Math.min(r, g, b);
        if (spread > 0.2) satPx++;
      }

      const rowDark = new Float32Array(h);
      for (let y = 0; y < h; y++) {
        let rc = 0;
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (lum[i] < 0.42) rc++;
          if (x > 0 && y > 0) {
            const gx = Math.abs(lum[i] - lum[i - 1]);
            const gy = Math.abs(lum[i] - lum[i - w]);
            if (gx + gy > 0.24) edgeCount++;
          }
        }
        rowDark[y] = rc / w;
      }

      const meanLum = sumL / n;
      const darkFrac = darkPx / n;
      const lightFrac = lightPx / n;
      const satFrac = satPx / n;
      const edgeDensity = edgeCount / n;
      const aspect = w / h;

      let rowTransitions = 0;
      for (let y = 1; y < h; y++) {
        if ((rowDark[y] > 0.08) !== (rowDark[y - 1] > 0.08)) rowTransitions++;
      }

      let detectedType: 'signature' | 'text' | 'stamp' | 'subject' | 'scene' = 'subject';
      let confidence = 0.74;
      if (lightFrac > 0.45 && darkFrac > 0.03 && darkFrac < 0.35 && satFrac < 0.16 && edgeDensity > 0.06) {
        detectedType = aspect > 1.8 && rowTransitions <= 4 ? 'signature' : rowTransitions >= 4 ? 'text' : 'signature';
        confidence = 0.86;
      } else if (satFrac > 0.22 && lightFrac > 0.25 && edgeDensity > 0.11 && Math.abs(aspect - 1) < 0.65) {
        detectedType = 'stamp';
        confidence = 0.84;
      } else if (edgeDensity > 0.14 && satFrac < 0.2) {
        detectedType = 'text';
        confidence = 0.79;
      } else if (satFrac > 0.3 && edgeDensity < 0.09) {
        detectedType = 'scene';
        confidence = 0.72;
      }

      const stats = {
        width: w,
        height: h,
        meanLuminancePct: Math.round(meanLum * 100),
        saturationPct: Math.round(satFrac * 100),
        edgeDensityPct: Math.round(edgeDensity * 100),
      };

      const suggestedActions =
        detectedType === 'signature'
          ? ['copy_signature', 'replace_text', 'extract_cutout', 'ask_ai']
          : detectedType === 'stamp'
          ? ['copy_stamp', 'extract_cutout', 'copy_selection', 'ask_ai']
          : detectedType === 'text'
          ? ['replace_text', 'copy_selection', 'extract_cutout', 'ask_ai']
          : ['ask_ai', 'crop_selection', 'extract_cutout', 'erase_object'];

      const suggestedTweaks: Record<string, number> = {};
      if (meanLum < 0.3) suggestedTweaks.sh = 0.25;
      else if (meanLum > 0.8) suggestedTweaks.hi = -0.22;
      if (edgeDensity < 0.06) suggestedTweaks.cy = 0.18;
      if (satFrac < 0.15 && detectedType === 'scene') suggestedTweaks.vi = 0.2;

      let aiReply = '';
      if (mode === 'ask' && backend !== 'builtin' && backend !== 'keyword') {
        const mimeType = dataUrl.slice(0, 32).includes('png') ? 'image/png' : 'image/jpeg';
        const sysQ =
          prompt ||
          'Analyze this cropped photo region concisely: describe what is visible, identify any text/signature/stamp or subject quality issues, and recommend 1-3 exact lighting or color adjustments.';
        if (backend === 'openai' && cloudOptIn) {
          const oaiKey = resolveOpenAiApiKey(body);
          if (oaiKey) {
            try {
              const rOai = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${oaiKey}` },
                body: JSON.stringify({
                  model: String(body.cloudModel || 'gpt-4o-mini').trim(),
                  messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: dataUrl } }, { type: 'text', text: sysQ }] }],
                }),
              });
              const jo: any = await rOai.json().catch(() => ({}));
              aiReply = String(jo?.choices?.[0]?.message?.content || '').trim();
            } catch {}
          }
        } else if (backend === 'local' && body.localEndpoint) {
          const epCheck = validateLocalLlmEndpoint(String(body.localEndpoint));
          if (epCheck.ok && epCheck.url) {
            try {
              const rLoc = await fetch(epCheck.url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  model: String(body.localModel || 'llama3.2-vision').trim(),
                  messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: dataUrl } }, { type: 'text', text: sysQ }] }],
                }),
              });
              const jl: any = await rLoc.json().catch(() => ({}));
              aiReply = String(jl?.choices?.[0]?.message?.content || '').trim();
            } catch {}
          }
        } else if (cloudOptIn && (backend === 'cloud' || backend === 'gemini' || backend === 'auto')) {
          const key = resolveGeminiApiKey(body);
          if (key) {
            try {
              const ai = createGenAiClient(key);
              const resp = await Promise.race([
                ai.models.generateContent({
                  model: String(body.cloudModel || process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite').trim(),
                  contents: [
                    { inlineData: { mimeType, data: b64 } },
                    { text: sysQ },
                  ],
                }),
                new Promise<any>((_, rej) => setTimeout(() => rej(new Error('Gemini region timeout')), 10000)),
              ]);
              aiReply = String(resp?.text || '').trim();
            } catch {}
          }
        }
      }

      if (!aiReply) {
        const typeDesc: Record<string, string> = {
          signature: 'Handwritten stroke / signature region on a high-contrast background — ideal for transparent Signature Extraction or Export Watermarking.',
          text: 'Text / typography region detected — ready for non-destructive Edit / Replace Text or clean clipboard capture.',
          stamp: 'Seal, emblem, or crisp graphic stamp detected — ready for transparent Stamp Extraction and reusable Mark placement.',
          subject: `Focused subject (${stats.edgeDensityPct}% detail density, ${stats.meanLuminancePct}% brightness) — great for AI inspection, Crop, Cutout Extraction, or Object Erase.`,
          scene: `Atmospheric / tonal area (${stats.meanLuminancePct}% avg luma, ${stats.saturationPct}% vivid pixels) — ideal for localized lighting, clarity, or crop framing.`,
        };
        aiReply = prompt
          ? `Region insight (${detectedType}): ${typeDesc[detectedType]} For "${prompt}", recommended tweaks: ${
              Object.keys(suggestedTweaks).length
                ? Object.entries(suggestedTweaks)
                    .map(([k, v]) => `${k === 'sh' ? 'Shadows' : k === 'hi' ? 'Highlights' : k === 'cy' ? 'Clarity' : 'Vibrance'} ${v > 0 ? '+' : ''}${Math.round(v * 100)}`)
                    .join(', ')
                : 'balanced tone & clarity'
            }.`
          : typeDesc[detectedType];
      }

      res.json({
        ok: true,
        detectedType,
        confidence,
        summary: aiReply,
        suggestedActions,
        suggestedTweaks,
        stats,
      });
    } catch (err: any) {
      res.status(500).json({ error: `Region analysis failed: ${err?.message || err}` });
    }
  });

  app.post('/api/support/chat', async (req: Request, res: Response) => {
    try {
      const o = req.body || {};
      const categoryId = String(o.categoryId || 'general');
      const categoryLabel = String(o.categoryLabel || 'Support');
      const message = String(o.message || '').trim();
      if (!message) {
        res.status(400).json({ error: 'message is required' });
        return;
      }
      try {
        db.prepare(`INSERT INTO support_tickets(category_id, category_label, message, user_email, user_uid, platform) VALUES (?, ?, ?, ?, ?, ?)`).run(
          categoryId,
          categoryLabel,
          message,
          String(o.userEmail || ''),
          String(o.userUid || ''),
          String(o.platform || 'web')
        );
      } catch {}

      let aiReply = '';
      const key = resolveGeminiApiKey(o);
      if (key) {
        try {
          const ai = createGenAiClient(key);
          const prompt = `You are Photorium Pro Studio's AI Support Assistant. The user is asking about category "${categoryLabel}" (ID: ${categoryId}). Message: "${message}". Provide a clear, polite, actionable, and expert response in clean English, helping them troubleshoot tools, filters, CPL reflections, object eraser, 7-day trials, Whop subscriptions ($10/mo or $100/yr), app downloads (Windows/Android/iOS), or RAW workflows. Mention support email photorium.app.help@gmail.com if human escalation is needed.`;
          const resp = await ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
          });
          aiReply = String(resp?.text || '').trim();
        } catch {}
      }

      if (!aiReply) {
        const low = message.toLowerCase();
        if (low === 'hi' || low === 'hello' || low === 'hey' || low === 'sup' || low.includes('greetings')) {
          aiReply = `Hello! I am your Photorium Pro AI Support Assistant. I am here to help you instantly with editing tools, CPL reflection removal, Object Eraser, 7-day free trials, Whop subscriptions, or downloading/installing Photorium across Web, ZIP, Android, and iOS. What can I help you with today?`;
        } else if (categoryId === 'complaint' || low.includes('complaint') || low.includes('don\'t like') || low.includes('bad')) {
          aiReply = `We appreciate your honest feedback regarding ${categoryLabel}. We take all user feedback seriously to keep Photorium pro-grade. If this concerns a specific tool or workflow, you can click "Email Support (Gmail)" below to message us directly at photorium.app.help@gmail.com so we can investigate and resolve it immediately.`;
        } else if (categoryId === 'feature_request' || low.includes('feature') || low.includes('add') || low.includes('request')) {
          aiReply = `Thank you for your feature request! We continually upgrade Photorium across Web, ZIP, Android, and iOS. Your suggestion has been logged for our engineering roadmap. You can also email detailed suggestions to photorium.app.help@gmail.com.`;
        } else if (categoryId === 'bug' || low.includes('bug') || low.includes('not working') || low.includes('error') || low.includes('fail')) {
          aiReply = `Sorry to hear you encountered an issue with ${categoryLabel}. Please ensure your API key or Local AI server is connected, or that you are using built-in offline tools. If a tool or filter isn't behaving correctly, please escalate to photorium.app.help@gmail.com with your app version and device details.`;
        } else if (categoryId === 'subscription' || low.includes('bill') || low.includes('trial') || low.includes('whop') || low.includes('subscription') || low.includes('price')) {
          aiReply = `Photorium offers a 7-day free trial (device and account locked) and two Whop plans at https://whop.com/photorium-2/photorium-subscription/: Monthly Plan ($10/month) and Annual Plan ($100/year — Save $20/yr). Active subscribers get 50% grandfather rate protection. Enter your Membership ID (mem_...) in Account Settings to activate!`;
        } else if (categoryId === 'download' || low.includes('download') || low.includes('apk') || low.includes('ios') || low.includes('windows') || low.includes('install')) {
          aiReply = `Photorium is fully synchronized across 4 targets: Web App, ZIP Package (/api/desktop/export.zip), Android APK (/download/photorium.apk, minSDK 29 for Android 10 to 15+), and iOS IPA. For installation assistance, check the Release & Analytics tab or email photorium.app.help@gmail.com.`;
        } else if (categoryId === 'tool_guide' || low.includes('how to') || low.includes('guide') || low.includes('use')) {
          aiReply = `Photorium features a WebGL2 Develop darkroom, CPL Polarizer water/glass glare reduction, Samsung-style Object Eraser (Tap/Lasso/Brush), and Optical Lens Filters. Select any tool in Develop to get started!`;
        } else {
          aiReply = `I understand you're asking about "${message}". For dedicated assistance with ${categoryLabel}, you can chat with me here or click "Email Support (Gmail)" below to message us directly at photorium.app.help@gmail.com.`;
        }
      }

      res.json({ ok: true, reply: aiReply, category: categoryLabel });
    } catch (err: any) {
      res.status(500).json({ error: `Support chat failed: ${err?.message || err}` });
    }
  });
}
