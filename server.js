// server.ts
import "dotenv/config";
import dotenv from "dotenv";
import crypto2 from "crypto";
import fs2 from "fs";
import path2 from "path";
import { fileURLToPath } from "url";
import express2 from "express";
import { GoogleGenAI } from "@google/genai";

// tryonServer.ts
import crypto from "crypto";
import dns from "dns/promises";
import fs from "fs";
import net from "net";
import path from "path";
import express from "express";
var PHOTO_TTL_MS = 20 * 60 * 1e3;
var MAX_PHOTOS_IN_MEMORY = 60;
var MAX_JOBS_IN_MEMORY = 100;
var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
var PROVIDER_TIMEOUT_MS = 12e4;
var photoVault = /* @__PURE__ */ new Map();
var jobVault = /* @__PURE__ */ new Map();
var activeDedupeMap = /* @__PURE__ */ new Map();
var ipRateWindows = /* @__PURE__ */ new Map();
var REPLICATE_IDM_VTON_VERSION = "c871bb9b046607b680449ecbae55fd8c6d945e0a1948644bf2361b3d021d3ff4";
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function tokensMatch(providedToken, expectedHash) {
  if (!providedToken || providedToken.length < 16 || providedToken.length > 256) return false;
  const candidateHash = hashToken(providedToken);
  const a = Buffer.from(candidateHash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function extractCallerToken(req) {
  const headerToken = req.headers["x-tryon-token"];
  if (typeof headerToken === "string" && headerToken.trim()) {
    return headerToken.trim();
  }
  const bodyToken = req.body?.sessionToken;
  if (typeof bodyToken === "string" && bodyToken.trim()) {
    return bodyToken.trim();
  }
  return void 0;
}
function detectImageMime(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 255 && buf[1] === 216 && buf[2] === 255) return "image/jpeg";
  if (buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71 && buf[4] === 13 && buf[5] === 10 && buf[6] === 26 && buf[7] === 10) {
    return "image/png";
  }
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return null;
}
function enforceRateLimit(req, maxRequests, windowMs) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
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
function sweepExpiredVault() {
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
    const fresh = list.filter((t) => now - t < 10 * 60 * 1e3);
    if (fresh.length === 0) ipRateWindows.delete(ip);
    else ipRateWindows.set(ip, fresh);
  }
}
function evictOldestIfNeeded(map, max) {
  while (map.size >= max) {
    let oldestKey = null;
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
function isPrivateOrBlockedIp(ip) {
  const normalized = ip.toLowerCase();
  if (normalized === "::1" || normalized === "::" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80:")) {
    return true;
  }
  if (normalized.startsWith("::ffff:")) {
    return isPrivateOrBlockedIp(normalized.slice(7));
  }
  if (net.isIPv4(normalized)) {
    const parts = normalized.split(".").map(Number);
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
async function assertSafeExternalUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only HTTP(S) image URLs are allowed.");
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host === "metadata.google.internal") {
    throw new Error("Blocked unsafe host for image fetch.");
  }
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error("Blocked private network address for image fetch.");
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateOrBlockedIp(r.address))) {
    throw new Error("Image host resolved to a restricted network address.");
  }
  return parsed;
}
async function fetchExternalImageAsDataUrl(urlStr, maxRedirects = 2) {
  let currentUrl = urlStr;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeExternalUrl(currentUrl);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15e3);
    try {
      const resp = await fetch(safeUrl, {
        redirect: "manual",
        signal: ctrl.signal,
        headers: { "User-Agent": "StylesIndia-TryOn/1.0" }
      });
      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get("location");
        if (!location || hop === maxRedirects) {
          throw new Error("Too many redirects while loading product image.");
        }
        currentUrl = new URL(location, safeUrl).toString();
        continue;
      }
      if (!resp.ok) {
        throw new Error(`Unable to fetch image (HTTP ${resp.status}).`);
      }
      const declaredLength = Number(resp.headers.get("content-length") || "0");
      if (declaredLength > MAX_IMAGE_BYTES) {
        throw new Error("Image exceeds the 5 MB limit.");
      }
      const buffer = Buffer.from(await resp.arrayBuffer());
      if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
        throw new Error("Fetched image is empty or exceeds 5 MB.");
      }
      const mimeType = detectImageMime(buffer);
      if (!mimeType) {
        throw new Error("Fetched file is not a valid JPG, PNG, or WebP image.");
      }
      return {
        dataUrl: `data:${mimeType};base64,${buffer.toString("base64")}`,
        mimeType
      };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("Failed to load image.");
}
async function resolveProductImageToDataUrl(rawProductImage, baseDir, uploadsDir) {
  const cleaned = rawProductImage.trim();
  if (!cleaned) {
    throw new Error("Product image URL is missing.");
  }
  if (/^https?:\/\//i.test(cleaned)) {
    return fetchExternalImageAsDataUrl(cleaned);
  }
  if (!cleaned.startsWith("/")) {
    throw new Error("Unsupported product image path format.");
  }
  const relativePath = decodeURIComponent(cleaned.split("?")[0].replace(/^\/+/, ""));
  const candidateMappings = [];
  if (relativePath.startsWith("uploads/")) {
    candidateMappings.push({ root: path.resolve(uploadsDir), rel: relativePath.slice("uploads/".length) });
  } else if (relativePath.startsWith("src/assets/")) {
    candidateMappings.push(
      { root: path.resolve(baseDir, "src/assets"), rel: relativePath.slice("src/assets/".length) },
      { root: path.resolve(baseDir, "dist/src/assets"), rel: relativePath.slice("src/assets/".length) }
    );
  } else if (relativePath.startsWith("assets/")) {
    candidateMappings.push(
      { root: path.resolve(baseDir, "public/assets"), rel: relativePath.slice("assets/".length) },
      { root: path.resolve(baseDir, "dist/assets"), rel: relativePath.slice("assets/".length) }
    );
  } else {
    throw new Error("Unsupported local product image location.");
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
        dataUrl: `data:${mimeType};base64,${buf.toString("base64")}`,
        mimeType
      };
    } catch {
    }
  }
  throw new Error("Selected product image could not be found on the server.");
}
function getConfiguredProvider() {
  const labels = {
    fashn: "FASHN AI (tryon-v1.6)",
    fal: "fal.ai (FASHN tryon-v1.6)",
    replicate: "Replicate (IDM-VTON)"
  };
  const availableProviders = [];
  if (process.env.FASHN_API_KEY?.trim()) availableProviders.push("fashn");
  if (process.env.FAL_KEY?.trim()) availableProviders.push("fal");
  if (process.env.REPLICATE_API_TOKEN?.trim()) availableProviders.push("replicate");
  const preferred = (process.env.VIRTUAL_TRYON_PROVIDER || "").trim().toLowerCase();
  if (preferred && availableProviders.includes(preferred)) {
    return { provider: preferred, availableProviders, labels };
  }
  return {
    provider: availableProviders[0] || null,
    availableProviders,
    labels
  };
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function mapCategoryForProvider(categorySlug) {
  if (categorySlug === "ladies-unstitched-suits") return "ladies-unstitched-suits";
  if (categorySlug === "kids-jodhpuri-suits") return "kids-jodhpuri-suits";
  return "general";
}
async function runFashnTryOn(params) {
  const apiKey = process.env.FASHN_API_KEY?.trim();
  if (!apiKey) throw new Error("FASHN_API_KEY is not configured.");
  const fashnCategory = params.category === "kids-jodhpuri-suits" ? "tops" : "one-pieces";
  params.onStage("Submitting your photo & garment to FASHN AI...");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3e4);
  let runJson;
  try {
    const runResp = await fetch("https://api.fashn.ai/v1/run", {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model_name: "tryon-v1.6",
        inputs: {
          model_image: params.personDataUrl,
          product_image: params.garmentDataUrl,
          category: fashnCategory,
          mode: "quality"
        }
      })
    });
    runJson = await runResp.json().catch(() => ({}));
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
      headers: { Authorization: `Bearer ${apiKey}` }
    });
    const statusJson = await statusResp.json().catch(() => ({}));
    if (!statusResp.ok) {
      throw new Error(`FASHN status check failed (HTTP ${statusResp.status}).`);
    }
    if (statusJson.status === "in_queue") {
      params.onStage("Waiting in AI atelier queue...");
    } else if (statusJson.status === "processing") {
      params.onStage("Fitting garment drape, folds & natural lighting...");
    } else if (statusJson.status === "completed") {
      const outputUrl = statusJson.output?.[0];
      if (!outputUrl) throw new Error("FASHN AI completed without returning an image.");
      params.onStage("Optimizing your final try-on preview...");
      return fetchExternalImageAsDataUrl(outputUrl);
    } else if (statusJson.status === "failed") {
      const detail = typeof statusJson.error === "string" ? statusJson.error : statusJson.error?.message || "FASHN AI failed to generate this try-on.";
      throw new Error(detail);
    }
  }
  throw new Error("Virtual try-on timed out. Please try again with a clearer photo.");
}
async function runFalTryOn(params) {
  const falKey = process.env.FAL_KEY?.trim();
  if (!falKey) throw new Error("FAL_KEY is not configured.");
  params.onStage("Rendering virtual try-on with fal.ai FASHN v1.6...");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), PROVIDER_TIMEOUT_MS);
  try {
    const resp = await fetch("https://fal.run/fal-ai/fashn/tryon/v1.6", {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        Authorization: `Key ${falKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model_image: params.personDataUrl,
        garment_image: params.garmentDataUrl,
        garment_photo_type: "auto",
        quality_mode: "balanced",
        num_samples: 1,
        segmentation_free: true,
        sync_mode: true
      })
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const detail = typeof json.detail === "string" ? json.detail : Array.isArray(json.detail) ? json.detail.map((d) => d.msg).filter(Boolean).join(" ") : json.error || `fal.ai returned HTTP ${resp.status}.`;
      throw new Error(detail);
    }
    const imageUrl = json.images?.[0]?.url;
    if (!imageUrl) throw new Error("fal.ai did not return a generated image.");
    if (imageUrl.startsWith("data:image/")) {
      const mimeMatch = imageUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,/i);
      return { dataUrl: imageUrl, mimeType: mimeMatch?.[1] || "image/png" };
    }
    params.onStage("Optimizing your final try-on preview...");
    return fetchExternalImageAsDataUrl(imageUrl);
  } finally {
    clearTimeout(timer);
  }
}
async function runReplicateTryOn(params) {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) throw new Error("REPLICATE_API_TOKEN is not configured.");
  const repCategory = params.category === "kids-jodhpuri-suits" ? "upper_body" : "dresses";
  params.onStage("Submitting prediction to Replicate IDM-VTON...");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3e4);
  let pred;
  try {
    const resp = await fetch("https://api.replicate.com/v1/predictions", {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        version: REPLICATE_IDM_VTON_VERSION,
        input: {
          human_img: params.personDataUrl,
          garm_img: params.garmentDataUrl,
          garment_des: params.garmentDescription.slice(0, 240),
          category: repCategory,
          steps: 30,
          crop: false
        }
      })
    });
    pred = await resp.json().catch(() => ({}));
    if (!resp.ok || !pred.id) {
      throw new Error(pred.error || `Replicate rejected the request (HTTP ${resp.status}).`);
    }
  } finally {
    clearTimeout(timer);
  }
  const predictionId = pred.id;
  const startedAt = Date.now();
  while (Date.now() - startedAt < PROVIDER_TIMEOUT_MS) {
    if (pred.status === "succeeded") {
      const outputUrl = Array.isArray(pred.output) ? pred.output[0] : pred.output;
      if (!outputUrl) throw new Error("Replicate finished without returning an image.");
      params.onStage("Optimizing your final try-on preview...");
      return fetchExternalImageAsDataUrl(outputUrl);
    }
    if (pred.status === "failed" || pred.status === "canceled") {
      throw new Error(pred.error || "Replicate IDM-VTON failed to generate the try-on.");
    }
    await sleep(2500);
    const pollResp = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(predictionId)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    pred = await pollResp.json().catch(() => ({}));
    if (!pollResp.ok) {
      throw new Error(`Replicate status check failed (HTTP ${pollResp.status}).`);
    }
    if (pred.status === "starting") params.onStage("Warming up Replicate GPU atelier...");
    if (pred.status === "processing") params.onStage("Generating realistic drape & fabric folds...");
  }
  throw new Error("Virtual try-on timed out. Please try again shortly.");
}
function mountVirtualTryOnRoutes(app2, options) {
  const sweepTimer = setInterval(sweepExpiredVault, 6e4);
  if (typeof sweepTimer.unref === "function") sweepTimer.unref();
  app2.get("/api/tryon/status", (_req, res) => {
    const info = getConfiguredProvider();
    res.json({
      configured: Boolean(info.provider),
      provider: info.provider,
      providerLabel: info.provider ? info.labels[info.provider] : null,
      availableProviders: info.availableProviders,
      aiStyleAnalysisConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      photoTtlMinutes: Math.round(PHOTO_TTL_MS / 6e4),
      supportedFormats: ["image/jpeg", "image/png", "image/webp"],
      maxFileSizeMb: Math.round(MAX_IMAGE_BYTES / (1024 * 1024)),
      requiredEnvOptions: [
        { key: "FASHN_API_KEY", provider: "FASHN AI (tryon-v1.6 \u2014 recommended)" },
        { key: "FAL_KEY", provider: "fal.ai (FASHN tryon-v1.6)" },
        { key: "REPLICATE_API_TOKEN", provider: "Replicate (IDM-VTON)" }
      ]
    });
  });
  app2.post(
    "/api/tryon/upload",
    express.json({ limit: "8mb" }),
    (req, res) => {
      if (!enforceRateLimit(req, 20, 10 * 60 * 1e3)) {
        return res.status(429).json({ error: "Too many uploads. Please wait a moment and try again." });
      }
      const { dataUrl, consentAccepted } = req.body || {};
      if (consentAccepted !== true) {
        return res.status(400).json({
          error: "Please accept the temporary photo processing consent before uploading."
        });
      }
      if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
        return res.status(400).json({ error: "Please upload a valid JPG, JPEG, PNG, or WebP photo." });
      }
      const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
      if (!match) {
        return res.status(400).json({ error: "Unsupported format. Please use JPG, JPEG, PNG, or WebP." });
      }
      const buffer = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
      if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
        return res.status(413).json({ error: "Photo must be smaller than 5 MB." });
      }
      const mimeType = detectImageMime(buffer);
      if (!mimeType) {
        return res.status(400).json({
          error: "Unrecognized image file. Please select a valid JPG, PNG, or WebP photograph."
        });
      }
      sweepExpiredVault();
      evictOldestIfNeeded(photoVault, MAX_PHOTOS_IN_MEMORY);
      const photoId = `vto_${crypto.randomBytes(12).toString("hex")}`;
      const sessionToken = crypto.randomBytes(32).toString("hex");
      const now = Date.now();
      const expiresAt = now + PHOTO_TTL_MS;
      photoVault.set(photoId, {
        id: photoId,
        tokenHash: hashToken(sessionToken),
        buffer,
        mimeType,
        sizeBytes: buffer.length,
        createdAt: now,
        expiresAt
      });
      return res.status(201).json({
        photoId,
        sessionToken,
        mimeType,
        sizeBytes: buffer.length,
        expiresAt: new Date(expiresAt).toISOString(),
        ttlMinutes: Math.round(PHOTO_TTL_MS / 6e4)
      });
    }
  );
  app2.delete("/api/tryon/photo/:photoId", (req, res) => {
    const photoId = req.params.photoId;
    const stored = photoVault.get(photoId);
    if (!stored) {
      return res.json({ deleted: true });
    }
    if (!tokensMatch(extractCallerToken(req), stored.tokenHash)) {
      return res.status(403).json({ error: "Unauthorized photo deletion request." });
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
  app2.post("/api/tryon/analyze", async (req, res) => {
    if (!enforceRateLimit(req, 15, 10 * 60 * 1e3)) {
      return res.status(429).json({ error: "Too many analysis requests. Please wait a minute." });
    }
    try {
      const { photoId, consentAccepted, productTitle, productColor, productFabric, categoryName } = req.body || {};
      if (consentAccepted !== true) {
        return res.status(400).json({ error: "Photo processing consent is required." });
      }
      const stored = photoId ? photoVault.get(photoId) : void 0;
      if (!stored || stored.expiresAt <= Date.now()) {
        return res.status(404).json({ error: "Your session photo expired. Please upload it again." });
      }
      if (!tokensMatch(extractCallerToken(req), stored.tokenHash)) {
        return res.status(403).json({ error: "Unauthorized session photo access." });
      }
      const ai = options.getGeminiClient();
      const safeTitle = String(productTitle || "StylesIndia Ethnic Ensemble").slice(0, 140);
      const safeColor = String(productColor || "").slice(0, 60);
      const safeFabric = String(productFabric || "").slice(0, 180);
      const safeCat = String(categoryName || "").slice(0, 80);
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: [
          {
            type: "image",
            mime_type: stored.mimeType,
            data: stored.buffer.toString("base64")
          },
          {
            type: "text",
            text: `Inspect this customer photograph strictly for virtual ethnic-wear try-on readiness and give concise styling guidance for pairing them with the StylesIndia garment: "${safeTitle}" (${safeCat}, Color: ${safeColor || "as shown"}, Fabric: ${safeFabric || "silk/embroidered"}). Do NOT describe or guess sensitive personal traits, age, weight, or ethnicity. Return strictly valid JSON.`
          }
        ],
        system_instruction: "You are a respectful, warm luxury Indian boutique stylist at StylesIndia. Focus only on photo framing/lighting/pose quality for virtual try-on and practical styling/draping advice for the chosen garment.",
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              readinessScore: {
                type: "string",
                description: "One of: Ready, Good, Needs Better Framing"
              },
              framingNotes: {
                type: "array",
                items: { type: "string" },
                description: "2-3 brief observations on framing, pose clarity, and lighting for try-on."
              },
              stylingTips: {
                type: "array",
                items: { type: "string" },
                description: "3 concise styling tips for wearing this specific StylesIndia garment (drape, footwear, jewelry/accents)."
              },
              summary: {
                type: "string",
                description: "1 warm 1-2 sentence overall stylist note."
              }
            },
            required: ["readinessScore", "framingNotes", "stylingTips", "summary"]
          }
        },
        store: false
      });
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: "AI styling check returned an empty response." });
      }
      const parsed = JSON.parse(rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim());
      return res.json({
        readinessScore: String(parsed.readinessScore || "Ready").slice(0, 40),
        framingNotes: (Array.isArray(parsed.framingNotes) ? parsed.framingNotes : []).map((s) => String(s).trim().slice(0, 200)).slice(0, 4),
        stylingTips: (Array.isArray(parsed.stylingTips) ? parsed.stylingTips : []).map((s) => String(s).trim().slice(0, 220)).slice(0, 4),
        summary: String(parsed.summary || "").trim().slice(0, 320)
      });
    } catch (err) {
      console.error("Try-on photo analysis error:", err);
      const message = err instanceof Error ? err.message : "";
      if (message.includes("GEMINI_API_KEY")) {
        return res.status(503).json({ error: "GEMINI_API_KEY is not configured on the server." });
      }
      return res.status(500).json({ error: "Could not analyze photo right now. Please try again." });
    }
  });
  app2.post("/api/tryon/generate", async (req, res) => {
    if (!enforceRateLimit(req, 12, 10 * 60 * 1e3)) {
      return res.status(429).json({
        error: "Rate limit reached for Virtual Try-On. Please wait a minute before trying again."
      });
    }
    const {
      photoId,
      consentAccepted,
      productId,
      productTitle,
      productImage,
      categorySlug,
      productDescription
    } = req.body || {};
    if (consentAccepted !== true) {
      return res.status(400).json({
        error: "Please confirm your consent for private temporary photo processing."
      });
    }
    if (!photoId || typeof photoId !== "string") {
      return res.status(400).json({ error: "Please upload or capture your photo first." });
    }
    const stored = photoVault.get(photoId);
    if (!stored || stored.expiresAt <= Date.now()) {
      return res.status(404).json({
        error: "Your temporary session photo has expired. Please upload it again."
      });
    }
    if (!tokensMatch(extractCallerToken(req), stored.tokenHash)) {
      return res.status(403).json({ error: "Unauthorized session photo access." });
    }
    const safeProductId = typeof productId === "string" ? productId.trim().slice(0, 128) : "";
    const safeTitle = typeof productTitle === "string" ? productTitle.trim().slice(0, 160) : "StylesIndia Outfit";
    const safeImage = typeof productImage === "string" ? productImage.trim().slice(0, 600) : "";
    if (!safeProductId || !safeImage) {
      return res.status(400).json({ error: "Please select a valid StylesIndia product to try on." });
    }
    const providerInfo = getConfiguredProvider();
    if (!providerInfo.provider) {
      return res.status(503).json({
        configured: false,
        error: "Virtual Try-On image generation requires an external AI try-on API key on the server. Add FASHN_API_KEY (recommended), FAL_KEY, or REPLICATE_API_TOKEN to Settings > Secrets (or your Hostinger .env) and restart the server.",
        requiredEnvOptions: [
          "FASHN_API_KEY",
          "FAL_KEY",
          "REPLICATE_API_TOKEN"
        ]
      });
    }
    const dedupeKey = `${photoId}:${safeProductId}`;
    const existingJobId = activeDedupeMap.get(dedupeKey);
    if (existingJobId) {
      const existingJob = jobVault.get(existingJobId);
      if (existingJob && (existingJob.status === "queued" || existingJob.status === "processing")) {
        return res.status(202).json({
          jobId: existingJob.id,
          status: existingJob.status,
          provider: existingJob.provider,
          stageMessage: existingJob.stageMessage,
          deduplicated: true
        });
      }
    }
    let garmentDataUrl;
    try {
      const resolved = await resolveProductImageToDataUrl(
        safeImage,
        options.baseDir,
        options.uploadsDir
      );
      garmentDataUrl = resolved.dataUrl;
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : "Unable to load the selected product image."
      });
    }
    sweepExpiredVault();
    evictOldestIfNeeded(jobVault, MAX_JOBS_IN_MEMORY);
    const jobId = `job_${crypto.randomBytes(12).toString("hex")}`;
    const now = Date.now();
    const job = {
      id: jobId,
      photoId,
      tokenHash: stored.tokenHash,
      productId: safeProductId,
      productTitle: safeTitle,
      provider: providerInfo.provider,
      status: "queued",
      stageMessage: "Preparing your photograph and selected ensemble...",
      createdAt: now,
      updatedAt: now,
      expiresAt: now + PHOTO_TTL_MS
    };
    jobVault.set(jobId, job);
    activeDedupeMap.set(dedupeKey, jobId);
    const personDataUrl = `data:${stored.mimeType};base64,${stored.buffer.toString("base64")}`;
    const category = mapCategoryForProvider(String(categorySlug || ""));
    const garmentDescription = String(productDescription || safeTitle).slice(0, 240);
    void (async () => {
      const updateStage = (msg) => {
        const current = jobVault.get(jobId);
        if (!current) return;
        current.status = "processing";
        current.stageMessage = msg;
        current.updatedAt = Date.now();
      };
      try {
        updateStage("Analyzing pose, body proportions & garment details...");
        let result;
        if (job.provider === "fashn") {
          result = await runFashnTryOn({
            personDataUrl,
            garmentDataUrl,
            category,
            onStage: updateStage
          });
        } else if (job.provider === "fal") {
          result = await runFalTryOn({
            personDataUrl,
            garmentDataUrl,
            category,
            onStage: updateStage
          });
        } else {
          result = await runReplicateTryOn({
            personDataUrl,
            garmentDataUrl,
            category,
            garmentDescription,
            onStage: updateStage
          });
        }
        const current = jobVault.get(jobId);
        if (current) {
          current.status = "completed";
          current.stageMessage = "Your virtual try-on is ready.";
          current.resultDataUrl = result.dataUrl;
          current.resultMimeType = result.mimeType;
          current.updatedAt = Date.now();
        }
      } catch (err) {
        console.error(`Virtual Try-On job ${jobId} (${job.provider}) failed:`, err);
        const current = jobVault.get(jobId);
        if (current) {
          current.status = "failed";
          current.stageMessage = "Generation failed.";
          current.error = err instanceof Error && err.name === "AbortError" ? "Virtual try-on timed out. Please try again." : err instanceof Error ? err.message : "Virtual try-on failed. Please try again.";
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
      stageMessage: job.stageMessage
    });
  });
  app2.get("/api/tryon/jobs/:jobId", (req, res) => {
    const job = jobVault.get(req.params.jobId);
    if (!job || job.expiresAt <= Date.now()) {
      return res.status(404).json({ error: "Try-on job expired or was deleted." });
    }
    if (!tokensMatch(extractCallerToken(req), job.tokenHash)) {
      return res.status(403).json({ error: "Unauthorized try-on job access." });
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
      expiresAt: new Date(job.expiresAt).toISOString()
    });
  });
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var localEnvPath = path2.resolve(__dirname, ".env");
if (fs2.existsSync(localEnvPath)) {
  dotenv.config({ path: localEnvPath });
}
var app = express2();
app.set("trust proxy", 1);
app.use((req, _res, next) => {
  if (/^\/api\/api(\/|\?|$)/i.test(req.url)) {
    req.url = req.url.replace(/^\/api\/api/i, "/api");
  }
  next();
});
app.use((req, res, next) => {
  if (req.path === "/api/uploads/product-image" || req.path === "/api/tryon/upload") {
    return next();
  }
  return express2.json({ limit: "1mb" })(req, res, next);
});
var allowedOrigins = (process.env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
if (allowedOrigins.length > 0) {
  app.use("/api", (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,X-TryOn-Token");
    }
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });
}
var SANDBOX_SIGNING_SECRET = crypto2.randomBytes(32).toString("hex");
function resolveFirebaseProjectId() {
  if (process.env.FIREBASE_PROJECT_ID?.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  try {
    const cfgPath = path2.resolve(__dirname, "firebase-applet-config.json");
    if (fs2.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs2.readFileSync(cfgPath, "utf8"));
      if (parsed.projectId) return parsed.projectId;
    }
  } catch (err) {
    console.warn("Could not read firebase-applet-config.json for projectId:", err);
  }
  return "";
}
var FIREBASE_PROJECT_ID = resolveFirebaseProjectId();
var ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS || "somyaj181@gmail.com").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)
);
var UPLOADS_DIR = process.env.UPLOADS_DIR ? path2.resolve(process.env.UPLOADS_DIR) : path2.resolve(__dirname, "uploads");
fs2.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use(
  "/uploads",
  express2.static(UPLOADS_DIR, {
    maxAge: "30d",
    immutable: true,
    dotfiles: "deny",
    index: false,
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
    }
  })
);
var cachedFirebaseCerts = null;
async function getFirebasePublicCerts() {
  const now = Date.now();
  if (cachedFirebaseCerts && cachedFirebaseCerts.expiresAt > now) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(
    "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
  );
  if (!resp.ok) {
    throw new Error("Failed to fetch Firebase public verification certificates.");
  }
  const certs = await resp.json();
  const cacheControl = resp.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(Math.max(Number(maxAgeMatch[1]), 300), 86400) : 3600;
  cachedFirebaseCerts = { certs, expiresAt: now + maxAgeSec * 1e3 };
  return certs;
}
function base64UrlDecode(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - str.length % 4) % 4);
  return Buffer.from(padded, "base64");
}
async function verifyAdminBearerToken(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ") || !FIREBASE_PROJECT_ID) {
    return null;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString("utf8"));
    payload = JSON.parse(base64UrlDecode(payloadB64).toString("utf8"));
  } catch {
    return null;
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    return null;
  }
  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;
  const verifier = crypto2.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const validSig = verifier.verify(certPem, base64UrlDecode(sigB64));
  if (!validSig) return null;
  const nowSec = Math.floor(Date.now() / 1e3);
  if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` || typeof payload.sub !== "string" || payload.sub.length === 0 || payload.sub.length > 128 || typeof payload.exp !== "number" || payload.exp <= nowSec || typeof payload.iat !== "number" || payload.iat > nowSec + 60 || payload.email_verified !== true || typeof payload.email !== "string" || !ADMIN_EMAILS.has(payload.email.toLowerCase())) {
    return null;
  }
  return { uid: payload.sub, email: payload.email.toLowerCase() };
}
function detectImageExtension(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 255 && buf[1] === 216 && buf[2] === 255) return "jpg";
  if (buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71 && buf[4] === 13 && buf[5] === 10 && buf[6] === 26 && buf[7] === 10) {
    return "png";
  }
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return "webp";
  }
  return null;
}
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
app.get("/api/health", (_req, res) => {
  const aiReady = Boolean(process.env.GEMINI_API_KEY?.trim());
  res.json({
    status: "ok",
    service: "StylesIndia",
    assistantConfigured: aiReady,
    blogApiEnabled: true,
    tryOnApiEnabled: true,
    routes: [
      "/api/chat",
      "/api/blog/generate",
      "/api/blog/regenerate-title",
      "/api/tryon/status",
      "/api/tryon/upload",
      "/api/tryon/analyze",
      "/api/tryon/generate"
    ]
  });
});
function getHttpStatusFromError(err) {
  if (!err || typeof err !== "object") return void 0;
  const candidate = err;
  if (typeof candidate.status === "number") return candidate.status;
  if (typeof candidate.statusCode === "number") return candidate.statusCode;
  if (typeof candidate.code === "number") return candidate.code;
  if (typeof candidate.message === "string") {
    const match = candidate.message.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
    if (match) return Number(match[1]);
  }
  return void 0;
}
async function sleep2(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
app.post("/api/chat", async (req, res) => {
  try {
    const body = req.body;
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return res.status(400).json({ error: "Please provide a message to StylesIndia Assistant." });
    }
    const cleanedTurns = body.messages.slice(-16).filter(
      (m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim().length > 0
    ).map((m) => ({
      role: m.role,
      text: m.content.trim().slice(0, 1200)
    }));
    const firstUserIdx = cleanedTurns.findIndex((t) => t.role === "user");
    const orderedTurns = firstUserIdx >= 0 ? cleanedTurns.slice(firstUserIdx).slice(-12) : [];
    if (orderedTurns.length === 0) {
      return res.status(400).json({ error: "Message content cannot be empty." });
    }
    const mergedTurns = [];
    for (const turn of orderedTurns) {
      const prev = mergedTurns[mergedTurns.length - 1];
      if (prev && prev.role === turn.role) {
        prev.text = `${prev.text}
${turn.text}`.slice(0, 2e3);
      } else {
        mergedTurns.push({ ...turn });
      }
    }
    const lastUserText = [...mergedTurns].reverse().find((t) => t.role === "user")?.text.toLowerCase() || "";
    const interactionInput = mergedTurns.map(
      (turn) => turn.role === "assistant" ? {
        type: "model_output",
        content: [{ type: "text", text: turn.text }]
      } : {
        type: "user_input",
        content: [{ type: "text", text: turn.text }]
      }
    );
    const catalogContext = typeof body.catalogSummary === "string" ? body.catalogSummary.slice(0, 8e3) : "";
    const profileContext = typeof body.styleProfileSummary === "string" ? body.styleProfileSummary.slice(0, 1200) : "";
    const orderContext = typeof body.orderSummary === "string" ? body.orderSummary.slice(0, 2e3) : "";
    const toneNote = typeof body.chatbotTone === "string" && body.chatbotTone.trim().length > 0 ? body.chatbotTone.trim().slice(0, 200) : "Warm, refined, knowledgeable Indian luxury boutique stylist.";
    const info = body.siteInfo || {};
    const contactEmail = typeof info.contactEmail === "string" && info.contactEmail.trim() ? info.contactEmail.trim().slice(0, 160) : "care@stylesindia.in";
    const contactPhone = typeof info.contactPhone === "string" && info.contactPhone.trim() ? info.contactPhone.trim().slice(0, 40) : "";
    const storeAddress = typeof info.storeAddress === "string" && info.storeAddress.trim() ? info.storeAddress.trim().slice(0, 400) : "";
    const businessHours = typeof info.businessHours === "string" && info.businessHours.trim() ? info.businessHours.trim().slice(0, 120) : "";
    const freeShippingThreshold = typeof info.freeShippingThreshold === "number" && Number.isFinite(info.freeShippingThreshold) ? Math.max(0, info.freeShippingThreshold) : 4999;
    const flatDeliveryCharge = typeof info.flatDeliveryCharge === "number" && Number.isFinite(info.flatDeliveryCharge) ? Math.max(0, info.flatDeliveryCharge) : 199;
    const systemInstruction = `You are StylesIndia Assistant, the official shopping concierge and customer care advisor for StylesIndia ("Discover Your Style. Wear Your Elegance.").

Tone: ${toneNote}
Be concise, warm, helpful, and accurate (typically 2-5 short sentences or clean bullet points). Use Indian Rupees (\u20B9) for pricing. Never invent products, SKUs, or order statuses that are not in the provided live context.

Store Policies & Contact Details:
- Categories: Ladies' Unstitched Embroidered Suits (3-piece unstitched fabric sets: kurta, bottom, dupatta) and Kids' Jodhpuri Suits (tailored royal bandhgala jacket + trousers/churidar).
- Shipping: Complimentary insured shipping across India on orders above \u20B9${freeShippingThreshold.toLocaleString("en-IN")}; flat \u20B9${flatDeliveryCharge.toLocaleString("en-IN")} delivery below that threshold. Standard dispatch in 24-48 hours; delivery in 4-7 business days via Shiprocket & trusted courier partners.
- Returns & Refunds: Easy 7-day return/exchange for unused, unstitched items with original tags intact. Refunds processed to original payment method within 5-7 business days.
- Payment Methods: Cash on Delivery (COD) and secure online payments via Razorpay (UPI, Credit/Debit Cards, NetBanking).
- Customer Care Email: ${contactEmail}${contactPhone ? `
- Phone: ${contactPhone}` : ""}${businessHours ? `
- Business Hours: ${businessHours}` : ""}${storeAddress ? `
- Studio Address: ${storeAddress.replace(/\n+/g, ", ")}` : ""}
- Escalation: If the customer asks for a human agent, reports a damaged order, requests custom bulk wedding orders, or wants a refund investigation, clearly offer to open a Customer Support Ticket with our care desk (${contactEmail}).

LIVE PRODUCT CATALOG:
${catalogContext || "Catalog data currently loading."}

CUSTOMER STYLE PROFILE:
${profileContext || "Guest visitor (no saved style profile yet). Invite them to try our Style Quiz for personalized curation."}

CUSTOMER ORDERS (if signed in):
${orderContext || "No active orders shared in this session."}`;
    const ai = getGeminiClient();
    let interaction = null;
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        interaction = await ai.interactions.create({
          model: "gemini-helium",
          input: interactionInput,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: "low"
          },
          store: false
        });
        break;
      } catch (err) {
        const errStatus = getHttpStatusFromError(err);
        const isTransient = errStatus === 429 || errStatus === 502 || errStatus === 503 || errStatus === 504;
        if (!isTransient || attempt === maxAttempts) {
          throw err;
        }
        await sleep2(500 * attempt);
      }
    }
    const reply = interaction?.output_text?.trim();
    if (!reply) {
      return res.status(502).json({
        error: "StylesIndia Assistant returned an empty response. Please try again."
      });
    }
    const suggestEscalation = /human|agent|representative|complaint|damage|refund|escalat|ticket|call me|wrong item/.test(lastUserText);
    return res.json({ reply, suggestEscalation });
  } catch (err) {
    console.error("StylesIndia Assistant error:", err);
    const rawMessage = err instanceof Error ? err.message : String(err ?? "");
    const status = getHttpStatusFromError(err);
    if (rawMessage.includes("GEMINI_API_KEY is not configured")) {
      return res.status(503).json({
        error: "StylesIndia Assistant is not configured yet. Please set GEMINI_API_KEY on the server."
      });
    }
    if (status === 401 || status === 403 || rawMessage.includes("API_KEY_INVALID") || rawMessage.includes("PERMISSION_DENIED")) {
      return res.status(status === 401 ? 401 : 403).json({
        error: "Unable to authenticate StylesIndia Assistant. Please check the API key configured in Settings > Secrets (or your server .env)."
      });
    }
    if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
      return res.status(429).json({
        error: "StylesIndia Assistant is experiencing high demand or quota limits right now. Please try again shortly or open a support ticket."
      });
    }
    if (status === 503 || rawMessage.includes("UNAVAILABLE")) {
      return res.status(503).json({
        error: "StylesIndia Assistant is temporarily busy. Please try again in a moment or contact our support desk."
      });
    }
    return res.status(500).json({
      error: "Unable to reach StylesIndia Assistant right now. Please try again or contact our support desk."
    });
  }
});
app.post("/api/payments/razorpay/create-order", async (req, res) => {
  try {
    const { amountInRupees, receipt } = req.body;
    if (typeof amountInRupees !== "number" || !Number.isFinite(amountInRupees) || amountInRupees <= 0 || amountInRupees > 5e6) {
      return res.status(400).json({ error: "Invalid order amount." });
    }
    const amountPaise = Math.round(amountInRupees * 100);
    const safeReceipt = typeof receipt === "string" && receipt.trim().length > 0 ? receipt.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) : `SI_${Date.now()}`;
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (keyId && keySecret) {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${authHeader}`
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: safeReceipt
        })
      });
      if (!rzpRes.ok) {
        const errText = await rzpRes.text();
        console.error("Razorpay API error:", errText);
        return res.status(502).json({ error: "Unable to initialize Razorpay payment order." });
      }
      const rzpData = await rzpRes.json();
      return res.json({
        mode: "live",
        keyId,
        orderId: rzpData.id,
        amount: rzpData.amount,
        currency: rzpData.currency
      });
    }
    const orderId = `order_SI${crypto2.randomBytes(6).toString("hex")}`;
    const sandboxToken = crypto2.createHmac("sha256", SANDBOX_SIGNING_SECRET).update(`${orderId}|${amountPaise}`).digest("hex");
    return res.json({
      mode: "sandbox",
      orderId,
      amount: amountPaise,
      currency: "INR",
      sandboxToken
    });
  } catch (error) {
    console.error("Create Razorpay order failed:", error);
    return res.status(500).json({ error: "Failed to create payment order." });
  }
});
app.post("/api/payments/razorpay/verify", (req, res) => {
  try {
    const { mode, orderId, paymentId, signature, amount, sandboxToken } = req.body;
    if (!orderId || typeof orderId !== "string") {
      return res.status(400).json({ error: "Missing orderId for payment verification." });
    }
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (mode === "live" && keySecret) {
      if (!paymentId || !signature) {
        return res.status(400).json({ error: "Missing Razorpay payment signature." });
      }
      const expected = crypto2.createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex");
      const expectedBuf = Buffer.from(expected, "utf8");
      const actualBuf = Buffer.from(signature, "utf8");
      if (expectedBuf.length !== actualBuf.length || !crypto2.timingSafeEqual(expectedBuf, actualBuf)) {
        return res.status(400).json({ verified: false, error: "Payment signature verification failed." });
      }
      return res.json({ verified: true, orderId, paymentId });
    }
    if (typeof amount !== "number" || !sandboxToken || typeof sandboxToken !== "string") {
      return res.status(400).json({ verified: false, error: "Invalid payment verification payload." });
    }
    const expectedToken = crypto2.createHmac("sha256", SANDBOX_SIGNING_SECRET).update(`${orderId}|${amount}`).digest("hex");
    const expBuf = Buffer.from(expectedToken, "utf8");
    const actBuf = Buffer.from(sandboxToken, "utf8");
    if (expBuf.length !== actBuf.length || !crypto2.timingSafeEqual(expBuf, actBuf)) {
      return res.status(400).json({ verified: false, error: "Payment token verification failed." });
    }
    const verifiedPaymentId = `pay_SI${crypto2.randomBytes(6).toString("hex")}`;
    return res.json({
      verified: true,
      orderId,
      paymentId: verifiedPaymentId
    });
  } catch (error) {
    console.error("Verify Razorpay payment failed:", error);
    return res.status(500).json({ verified: false, error: "Payment verification error." });
  }
});
app.post(
  "/api/uploads/product-image",
  express2.json({ limit: "8mb" }),
  async (req, res) => {
    try {
      const adminUser = await verifyAdminBearerToken(req.headers.authorization);
      if (!adminUser) {
        return res.status(401).json({ error: "Administrator authentication required to upload images." });
      }
      const { dataUrl } = req.body;
      if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
        return res.status(400).json({ error: "Please provide a valid JPEG, PNG, or WebP image." });
      }
      const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i);
      if (!match) {
        return res.status(400).json({ error: "Only JPEG, PNG, and WebP images are supported." });
      }
      const fileBuffer = Buffer.from(match[2], "base64");
      const MAX_BYTES = 5 * 1024 * 1024;
      if (fileBuffer.length === 0 || fileBuffer.length > MAX_BYTES) {
        return res.status(413).json({ error: "Image must be smaller than 5 MB." });
      }
      const ext = detectImageExtension(fileBuffer);
      if (!ext) {
        return res.status(400).json({ error: "Invalid image file signature. Use a valid JPG, PNG, or WebP." });
      }
      const safeName = `prod_${Date.now()}_${crypto2.randomBytes(6).toString("hex")}.${ext}`;
      const targetPath = path2.join(UPLOADS_DIR, safeName);
      await fs2.promises.writeFile(targetPath, fileBuffer);
      return res.status(201).json({
        url: `/uploads/${safeName}`,
        filename: safeName,
        size: fileBuffer.length
      });
    } catch (err) {
      console.error("Image upload error:", err);
      return res.status(500).json({ error: "Failed to save uploaded image. Please try again." });
    }
  }
);
var SHIPROCKET_API_BASE = "https://apiv2.shiprocket.in/v1/external";
var cachedShiprocketToken = null;
function isShiprocketConfigured() {
  return Boolean(process.env.SHIPROCKET_EMAIL?.trim() && process.env.SHIPROCKET_PASSWORD?.trim());
}
async function getShiprocketToken(forceRefresh = false) {
  if (!isShiprocketConfigured()) {
    throw new Error("Shiprocket API credentials are not configured on the server.");
  }
  const now = Date.now();
  if (!forceRefresh && cachedShiprocketToken && cachedShiprocketToken.expiresAt > now) {
    return cachedShiprocketToken.token;
  }
  const resp = await fetch(`${SHIPROCKET_API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: process.env.SHIPROCKET_EMAIL.trim(),
      password: process.env.SHIPROCKET_PASSWORD.trim()
    })
  });
  if (!resp.ok) {
    const errText = await resp.text();
    console.error("Shiprocket auth failed:", resp.status, errText);
    throw new Error("Unable to authenticate with Shiprocket. Verify SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD.");
  }
  const data = await resp.json();
  if (!data.token) {
    throw new Error("Shiprocket login response did not include a token.");
  }
  cachedShiprocketToken = {
    token: data.token,
    expiresAt: now + 8 * 24 * 60 * 60 * 1e3
  };
  return data.token;
}
async function shiprocketFetch(endpoint, init = {}) {
  let token = await getShiprocketToken(false);
  let resp = await fetch(`${SHIPROCKET_API_BASE}${endpoint}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init.headers || {},
      Authorization: `Bearer ${token}`
    }
  });
  if (resp.status === 401) {
    token = await getShiprocketToken(true);
    resp = await fetch(`${SHIPROCKET_API_BASE}${endpoint}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init.headers || {},
        Authorization: `Bearer ${token}`
      }
    });
  }
  return resp;
}
function formatShiprocketDate(date) {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1e3);
  const pad = (n) => String(n).padStart(2, "0");
  return `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())} ${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}`;
}
app.get("/api/shipping/shiprocket/status", async (req, res) => {
  const adminUser = await verifyAdminBearerToken(req.headers.authorization);
  if (!adminUser) {
    return res.status(401).json({ error: "Administrator authentication required." });
  }
  return res.json({
    configured: isShiprocketConfigured(),
    pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION?.trim() || "Primary"
  });
});
app.post("/api/shipping/shiprocket/create-shipment", async (req, res) => {
  try {
    const adminUser = await verifyAdminBearerToken(req.headers.authorization);
    if (!adminUser) {
      return res.status(401).json({ error: "Administrator authentication required." });
    }
    if (!isShiprocketConfigured()) {
      return res.status(400).json({
        configured: false,
        error: "Shiprocket API credentials are not configured yet. Add SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD, and SHIPROCKET_PICKUP_LOCATION in your server environment variables."
      });
    }
    const body = req.body;
    const addr = body.shippingAddress;
    if (!body.orderNumber || !addr?.line1 || !addr?.city || !addr?.state || !addr?.postalCode || !Array.isArray(body.items) || body.items.length === 0) {
      return res.status(400).json({ error: "Order address and line items are required for Shiprocket booking." });
    }
    const rawName = (addr.fullName || body.customerName || "Customer").trim();
    const nameParts = rawName.split(/\s+/);
    const firstName = nameParts[0].slice(0, 60);
    const lastName = (nameParts.slice(1).join(" ") || ".").slice(0, 60);
    const phoneDigits = String(addr.phone || body.customerPhone || "").replace(/\D/g, "").slice(-10);
    if (phoneDigits.length < 10) {
      return res.status(400).json({ error: "A valid 10-digit customer phone number is required by Shiprocket." });
    }
    const weight = Math.min(Math.max(Number(body.weightKg) || 0.8, 0.1), 50);
    const length = Math.min(Math.max(Number(body.lengthCm) || 35, 1), 200);
    const breadth = Math.min(Math.max(Number(body.breadthCm) || 28, 1), 200);
    const height = Math.min(Math.max(Number(body.heightCm) || 6, 1), 200);
    const payload = {
      order_id: body.orderNumber.trim().slice(0, 40),
      order_date: formatShiprocketDate(/* @__PURE__ */ new Date()),
      pickup_location: process.env.SHIPROCKET_PICKUP_LOCATION?.trim() || "Primary",
      comment: (body.orderInstructions || "").trim().slice(0, 250),
      billing_customer_name: firstName,
      billing_last_name: lastName,
      billing_address: addr.line1.trim().slice(0, 190),
      billing_address_2: (addr.line2 || "").trim().slice(0, 190),
      billing_city: addr.city.trim().slice(0, 60),
      billing_pincode: addr.postalCode.trim().replace(/\s+/g, "").slice(0, 12),
      billing_state: addr.state.trim().slice(0, 60),
      billing_country: "India",
      billing_email: (body.customerEmail || "care@stylesindia.in").trim().slice(0, 120),
      billing_phone: phoneDigits,
      shipping_is_billing: true,
      order_items: body.items.slice(0, 30).map((item, idx) => ({
        name: (item.title || `Item ${idx + 1}`).trim().slice(0, 120),
        sku: (item.sku || `SI-${idx + 1}`).trim().slice(0, 50),
        units: Math.max(1, Math.round(Number(item.quantity) || 1)),
        selling_price: Math.max(1, Number(item.unitPrice) || 1),
        discount: 0,
        tax: 0
      })),
      payment_method: body.paymentMethod === "COD" ? "COD" : "Prepaid",
      sub_total: Math.max(1, Number(body.totalAmount ?? body.subtotal) || 1),
      length,
      breadth,
      height,
      weight
    };
    const channelId = process.env.SHIPROCKET_CHANNEL_ID?.trim();
    if (channelId) {
      payload.channel_id = channelId;
    }
    const createResp = await shiprocketFetch("/orders/create/adhoc", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    const createData = await createResp.json().catch(() => ({}));
    if (!createResp.ok || !createData.order_id) {
      console.error("Shiprocket create order error:", createResp.status, createData);
      const detail = createData.message || (createData.errors ? Object.values(createData.errors).flat().join(" ") : "") || "Shiprocket rejected the shipment request.";
      return res.status(502).json({ error: detail });
    }
    const shiprocketOrderId = String(createData.order_id);
    const shipmentId = createData.shipment_id ? String(createData.shipment_id) : "";
    let awbCode = createData.awb_code ? String(createData.awb_code) : "";
    let courierName = createData.courier_name ? String(createData.courier_name) : "";
    if (shipmentId && !awbCode) {
      try {
        const awbResp = await shiprocketFetch("/courier/assign/awb", {
          method: "POST",
          body: JSON.stringify({ shipment_id: Number(shipmentId) || shipmentId })
        });
        const awbData = await awbResp.json().catch(() => ({}));
        if (awbResp.ok && awbData.response?.data?.awb_code) {
          awbCode = String(awbData.response.data.awb_code);
          courierName = awbData.response.data.courier_name ? String(awbData.response.data.courier_name) : courierName;
        }
      } catch (awbErr) {
        console.warn("Shiprocket auto AWB assignment skipped:", awbErr);
      }
    }
    const trackingUrl = awbCode ? `https://shiprocket.co/tracking/${encodeURIComponent(awbCode)}` : "";
    return res.status(201).json({
      configured: true,
      deliveryPartner: "Shiprocket",
      shiprocketOrderId,
      shipmentId,
      awbCode,
      courierName,
      trackingUrl,
      status: createData.status || "NEW"
    });
  } catch (err) {
    console.error("Shiprocket create-shipment error:", err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Unable to create Shiprocket shipment right now."
    });
  }
});
app.post("/api/shipping/shiprocket/track", async (req, res) => {
  try {
    const adminUser = await verifyAdminBearerToken(req.headers.authorization);
    if (!adminUser) {
      return res.status(401).json({ error: "Administrator authentication required." });
    }
    if (!isShiprocketConfigured()) {
      return res.status(400).json({
        configured: false,
        error: "Shiprocket API credentials are not configured on the server."
      });
    }
    const { awbCode } = req.body;
    const cleanAwb = typeof awbCode === "string" ? awbCode.trim().replace(/[^a-zA-Z0-9_-]/g, "") : "";
    if (!cleanAwb) {
      return res.status(400).json({ error: "Please provide a valid AWB tracking number." });
    }
    const trackResp = await shiprocketFetch(`/courier/track/awb/${encodeURIComponent(cleanAwb)}`);
    const trackJson = await trackResp.json().catch(() => ({}));
    if (!trackResp.ok) {
      return res.status(502).json({ error: "Unable to fetch live Shiprocket tracking right now." });
    }
    const td = trackJson.tracking_data;
    const summary = td?.shipment_track?.[0];
    return res.json({
      awbCode: cleanAwb,
      currentStatus: summary?.current_status || td?.error || "Awaiting courier scan",
      courierName: summary?.courier_name || "",
      etd: summary?.edd || td?.etd || "",
      trackingUrl: td?.track_url || `https://shiprocket.co/tracking/${encodeURIComponent(cleanAwb)}`,
      activities: (td?.shipment_track_activities || []).slice(0, 6).map((act) => ({
        date: String(act.date || "").slice(0, 40),
        activity: String(act.activity || "").slice(0, 200),
        location: String(act.location || "").slice(0, 100)
      }))
    });
  } catch (err) {
    console.error("Shiprocket track error:", err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : "Unable to retrieve Shiprocket tracking."
    });
  }
});
var BLOG_CATEGORIES_LIST = [
  "Women's Fashion",
  "Ethnic Wear",
  "Unstitched Suits",
  "Kids Fashion",
  "Fashion Trends",
  "Styling Tips",
  "Fashion Guides"
];
var CURATED_BLOG_MEDIA = [
  {
    url: "/assets/blog/blog_embroidery_craft.jpg",
    topics: ["embroidery", "zardozi", "banarasi", "chanderi", "unstitched", "fabric", "craft", "silk", "care", "suit", "women"]
  },
  {
    url: "/assets/blog/blog_festive_styling.jpg",
    topics: ["wedding", "festive", "styling", "trend", "dupatta", "guide", "ethnic", "jewelry", "occasion", "diwali", "sangeet", "women"]
  },
  {
    url: "/assets/blog/blog_kids_jodhpuri.jpg",
    topics: ["kids", "jodhpuri", "boys", "bandhgala", "tailored", "children", "size", "fit", "royal", "wedding"]
  }
];
function slugifyServerBlog(input) {
  return input.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/(^-|-$)/g, "").slice(0, 160);
}
function pickCuratedImagesForTopic(keyword, category, catalogItems) {
  const q = `${keyword} ${category}`.toLowerCase();
  const scored = CURATED_BLOG_MEDIA.map((m) => {
    let score = 0;
    for (const t of m.topics) {
      if (q.includes(t)) score += 3;
    }
    if (q.includes("kid") && m.url.includes("kids")) score += 8;
    if (q.includes("jodhpuri") && m.url.includes("jodhpuri")) score += 8;
    if ((q.includes("unstitched") || q.includes("embroid") || q.includes("silk")) && m.url.includes("embroidery")) score += 5;
    if ((q.includes("style") || q.includes("trend") || q.includes("wedding") || q.includes("dupatta")) && m.url.includes("festive")) score += 5;
    return { url: m.url, score };
  }).sort((a, b) => b.score - a.score);
  const uniquePool = scored.map((s) => s.url);
  for (const item of catalogItems) {
    if (item.image && typeof item.image === "string" && !uniquePool.includes(item.image)) {
      uniquePool.push(item.image);
    }
  }
  const featured = uniquePool[0] || "/assets/blog/blog_embroidery_craft.jpg";
  const inline1 = uniquePool[1] || "/assets/blog/blog_festive_styling.jpg";
  const inline2 = uniquePool[2] || "/assets/blog/blog_kids_jodhpuri.jpg";
  return { featured, inline1, inline2 };
}
function resolveFirestoreDatabaseId() {
  if (process.env.FIREBASE_DATABASE_ID?.trim()) {
    return process.env.FIREBASE_DATABASE_ID.trim();
  }
  try {
    const cfgPath = path2.resolve(__dirname, "firebase-applet-config.json");
    if (fs2.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs2.readFileSync(cfgPath, "utf8"));
      if (parsed.firestoreDatabaseId) return parsed.firestoreDatabaseId;
    }
  } catch {
  }
  return "(default)";
}
var FIRESTORE_DATABASE_ID = resolveFirestoreDatabaseId();
app.post("/api/blog/generate", async (req, res) => {
  try {
    const adminUser = await verifyAdminBearerToken(req.headers.authorization);
    if (!adminUser) {
      return res.status(401).json({ error: "Administrator authentication required to generate blogs." });
    }
    const body = req.body;
    const keyword = typeof body.keyword === "string" ? body.keyword.trim().slice(0, 180) : "";
    if (keyword.length < 3) {
      return res.status(400).json({ error: "Please enter a blog keyword or topic (at least 3 characters)." });
    }
    const requestedCategory = typeof body.category === "string" && BLOG_CATEGORIES_LIST.includes(body.category) ? body.category : "";
    const tone = typeof body.tone === "string" && body.tone.trim() ? body.tone.trim().slice(0, 120) : "Refined, authoritative, warm Indian luxury fashion magazine editorial";
    const catalogItems = Array.isArray(body.catalogItems) ? body.catalogItems.filter((c) => typeof c?.id === "string" && typeof c?.title === "string").slice(0, 20).map((c) => ({
      id: String(c.id).slice(0, 128),
      title: String(c.title).slice(0, 160),
      categoryName: String(c.categoryName || "").slice(0, 80),
      price: Number(c.price) || 0,
      image: typeof c.image === "string" ? c.image.slice(0, 500) : ""
    })) : [];
    const catalogContext = catalogItems.length > 0 ? catalogItems.map((c) => `- ID: ${c.id} | Title: ${c.title} | Category: ${c.categoryName} | Price: \u20B9${c.price}`).join("\n") : "No catalog items passed.";
    const prompt = `Write a complete, original, long-form SEO-optimized fashion blog post for StylesIndia ("Discover Your Style. Wear Your Elegance.") \u2014 an Indian luxury ethnic wear boutique specializing in Ladies' Unstitched Embroidered Suits (Chanderi, Banarasi, Lucknowi Chikankari) and Kids' Royal Jodhpuri Suits.

Target Keyword / Topic: "${keyword}"
${requestedCategory ? `Preferred Category: ${requestedCategory}` : `Choose the best category from: ${BLOG_CATEGORIES_LIST.join(", ")}`}
Tone: ${tone}

Live StylesIndia Product Catalogue (pick 2 to 4 relevant product IDs ONLY from this list for relatedProductIds):
${catalogContext}

Content Requirements:
- Write 850 to 1,250 words in natural, engaging English suitable for Indian ethnic fashion readers.
- Structure the article in clean Markdown-lite:
  - Start directly with an engaging 1-paragraph introduction (NO H1 heading in the body \u2014 the title is rendered separately as H1).
  - Use clear "## " H2 headings and "### " H3 subheadings.
  - Include bullet lists ("- **Point:** detail") and numbered checklists ("1. **Step:** detail") where helpful.
  - Place exactly TWO standalone image placeholder lines at natural section breaks inside the article using this exact syntax:
    ![Descriptive SEO alt text relevant to that section](__IMAGE_1__)
    and later:
    ![Descriptive SEO alt text relevant to that section](__IMAGE_2__)
  - End with a "## Final Thoughts" or "## Conclusion" section inviting readers to explore StylesIndia's handcrafted ensembles.
- Do NOT stuff keywords awkwardly. Keep seoTitle 35\u201360 characters and seoDescription 120\u2013158 characters.
- Include 4\u20135 helpful, authentic FAQs.
- Provide 3 descriptive, watermark-free SEO alt texts: featuredImageAlt, inlineImage1Alt, inlineImage2Alt.`;
    const ai = getGeminiClient();
    let interaction = null;
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        interaction = await ai.interactions.create({
          model: "gemini-helium",
          input: prompt,
          system_instruction: "You are a senior fashion editor and SEO strategist for StylesIndia, a luxury Indian ethnic wear boutique. Return strictly valid JSON matching the provided schema.",
          generation_config: { thinking_level: "low" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                title: { type: "string" },
                slug: { type: "string" },
                excerpt: { type: "string" },
                content: { type: "string" },
                category: { type: "string" },
                tags: { type: "array", items: { type: "string" } },
                seoTitle: { type: "string" },
                seoDescription: { type: "string" },
                focusKeyword: { type: "string" },
                secondaryKeywords: { type: "array", items: { type: "string" } },
                featuredImageAlt: { type: "string" },
                inlineImage1Alt: { type: "string" },
                inlineImage2Alt: { type: "string" },
                faqs: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      question: { type: "string" },
                      answer: { type: "string" }
                    },
                    required: ["question", "answer"]
                  }
                },
                relatedProductIds: { type: "array", items: { type: "string" } }
              },
              required: [
                "title",
                "slug",
                "excerpt",
                "content",
                "category",
                "tags",
                "seoTitle",
                "seoDescription",
                "focusKeyword",
                "secondaryKeywords",
                "featuredImageAlt",
                "inlineImage1Alt",
                "inlineImage2Alt",
                "faqs",
                "relatedProductIds"
              ]
            }
          },
          store: false
        });
        break;
      } catch (err) {
        const errStatus = getHttpStatusFromError(err);
        const isTransient = errStatus === 429 || errStatus === 502 || errStatus === 503 || errStatus === 504;
        if (!isTransient || attempt === maxAttempts) throw err;
        await sleep2(600 * attempt);
      }
    }
    const rawJson = interaction?.output_text?.trim();
    if (!rawJson) {
      return res.status(502).json({ error: "AI returned an empty blog response. Please try again." });
    }
    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      const cleaned = rawJson.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
      parsed = JSON.parse(cleaned);
    }
    const chosenCategory = requestedCategory || (BLOG_CATEGORIES_LIST.includes(parsed.category) ? parsed.category : "Ethnic Wear");
    const images = pickCuratedImagesForTopic(keyword, chosenCategory, catalogItems);
    const safeContent = String(parsed.content || "").replace(/__IMAGE_1__/g, images.inline1).replace(/__IMAGE_2__/g, images.inline2).trim().slice(0, 29e3);
    const words = safeContent.split(/\s+/).filter(Boolean).length;
    const validCatalogIds = new Set(catalogItems.map((c) => c.id));
    const relatedProductIds = (Array.isArray(parsed.relatedProductIds) ? parsed.relatedProductIds : []).filter((id) => validCatalogIds.has(id)).slice(0, 6);
    const finalSlug = slugifyServerBlog(parsed.slug || parsed.title || keyword) || `blog-${Date.now()}`;
    return res.json({
      title: String(parsed.title || keyword).trim().slice(0, 180),
      slug: finalSlug,
      excerpt: String(parsed.excerpt || "").trim().slice(0, 400),
      content: safeContent,
      featuredImage: images.featured,
      featuredImageAlt: String(parsed.featuredImageAlt || parsed.title || keyword).trim().slice(0, 240),
      galleryImages: [images.inline1, images.inline2],
      galleryImageAlts: [
        String(parsed.inlineImage1Alt || `${keyword} styling detail`).trim().slice(0, 240),
        String(parsed.inlineImage2Alt || `${keyword} editorial showcase`).trim().slice(0, 240)
      ],
      category: chosenCategory,
      tags: (Array.isArray(parsed.tags) ? parsed.tags : []).map((t) => String(t).trim().slice(0, 50)).filter(Boolean).slice(0, 10),
      seoTitle: String(parsed.seoTitle || parsed.title || keyword).trim().slice(0, 120),
      seoDescription: String(parsed.seoDescription || parsed.excerpt || "").trim().slice(0, 300),
      focusKeyword: String(parsed.focusKeyword || keyword).trim().slice(0, 120),
      secondaryKeywords: (Array.isArray(parsed.secondaryKeywords) ? parsed.secondaryKeywords : []).map((k) => String(k).trim().slice(0, 80)).filter(Boolean).slice(0, 10),
      faqs: (Array.isArray(parsed.faqs) ? parsed.faqs : []).filter((f) => f && typeof f.question === "string" && typeof f.answer === "string").map((f) => ({
        question: f.question.trim().slice(0, 260),
        answer: f.answer.trim().slice(0, 1e3)
      })).slice(0, 10),
      relatedProductIds: relatedProductIds.length > 0 ? relatedProductIds : catalogItems.slice(0, 2).map((c) => c.id),
      author: "StylesIndia",
      readingTimeMinutes: Math.max(1, Math.min(60, Math.round(words / 200)))
    });
  } catch (err) {
    console.error("AI Blog generation error:", err);
    const rawMessage = err instanceof Error ? err.message : String(err ?? "");
    const status = getHttpStatusFromError(err);
    if (rawMessage.includes("GEMINI_API_KEY is not configured")) {
      return res.status(503).json({ error: "GEMINI_API_KEY is not configured on the server." });
    }
    if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
      return res.status(429).json({
        error: "Gemini API rate limit reached. Please wait a few seconds and click Generate Blog again."
      });
    }
    if (status === 503 || rawMessage.includes("UNAVAILABLE")) {
      return res.status(503).json({
        error: "The AI writer is temporarily busy. Please retry in a moment."
      });
    }
    return res.status(500).json({ error: "Failed to generate blog post. Please try again." });
  }
});
app.post("/api/blog/regenerate-title", async (req, res) => {
  try {
    const adminUser = await verifyAdminBearerToken(req.headers.authorization);
    if (!adminUser) {
      return res.status(401).json({ error: "Administrator authentication required." });
    }
    const { keyword, currentTitle } = req.body;
    const topic = String(keyword || currentTitle || "").trim().slice(0, 180);
    if (!topic) {
      return res.status(400).json({ error: "Provide a keyword or current title to regenerate." });
    }
    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: `Generate ONE fresh, compelling, click-worthy SEO blog title (45-70 chars) different from "${currentTitle || ""}" for the Indian ethnic wear brand StylesIndia on the topic: "${topic}". Also provide a matching slug, seoTitle (40-60 chars), and seoDescription (125-155 chars).`,
      system_instruction: "Return strictly valid JSON matching the schema.",
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            slug: { type: "string" },
            seoTitle: { type: "string" },
            seoDescription: { type: "string" }
          },
          required: ["title", "slug", "seoTitle", "seoDescription"]
        }
      },
      store: false
    });
    const text = interaction.output_text?.trim();
    if (!text) return res.status(502).json({ error: "AI returned an empty title response." });
    const data = JSON.parse(text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim());
    return res.json({
      title: String(data.title || topic).trim().slice(0, 180),
      slug: slugifyServerBlog(data.slug || data.title || topic),
      seoTitle: String(data.seoTitle || data.title || topic).trim().slice(0, 120),
      seoDescription: String(data.seoDescription || "").trim().slice(0, 300)
    });
  } catch (err) {
    console.error("Regenerate blog title error:", err);
    return res.status(500).json({ error: "Unable to regenerate title right now. Please try again." });
  }
});
function escapeXml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
app.get("/sitemap.xml", async (req, res) => {
  const configuredBase = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  const inferredBase = `${req.protocol}://${req.get("host")}`;
  const baseUrl = configuredBase || inferredBase;
  const today = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
  const staticPaths = [
    { path: "/", priority: "1.0", freq: "daily" },
    { path: "/#/shop", priority: "0.9", freq: "daily" },
    { path: "/#/women", priority: "0.9", freq: "weekly" },
    { path: "/#/kids", priority: "0.9", freq: "weekly" },
    { path: "/#/new-arrivals", priority: "0.8", freq: "weekly" },
    { path: "/#/blog", priority: "0.9", freq: "daily" },
    { path: "/#/wholesale", priority: "0.8", freq: "monthly" },
    { path: "/#/style-profile", priority: "0.7", freq: "monthly" },
    { path: "/#/about", priority: "0.6", freq: "monthly" },
    { path: "/#/contact", priority: "0.6", freq: "monthly" },
    { path: "/#/faqs", priority: "0.5", freq: "monthly" }
  ];
  const blogEntries = [];
  if (FIREBASE_PROJECT_ID) {
    try {
      const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/blogs?pageSize=200`;
      const fsResp = await fetch(restUrl);
      if (fsResp.ok) {
        const fsJson = await fsResp.json();
        for (const docItem of fsJson.documents || []) {
          const status = docItem.fields?.status?.stringValue;
          const slug = docItem.fields?.slug?.stringValue;
          if (status === "published" && slug) {
            const rawDate = docItem.fields?.publishedAt?.stringValue || today;
            const lastmod = rawDate.slice(0, 10);
            blogEntries.push({
              loc: `${baseUrl}/#/blog/${encodeURIComponent(slug)}`,
              lastmod,
              priority: "0.8",
              freq: "weekly"
            });
          }
        }
      }
    } catch (err) {
      console.warn("Sitemap Firestore blog read skipped:", err);
    }
  }
  const urls = [
    ...staticPaths.map((s) => ({
      loc: `${baseUrl}${s.path}`,
      lastmod: today,
      priority: s.priority,
      freq: s.freq
    })),
    ...blogEntries
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.freq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  ).join("\n")}
</urlset>`;
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  return res.send(xml);
});
mountVirtualTryOnRoutes(app, {
  baseDir: __dirname,
  uploadsDir: UPLOADS_DIR,
  getGeminiClient
});
app.all("/api/*", (req, res) => {
  res.status(404).json({
    error: `API endpoint not found (${req.method} ${req.path}). Please ensure the latest server.js build is deployed and restarted.`,
    method: req.method,
    path: req.path
  });
});
async function startServer() {
  const PORT = Number(process.env.PORT) || 3e3;
  const isCompiledBundle = __filename.endsWith(".js");
  const isProduction = process.env.NODE_ENV === "production" || isCompiledBundle;
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve(__dirname, "dist");
    app.use(
      express2.static(distPath, {
        maxAge: "7d",
        setHeaders(res, filePath) {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache");
            res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
          }
        }
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
      res.sendFile(path2.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`StylesIndia server running on port ${PORT} (${isProduction ? "production" : "development"})`);
  });
}
startServer();
