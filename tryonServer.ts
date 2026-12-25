import crypto from 'crypto';
import dns from 'dns/promises';
import fs from 'fs';
import net from 'net';
import path from 'path';
import express, { Express, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

type TryOnProviderName = 'fashn' | 'fal' | 'replicate';
type TryOnJobStatus = 'queued' | 'processing' | 'completed' | 'failed';
type GarmentCategory = 'ladies-unstitched-suits' | 'kids-jodhpuri-suits' | 'general';

interface StoredPhoto {
  id: string;
  tokenHash: string;
  buffer: Buffer;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  createdAt: number;
  expiresAt: number;
}

interface TryOnJob {
  id: string;
  photoId: string;
  tokenHash: string;
  productId: string;
  productTitle: string;
  provider: TryOnProviderName;
  status: TryOnJobStatus;
  stageMessage: string;
  resultDataUrl?: string;
  resultMimeType?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
}

interface TryOnMountOptions {
  baseDir: string;
  uploadsDir: string;
  getGeminiClient: () => GoogleGenAI;
}

const PHOTO_TTL_MS = 20 * 60 * 1000; // 20 minutes auto-deletion
const MAX_PHOTOS_IN_MEMORY = 60;
const MAX_JOBS_IN_MEMORY = 100;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB cap
const PROVIDER_TIMEOUT_MS = 120_000;

const photoVault = new Map<string, StoredPhoto>();
const jobVault = new Map<string, TryOnJob>();
const activeDedupeMap = new Map<string, string>(); // `${photoId}:${productId}` -> jobId
const ipRateWindows = new Map<string, number[]>();

const REPLICATE_IDM_VTON_VERSION =
  'c871bb9b046607b680449ecbae55fd8c6d945e0a1948644bf2361b3d021d3ff4';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function tokensMatch(providedToken: string | undefined, expectedHash: string): boolean {
  if (!providedToken || providedToken.length < 16 || providedToken.length > 256) return false;
  const candidateHash = hashToken(providedToken);
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function extractCallerToken(req: Request): string | undefined {
  const headerToken = req.headers['x-tryon-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const bodyToken = (req.body as { sessionToken?: unknown } | undefined)?.sessionToken;
  if (typeof bodyToken === 'string' && bodyToken.trim()) {
    return bodyToken.trim();
  }
  return undefined;
}

function detectImageMime(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function enforceRateLimit(req: Request, maxRequests: number, windowMs: number): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const timestamps = (ipRateWindows.get(ip) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    ipRateWindows.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  ipRateWindows.set(ip, timestamps);
  return true;
}

function sweepExpiredVault(): void {
  const now = Date.now();
  for (const [id, photo] of photoVault.entries()) {
    if (photo.expiresAt <= now) {
      photoVault.delete(id);
    }
  }
  for (const [id, job] of jobVault.entries()) {
    if (job.expiresAt <= now) {
      jobVault.delete(id);
      const dedupeKey = `${job.photoId}:${job.productId}`;
      if (activeDedupeMap.get(dedupeKey) === id) {
        activeDedupeMap.delete(dedupeKey);
      }
    }
  }
  for (const [ip, list] of ipRateWindows.entries()) {
    const fresh = list.filter((t) => now - t < 10 * 60 * 1000);
    if (fresh.length === 0) ipRateWindows.delete(ip);
    else ipRateWindows.set(ip, fresh);
  }
}

function evictOldestIfNeeded<T extends { createdAt: number }>(map: Map<string, T>, max: number): void {
  while (map.size >= max) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [k, v] of map.entries()) {
      if (v.createdAt < oldestTime) {
        oldestTime = v.createdAt;
        oldestKey = k;
      }
    }
    if (!oldestKey) break;
    map.delete(oldestKey);
  }
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::' || normalized.startsWith('fc') || normalized.startsWith('fd') || normalized.startsWith('fe80:')) {
    return true;
  }
  if (normalized.startsWith('::ffff:')) {
    return isPrivateOrBlockedIp(normalized.slice(7));
  }
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  return false;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP(S) image URLs are allowed.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Blocked unsafe host for image fetch.');
  }
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('Blocked private network address for image fetch.');
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateOrBlockedIp(r.address))) {
    throw new Error('Image host resolved to a restricted network address.');
  }
  return parsed;
}

async function fetchExternalImageAsDataUrl(urlStr: string, maxRedirects = 2): Promise<{ dataUrl: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  let currentUrl = urlStr;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeExternalUrl(currentUrl);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    try {
      const resp = await fetch(safeUrl, {
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { 'User-Agent': 'StylesIndia-TryOn/1.0' },
      });
      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (!location || hop === maxRedirects) {
          throw new Error('Too many redirects while loading product image.');
        }
        currentUrl = new URL(location, safeUrl).toString();
        continue;
      }
      if (!resp.ok) {
        throw new Error(`Unable to fetch image (HTTP ${resp.status}).`);
      }
      const declaredLength = Number(resp.headers.get('content-length') || '0');
      if (declaredLength > MAX_IMAGE_BYTES) {
        throw new Error('Image exceeds the 5 MB limit.');
      }
      const buffer = Buffer.from(await resp.arrayBuffer());
      if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
        throw new Error('Fetched image is empty or exceeds 5 MB.');
      }
      const mimeType = detectImageMime(buffer);
      if (!mimeType) {
        throw new Error('Fetched file is not a valid JPG, PNG, or WebP image.');
      }
      return {
        dataUrl: `data:${mimeType};base64,${buffer.toString('base64')}`,
        mimeType,
      };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Failed to load image.');
}

async function resolveProductImageToDataUrl(
  rawProductImage: string,
  baseDir: string,
  uploadsDir: string
): Promise<{ dataUrl: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  const cleaned = rawProductImage.trim();
  if (!cleaned) {
    throw new Error('Product image URL is missing.');
  }

  if (/^https?:\/\//i.test(cleaned)) {
    return fetchExternalImageAsDataUrl(cleaned);
  }

  if (!cleaned.startsWith('/')) {
    throw new Error('Unsupported product image path format.');
  }

  const relativePath = decodeURIComponent(cleaned.split('?')[0].replace(/^\/+/, ''));
  const candidateMappings: { root: string; rel: string }[] = [];

  if (relativePath.startsWith('uploads/')) {
    candidateMappings.push({ root: path.resolve(uploadsDir), rel: relativePath.slice('uploads/'.length) });
  } else if (relativePath.startsWith('src/assets/')) {
    candidateMappings.push(
      { root: path.resolve(baseDir, 'src/assets'), rel: relativePath.slice('src/assets/'.length) },
      { root: path.resolve(baseDir, 'dist/src/assets'), rel: relativePath.slice('src/assets/'.length) }
    );
  } else if (relativePath.startsWith('assets/')) {
    candidateMappings.push(
      { root: path.resolve(baseDir, 'public/assets'), rel: relativePath.slice('assets/'.length) },
      { root: path.resolve(baseDir, 'dist/assets'), rel: relativePath.slice('assets/'.length) }
    );
  } else {
    throw new Error('Unsupported local product image location.');
  }

  for (const mapping of candidateMappings) {
    const resolved = path.resolve(mapping.root, mapping.rel);
    if (!resolved.startsWith(mapping.root + path.sep)) {
      continue;
    }
    try {
      const stat = await fs.promises.stat(resolved);
      if (!stat.isFile() || stat.size === 0 || stat.size > MAX_IMAGE_BYTES) continue;
      const buf = await fs.promises.readFile(resolved);
      const mimeType = detectImageMime(buf);
      if (!mimeType) continue;
      return {
        dataUrl: `data:${mimeType};base64,${buf.toString('base64')}`,
        mimeType,
      };
    } catch {
      // try next mapped path
    }
  }

  throw new Error('Selected product image could not be found on the server.');
}

function getConfiguredProvider(): {
  provider: TryOnProviderName | null;
  availableProviders: TryOnProviderName[];
  labels: Record<TryOnProviderName, string>;
} {
  const labels: Record<TryOnProviderName, string> = {
    fashn: 'FASHN AI (tryon-v1.6)',
    fal: 'fal.ai (FASHN tryon-v1.6)',
    replicate: 'Replicate (IDM-VTON)',
  };
  const availableProviders: TryOnProviderName[] = [];
  if (process.env.FASHN_API_KEY?.trim()) availableProviders.push('fashn');
  if (process.env.FAL_KEY?.trim()) availableProviders.push('fal');
  if (process.env.REPLICATE_API_TOKEN?.trim()) availableProviders.push('replicate');

  const preferred = (process.env.VIRTUAL_TRYON_PROVIDER || '').trim().toLowerCase() as TryOnProviderName;
  if (preferred && availableProviders.includes(preferred)) {
    return { provider: preferred, availableProviders, labels };
  }
  return {
    provider: availableProviders[0] || null,
    availableProviders,
    labels,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapCategoryForProvider(categorySlug: string): GarmentCategory {
  if (categorySlug === 'ladies-unstitched-suits') return 'ladies-unstitched-suits';
  if (categorySlug === 'kids-jodhpuri-suits') return 'kids-jodhpuri-suits';
  return 'general';
}

async function runFashnTryOn(params: {
  personDataUrl: string;
  garmentDataUrl: string;
  category: GarmentCategory;
  onStage: (msg: string) => void;
}): Promise<{ dataUrl: string; mimeType: string }> {
  const apiKey = process.env.FASHN_API_KEY?.trim();
  if (!apiKey) throw new Error('FASHN_API_KEY is not configured.');

  const fashnCategory = params.category === 'kids-jodhpuri-suits' ? 'tops' : 'one-pieces';
  params.onStage('Submitting your photo & garment to FASHN AI...');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30_000);
  let runJson: { id?: string; error?: string };
  try {
    const runResp = await fetch('https://api.fashn.ai/v1/run', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model_name: 'tryon-v1.6',
        inputs: {
          model_image: params.personDataUrl,
          product_image: params.garmentDataUrl,
          category: fashnCategory,
          mode: 'quality',
        },
      }),
    });
    runJson = (await runResp.json().catch(() => ({}))) as { id?: string; error?: string };
    if (!runResp.ok || !runJson.id) {
      throw new Error(runJson.error || `FASHN AI rejected the request (HTTP ${runResp.status}).`);
    }
  } finally {
    clearTimeout(timer);
  }

  const startedAt = Date.now();
  while (Date.now() - startedAt < PROVIDER_TIMEOUT_MS) {
    await sleep(2200);
    const statusResp = await fetch(`https://api.fashn.ai/v1/status/${encodeURIComponent(runJson.id)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const statusJson = (await statusResp.json().catch(() => ({}))) as {
      status?: string;
      output?: string[];
      error?: string | { message?: string };
    };
    if (!statusResp.ok) {
      throw new Error(`FASHN status check failed (HTTP ${statusResp.status}).`);
    }
    if (statusJson.status === 'in_queue') {
      params.onStage('Waiting in AI atelier queue...');
    } else if (statusJson.status === 'processing') {
      params.onStage('Fitting garment drape, folds & natural lighting...');
    } else if (statusJson.status === 'completed') {
      const outputUrl = statusJson.output?.[0];
      if (!outputUrl) throw new Error('FASHN AI completed without returning an image.');
      params.onStage('Optimizing your final try-on preview...');
      return fetchExternalImageAsDataUrl(outputUrl);
    } else if (statusJson.status === 'failed') {
      const detail =
        typeof statusJson.error === 'string'
          ? statusJson.error
          : statusJson.error?.message || 'FASHN AI failed to generate this try-on.';
      throw new Error(detail);
    }
  }

  throw new Error('Virtual try-on timed out. Please try again with a clearer photo.');
}

async function runFalTryOn(params: {
  personDataUrl: string;
  garmentDataUrl: string;
  category: GarmentCategory;
  onStage: (msg: string) => void;
}): Promise<{ dataUrl: string; mimeType: string }> {
  const falKey = process.env.FAL_KEY?.trim();
  if (!falKey) throw new Error('FAL_KEY is not configured.');

  params.onStage('Rendering virtual try-on with fal.ai FASHN v1.6...');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const resp = await fetch('https://fal.run/fal-ai/fashn/tryon/v1.6', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: `Key ${falKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model_image: params.personDataUrl,
        garment_image: params.garmentDataUrl,
        garment_photo_type: 'auto',
        quality_mode: 'balanced',
        num_samples: 1,
        segmentation_free: true,
        sync_mode: true,
      }),
    });
    const json = (await resp.json().catch(() => ({}))) as {
      images?: { url?: string; content_type?: string }[];
      detail?: string | { msg?: string }[];
      error?: string;
    };
    if (!resp.ok) {
      const detail =
        typeof json.detail === 'string'
          ? json.detail
          : Array.isArray(json.detail)
          ? json.detail.map((d) => d.msg).filter(Boolean).join(' ')
          : json.error || `fal.ai returned HTTP ${resp.status}.`;
      throw new Error(detail);
    }
    const imageUrl = json.images?.[0]?.url;
    if (!imageUrl) throw new Error('fal.ai did not return a generated image.');
    if (imageUrl.startsWith('data:image/')) {
      const mimeMatch = imageUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,/i);
      return { dataUrl: imageUrl, mimeType: mimeMatch?.[1] || 'image/png' };
    }
    params.onStage('Optimizing your final try-on preview...');
    return fetchExternalImageAsDataUrl(imageUrl);
  } finally {
    clearTimeout(timer);
  }
}

async function runReplicateTryOn(params: {
  personDataUrl: string;
  garmentDataUrl: string;
  category: GarmentCategory;
  garmentDescription: string;
  onStage: (msg: string) => void;
}): Promise<{ dataUrl: string; mimeType: string }> {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) throw new Error('REPLICATE_API_TOKEN is not configured.');

  const repCategory = params.category === 'kids-jodhpuri-suits' ? 'upper_body' : 'dresses';
  params.onStage('Submitting prediction to Replicate IDM-VTON...');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30_000);
  let pred: { id?: string; status?: string; output?: string | string[]; error?: string };
  try {
    const resp = await fetch('https://api.replicate.com/v1/predictions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: REPLICATE_IDM_VTON_VERSION,
        input: {
          human_img: params.personDataUrl,
          garm_img: params.garmentDataUrl,
          garment_des: params.garmentDescription.slice(0, 240),
          category: repCategory,
          steps: 30,
          crop: false,
        },
      }),
    });
    pred = (await resp.json().catch(() => ({}))) as typeof pred;
    if (!resp.ok || !pred.id) {
      throw new Error(pred.error || `Replicate rejected the request (HTTP ${resp.status}).`);
    }
  } finally {
    clearTimeout(timer);
  }

  const predictionId = pred.id;
  const startedAt = Date.now();
  while (Date.now() - startedAt < PROVIDER_TIMEOUT_MS) {
    if (pred.status === 'succeeded') {
      const outputUrl = Array.isArray(pred.output) ? pred.output[0] : pred.output;
      if (!outputUrl) throw new Error('Replicate finished without returning an image.');
      params.onStage('Optimizing your final try-on preview...');
      return fetchExternalImageAsDataUrl(outputUrl);
    }
    if (pred.status === 'failed' || pred.status === 'canceled') {
      throw new Error(pred.error || 'Replicate IDM-VTON failed to generate the try-on.');
    }
    await sleep(2500);
    const pollResp = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(predictionId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    pred = (await pollResp.json().catch(() => ({}))) as typeof pred;
    if (!pollResp.ok) {
      throw new Error(`Replicate status check failed (HTTP ${pollResp.status}).`);
    }
    if (pred.status === 'starting') params.onStage('Warming up Replicate GPU atelier...');
    if (pred.status === 'processing') params.onStage('Generating realistic drape & fabric folds...');
  }

  throw new Error('Virtual try-on timed out. Please try again shortly.');
}

export function mountVirtualTryOnRoutes(app: Express, options: TryOnMountOptions): void {
  // Periodic auto-deletion sweep for temporary customer photos & completed results
  const sweepTimer = setInterval(sweepExpiredVault, 60_000);
  if (typeof sweepTimer.unref === 'function') sweepTimer.unref();

  app.get('/api/tryon/status', (_req: Request, res: Response) => {
    const info = getConfiguredProvider();
    res.json({
      configured: Boolean(info.provider),
      provider: info.provider,
      providerLabel: info.provider ? info.labels[info.provider] : null,
      availableProviders: info.availableProviders,
      aiStyleAnalysisConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      photoTtlMinutes: Math.round(PHOTO_TTL_MS / 60_000),
      supportedFormats: ['image/jpeg', 'image/png', 'image/webp'],
      maxFileSizeMb: Math.round(MAX_IMAGE_BYTES / (1024 * 1024)),
      requiredEnvOptions: [
        { key: 'FASHN_API_KEY', provider: 'FASHN AI (tryon-v1.6 — recommended)' },
        { key: 'FAL_KEY', provider: 'fal.ai (FASHN tryon-v1.6)' },
        { key: 'REPLICATE_API_TOKEN', provider: 'Replicate (IDM-VTON)' },
      ],
    });
  });

  // Private temporary upload endpoint — zero disk writes, zero public URLs, strict TTL & ownership token
  app.post(
    '/api/tryon/upload',
    express.json({ limit: '8mb' }),
    (req: Request, res: Response) => {
      if (!enforceRateLimit(req, 20, 10 * 60 * 1000)) {
        return res.status(429).json({ error: 'Too many uploads. Please wait a moment and try again.' });
      }

      const { dataUrl, consentAccepted } = (req.body || {}) as {
        dataUrl?: string;
        consentAccepted?: boolean;
      };

      if (consentAccepted !== true) {
        return res.status(400).json({
          error: 'Please accept the temporary photo processing consent before uploading.',
        });
      }

      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
        return res.status(400).json({ error: 'Please upload a valid JPG, JPEG, PNG, or WebP photo.' });
      }

      const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
      if (!match) {
        return res.status(400).json({ error: 'Unsupported format. Please use JPG, JPEG, PNG, or WebP.' });
      }

      const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
      if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
        return res.status(413).json({ error: 'Photo must be smaller than 5 MB.' });
      }

      const mimeType = detectImageMime(buffer);
      if (!mimeType) {
        return res.status(400).json({
          error: 'Unrecognized image file. Please select a valid JPG, PNG, or WebP photograph.',
        });
      }

      sweepExpiredVault();
      evictOldestIfNeeded(photoVault, MAX_PHOTOS_IN_MEMORY);

      const photoId = `vto_${crypto.randomBytes(12).toString('hex')}`;
      const sessionToken = crypto.randomBytes(32).toString('hex');
      const now = Date.now();
      const expiresAt = now + PHOTO_TTL_MS;

      photoVault.set(photoId, {
        id: photoId,
        tokenHash: hashToken(sessionToken),
        buffer,
        mimeType,
        sizeBytes: buffer.length,
        createdAt: now,
        expiresAt,
      });

      return res.status(201).json({
        photoId,
        sessionToken,
        mimeType,
        sizeBytes: buffer.length,
        expiresAt: new Date(expiresAt).toISOString(),
        ttlMinutes: Math.round(PHOTO_TTL_MS / 60_000),
      });
    }
  );

  // Customer-triggered immediate deletion of uploaded photo & related jobs
  app.delete('/api/tryon/photo/:photoId', (req: Request, res: Response) => {
    const photoId = req.params.photoId;
    const stored = photoVault.get(photoId);
    if (!stored) {
      return res.json({ deleted: true });
    }
    if (!tokensMatch(extractCallerToken(req), stored.tokenHash)) {
      return res.status(403).json({ error: 'Unauthorized photo deletion request.' });
    }
    photoVault.delete(photoId);
    for (const [jobId, job] of jobVault.entries()) {
      if (job.photoId === photoId) {
        jobVault.delete(jobId);
        activeDedupeMap.delete(`${job.photoId}:${job.productId}`);
      }
    }
    return res.json({ deleted: true });
  });

  // Free-tier Gemini vision photo-readiness & styling guidance (never fakes a try-on image)
  app.post('/api/tryon/analyze', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, 15, 10 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many analysis requests. Please wait a minute.' });
    }

    try {
      const { photoId, consentAccepted, productTitle, productColor, productFabric, categoryName } = (req.body ||
        {}) as {
        photoId?: string;
        consentAccepted?: boolean;
        productTitle?: string;
        productColor?: string;
        productFabric?: string;
        categoryName?: string;
      };

      if (consentAccepted !== true) {
        return res.status(400).json({ error: 'Photo processing consent is required.' });
      }
      const stored = photoId ? photoVault.get(photoId) : undefined;
      if (!stored || stored.expiresAt <= Date.now()) {
        return res.status(404).json({ error: 'Your session photo expired. Please upload it again.' });
      }
      if (!tokensMatch(extractCallerToken(req), stored.tokenHash)) {
        return res.status(403).json({ error: 'Unauthorized session photo access.' });
      }

      const ai = options.getGeminiClient();
      const safeTitle = String(productTitle || 'StylesIndia Ethnic Ensemble').slice(0, 140);
      const safeColor = String(productColor || '').slice(0, 60);
      const safeFabric = String(productFabric || '').slice(0, 180);
      const safeCat = String(categoryName || '').slice(0, 80);

      let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
      let lastErr: unknown;
      for (const model of ['gemini-3.5-flash-lite', 'gemini-helium']) {
        try {
          interaction = await ai.interactions.create({
            model,
            input: [
              {
                type: 'image',
                mime_type: stored.mimeType,
                data: stored.buffer.toString('base64'),
              },
              {
                type: 'text',
                text: `Inspect this customer photograph strictly for virtual ethnic-wear try-on readiness and give concise styling guidance for pairing them with the StylesIndia garment: "${safeTitle}" (${safeCat}, Color: ${safeColor || 'as shown'}, Fabric: ${safeFabric || 'silk/embroidered'}). Do NOT describe or guess sensitive personal traits, age, weight, or ethnicity. Return strictly valid JSON.`,
              },
            ],
            system_instruction:
              'You are a respectful, warm luxury Indian boutique stylist at StylesIndia. Focus only on photo framing/lighting/pose quality for virtual try-on and practical styling/draping advice for the chosen garment.',
            generation_config: { thinking_level: 'minimal' },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  readinessScore: {
                    type: 'string',
                    description: 'One of: Ready, Good, Needs Better Framing',
                  },
                  framingNotes: {
                    type: 'array',
                    items: { type: 'string' },
                    description: '2-3 brief observations on framing, pose clarity, and lighting for try-on.',
                  },
                  stylingTips: {
                    type: 'array',
                    items: { type: 'string' },
                    description: '3 concise styling tips for wearing this specific StylesIndia garment (drape, footwear, jewelry/accents).',
                  },
                  summary: {
                    type: 'string',
                    description: '1 warm 1-2 sentence overall stylist note.',
                  },
                },
                required: ['readinessScore', 'framingNotes', 'stylingTips', 'summary'],
              },
            },
            store: false,
          });
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err ?? '');
          const isFallbackable = /429|502|503|504|404|rate limit|RESOURCE_EXHAUSTED/i.test(msg);
          if (!isFallbackable || model === 'gemini-helium') {
            throw err;
          }
        }
      }

      const rawText = interaction?.output_text?.trim();
      if (!rawText) {
        if (lastErr) throw lastErr;
        return res.status(502).json({ error: 'AI styling check returned an empty response.' });
      }
      const parsed = JSON.parse(rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()) as {
        readinessScore?: string;
        framingNotes?: string[];
        stylingTips?: string[];
        summary?: string;
      };

      return res.json({
        readinessScore: String(parsed.readinessScore || 'Ready').slice(0, 40),
        framingNotes: (Array.isArray(parsed.framingNotes) ? parsed.framingNotes : [])
          .map((s) => String(s).trim().slice(0, 200))
          .slice(0, 4),
        stylingTips: (Array.isArray(parsed.stylingTips) ? parsed.stylingTips : [])
          .map((s) => String(s).trim().slice(0, 220))
          .slice(0, 4),
        summary: String(parsed.summary || '').trim().slice(0, 320),
      });
    } catch (err) {
      console.error('Try-on photo analysis error:', err);
      const message = err instanceof Error ? err.message : String(err ?? '');
      if (message.includes('GEMINI_API_KEY')) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      }
      if (/429|rate limit|RESOURCE_EXHAUSTED/i.test(message)) {
        return res.status(429).json({
          error: 'AI styling check has reached its rate limit right now. Please try again shortly.',
        });
      }
      return res.status(500).json({ error: 'Could not analyze photo right now. Please try again.' });
    }
  });

  // Start async Virtual Try-On generation job (deduplicated per photoId + productId)
  app.post('/api/tryon/generate', async (req: Request, res: Response) => {
    if (!enforceRateLimit(req, 12, 10 * 60 * 1000)) {
      return res.status(429).json({
        error: 'Rate limit reached for Virtual Try-On. Please wait a minute before trying again.',
      });
    }

    const {
      photoId,
      consentAccepted,
      productId,
      productTitle,
      productImage,
      categorySlug,
      productDescription,
    } = (req.body || {}) as {
      photoId?: string;
      consentAccepted?: boolean;
      productId?: string;
      productTitle?: string;
      productImage?: string;
      categorySlug?: string;
      productDescription?: string;
    };

    if (consentAccepted !== true) {
      return res.status(400).json({
        error: 'Please confirm your consent for private temporary photo processing.',
      });
    }

    if (!photoId || typeof photoId !== 'string') {
      return res.status(400).json({ error: 'Please upload or capture your photo first.' });
    }

    const stored = photoVault.get(photoId);
    if (!stored || stored.expiresAt <= Date.now()) {
      return res.status(404).json({
        error: 'Your temporary session photo has expired. Please upload it again.',
      });
    }

    if (!tokensMatch(extractCallerToken(req), stored.tokenHash)) {
      return res.status(403).json({ error: 'Unauthorized session photo access.' });
    }

    const safeProductId = typeof productId === 'string' ? productId.trim().slice(0, 128) : '';
    const safeTitle = typeof productTitle === 'string' ? productTitle.trim().slice(0, 160) : 'StylesIndia Outfit';
    const safeImage = typeof productImage === 'string' ? productImage.trim().slice(0, 600) : '';
    if (!safeProductId || !safeImage) {
      return res.status(400).json({ error: 'Please select a valid StylesIndia product to try on.' });
    }

    const providerInfo = getConfiguredProvider();
    if (!providerInfo.provider) {
      return res.status(503).json({
        configured: false,
        error:
          'Virtual Try-On image generation requires an external AI try-on API key on the server. Add FASHN_API_KEY (recommended), FAL_KEY, or REPLICATE_API_TOKEN to Settings > Secrets (or your Hostinger .env) and restart the server.',
        requiredEnvOptions: [
          'FASHN_API_KEY',
          'FAL_KEY',
          'REPLICATE_API_TOKEN',
        ],
      });
    }

    // Deduplicate concurrent identical requests
    const dedupeKey = `${photoId}:${safeProductId}`;
    const existingJobId = activeDedupeMap.get(dedupeKey);
    if (existingJobId) {
      const existingJob = jobVault.get(existingJobId);
      if (existingJob && (existingJob.status === 'queued' || existingJob.status === 'processing')) {
        return res.status(202).json({
          jobId: existingJob.id,
          status: existingJob.status,
          provider: existingJob.provider,
          stageMessage: existingJob.stageMessage,
          deduplicated: true,
        });
      }
    }

    let garmentDataUrl: string;
    try {
      const resolved = await resolveProductImageToDataUrl(
        safeImage,
        options.baseDir,
        options.uploadsDir
      );
      garmentDataUrl = resolved.dataUrl;
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to load the selected product image.',
      });
    }

    sweepExpiredVault();
    evictOldestIfNeeded(jobVault, MAX_JOBS_IN_MEMORY);

    const jobId = `job_${crypto.randomBytes(12).toString('hex')}`;
    const now = Date.now();
    const job: TryOnJob = {
      id: jobId,
      photoId,
      tokenHash: stored.tokenHash,
      productId: safeProductId,
      productTitle: safeTitle,
      provider: providerInfo.provider,
      status: 'queued',
      stageMessage: 'Preparing your photograph and selected ensemble...',
      createdAt: now,
      updatedAt: now,
      expiresAt: now + PHOTO_TTL_MS,
    };
    jobVault.set(jobId, job);
    activeDedupeMap.set(dedupeKey, jobId);

    const personDataUrl = `data:${stored.mimeType};base64,${stored.buffer.toString('base64')}`;
    const category = mapCategoryForProvider(String(categorySlug || ''));
    const garmentDescription = String(productDescription || safeTitle).slice(0, 240);

    // Run external AI generation asynchronously so request stays responsive with live status polling
    void (async () => {
      const updateStage = (msg: string) => {
        const current = jobVault.get(jobId);
        if (!current) return;
        current.status = 'processing';
        current.stageMessage = msg;
        current.updatedAt = Date.now();
      };

      try {
        updateStage('Analyzing pose, body proportions & garment details...');
        let result: { dataUrl: string; mimeType: string };
        if (job.provider === 'fashn') {
          result = await runFashnTryOn({
            personDataUrl,
            garmentDataUrl,
            category,
            onStage: updateStage,
          });
        } else if (job.provider === 'fal') {
          result = await runFalTryOn({
            personDataUrl,
            garmentDataUrl,
            category,
            onStage: updateStage,
          });
        } else {
          result = await runReplicateTryOn({
            personDataUrl,
            garmentDataUrl,
            category,
            garmentDescription,
            onStage: updateStage,
          });
        }

        const current = jobVault.get(jobId);
        if (current) {
          current.status = 'completed';
          current.stageMessage = 'Your virtual try-on is ready.';
          current.resultDataUrl = result.dataUrl;
          current.resultMimeType = result.mimeType;
          current.updatedAt = Date.now();
        }
      } catch (err) {
        console.error(`Virtual Try-On job ${jobId} (${job.provider}) failed:`, err);
        const current = jobVault.get(jobId);
        if (current) {
          current.status = 'failed';
          current.stageMessage = 'Generation failed.';
          current.error =
            err instanceof Error && err.name === 'AbortError'
              ? 'Virtual try-on timed out. Please try again.'
              : err instanceof Error
              ? err.message
              : 'Virtual try-on failed. Please try again.';
          current.updatedAt = Date.now();
        }
      } finally {
        if (activeDedupeMap.get(dedupeKey) === jobId) {
          activeDedupeMap.delete(dedupeKey);
        }
      }
    })();

    return res.status(202).json({
      jobId,
      status: job.status,
      provider: job.provider,
      providerLabel: providerInfo.labels[job.provider],
      stageMessage: job.stageMessage,
    });
  });

  app.get('/api/tryon/jobs/:jobId', (req: Request, res: Response) => {
    const job = jobVault.get(req.params.jobId);
    if (!job || job.expiresAt <= Date.now()) {
      return res.status(404).json({ error: 'Try-on job expired or was deleted.' });
    }
    if (!tokensMatch(extractCallerToken(req), job.tokenHash)) {
      return res.status(403).json({ error: 'Unauthorized try-on job access.' });
    }
    return res.json({
      jobId: job.id,
      status: job.status,
      provider: job.provider,
      productId: job.productId,
      productTitle: job.productTitle,
      stageMessage: job.stageMessage,
      resultDataUrl: job.resultDataUrl,
      resultMimeType: job.resultMimeType,
      error: job.error,
      expiresAt: new Date(job.expiresAt).toISOString(),
    });
  });
}
