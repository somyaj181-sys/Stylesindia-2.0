import 'dotenv/config';
import dotenv from 'dotenv';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure .env adjacent to server.js / server.ts is loaded regardless of Hostinger CWD
const localEnvPath = path.resolve(__dirname, '.env');
if (fs.existsSync(localEnvPath)) {
  dotenv.config({ path: localEnvPath });
}

const app = express();

// Trust Hostinger / Nginx / LiteSpeed reverse proxy headers
app.set('trust proxy', 1);
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path === '/api/uploads/product-image') {
    return next();
  }
  return express.json({ limit: '1mb' })(req, res, next);
});

// Optional explicit origin allowlist for split static + Node.js Hostinger deployments
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

if (allowedOrigins.length > 0) {
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });
}

// Ephemeral server-only HMAC secret for Razorpay sandbox signature verification when live keys are unset
const SANDBOX_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');

// Resolve Firebase Project ID for RS256 ID token verification (works in Node 18+ without JSON import assertions)
function resolveFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID?.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    }
  } catch (err) {
    console.warn('Could not read firebase-applet-config.json for projectId:', err);
  }
  return '';
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS || 'somyaj181@gmail.com')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

// Persistent directory for uploaded product images (outside dist/ so rebuilds never wipe uploads)
const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    maxAge: '30d',
    immutable: true,
    dotfiles: 'deny',
    index: false,
    setHeaders(res) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedFirebaseCerts && cachedFirebaseCerts.expiresAt > now) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public verification certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(Math.max(Number(maxAgeMatch[1]), 300), 86400) : 3600;
  cachedFirebaseCerts = { certs, expiresAt: now + maxAgeSec * 1000 };
  return certs;
}

function base64UrlDecode(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

async function verifyAdminBearerToken(authHeader: string | undefined): Promise<{ uid: string; email: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ') || !FIREBASE_PROJECT_ID) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(base64UrlDecode(headerB64).toString('utf8'));
    payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return null;
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const validSig = verifier.verify(certPem, base64UrlDecode(sigB64));
  if (!validSig) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 60 ||
    payload.email_verified !== true ||
    typeof payload.email !== 'string' ||
    !ADMIN_EMAILS.has(payload.email.toLowerCase())
  ) {
    return null;
  }

  return { uid: payload.sub, email: payload.email.toLowerCase() };
}

function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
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
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'StylesIndia',
    assistantConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface IncomingSiteInfo {
  contactEmail?: string;
  contactPhone?: string;
  storeAddress?: string;
  businessHours?: string;
  freeShippingThreshold?: number;
  flatDeliveryCharge?: number;
}

function getHttpStatusFromError(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const candidate = err as { status?: unknown; statusCode?: unknown; code?: unknown; message?: unknown };
  if (typeof candidate.status === 'number') return candidate.status;
  if (typeof candidate.statusCode === 'number') return candidate.statusCode;
  if (typeof candidate.code === 'number') return candidate.code;
  if (typeof candidate.message === 'string') {
    const match = candidate.message.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
    if (match) return Number(match[1]);
  }
  return undefined;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      messages?: IncomingChatMessage[];
      catalogSummary?: string;
      styleProfileSummary?: string;
      orderSummary?: string;
      chatbotTone?: string;
      siteInfo?: IncomingSiteInfo;
    };

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return res.status(400).json({ error: 'Please provide a message to StylesIndia Assistant.' });
    }

    const cleanedTurns = body.messages
      .slice(-16)
      .filter(
        (m): m is IncomingChatMessage =>
          (m?.role === 'user' || m?.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .map((m) => ({
        role: m.role,
        text: m.content.trim().slice(0, 1200),
      }));

    // Drop any leading assistant messages (e.g. initial welcome greeting) so conversation starts on a user turn
    const firstUserIdx = cleanedTurns.findIndex((t) => t.role === 'user');
    const orderedTurns = firstUserIdx >= 0 ? cleanedTurns.slice(firstUserIdx).slice(-12) : [];

    if (orderedTurns.length === 0) {
      return res.status(400).json({ error: 'Message content cannot be empty.' });
    }

    // Merge consecutive turns from the same role for clean alternating history
    const mergedTurns: { role: 'user' | 'assistant'; text: string }[] = [];
    for (const turn of orderedTurns) {
      const prev = mergedTurns[mergedTurns.length - 1];
      if (prev && prev.role === turn.role) {
        prev.text = `${prev.text}\n${turn.text}`.slice(0, 2000);
      } else {
        mergedTurns.push({ ...turn });
      }
    }

    const lastUserText =
      [...mergedTurns].reverse().find((t) => t.role === 'user')?.text.toLowerCase() || '';

    const interactionInput = mergedTurns.map((turn) =>
      turn.role === 'assistant'
        ? {
            type: 'model_output' as const,
            content: [{ type: 'text' as const, text: turn.text }],
          }
        : {
            type: 'user_input' as const,
            content: [{ type: 'text' as const, text: turn.text }],
          }
    );

    const catalogContext =
      typeof body.catalogSummary === 'string' ? body.catalogSummary.slice(0, 8000) : '';
    const profileContext =
      typeof body.styleProfileSummary === 'string' ? body.styleProfileSummary.slice(0, 1200) : '';
    const orderContext =
      typeof body.orderSummary === 'string' ? body.orderSummary.slice(0, 2000) : '';
    const toneNote =
      typeof body.chatbotTone === 'string' && body.chatbotTone.trim().length > 0
        ? body.chatbotTone.trim().slice(0, 200)
        : 'Warm, refined, knowledgeable Indian luxury boutique stylist.';

    const info = body.siteInfo || {};
    const contactEmail =
      typeof info.contactEmail === 'string' && info.contactEmail.trim()
        ? info.contactEmail.trim().slice(0, 160)
        : 'care@stylesindia.in';
    const contactPhone =
      typeof info.contactPhone === 'string' && info.contactPhone.trim()
        ? info.contactPhone.trim().slice(0, 40)
        : '';
    const storeAddress =
      typeof info.storeAddress === 'string' && info.storeAddress.trim()
        ? info.storeAddress.trim().slice(0, 400)
        : '';
    const businessHours =
      typeof info.businessHours === 'string' && info.businessHours.trim()
        ? info.businessHours.trim().slice(0, 120)
        : '';
    const freeShippingThreshold =
      typeof info.freeShippingThreshold === 'number' && Number.isFinite(info.freeShippingThreshold)
        ? Math.max(0, info.freeShippingThreshold)
        : 4999;
    const flatDeliveryCharge =
      typeof info.flatDeliveryCharge === 'number' && Number.isFinite(info.flatDeliveryCharge)
        ? Math.max(0, info.flatDeliveryCharge)
        : 199;

    const systemInstruction = `You are StylesIndia Assistant, the official shopping concierge and customer care advisor for StylesIndia ("Discover Your Style. Wear Your Elegance.").

Tone: ${toneNote}
Be concise, warm, helpful, and accurate (typically 2-5 short sentences or clean bullet points). Use Indian Rupees (₹) for pricing. Never invent products, SKUs, or order statuses that are not in the provided live context.

Store Policies & Contact Details:
- Categories: Ladies' Unstitched Embroidered Suits (3-piece unstitched fabric sets: kurta, bottom, dupatta) and Kids' Jodhpuri Suits (tailored royal bandhgala jacket + trousers/churidar).
- Shipping: Complimentary insured shipping across India on orders above ₹${freeShippingThreshold.toLocaleString('en-IN')}; flat ₹${flatDeliveryCharge.toLocaleString('en-IN')} delivery below that threshold. Standard dispatch in 24-48 hours; delivery in 4-7 business days via Shiprocket & trusted courier partners.
- Returns & Refunds: Easy 7-day return/exchange for unused, unstitched items with original tags intact. Refunds processed to original payment method within 5-7 business days.
- Payment Methods: Cash on Delivery (COD) and secure online payments via Razorpay (UPI, Credit/Debit Cards, NetBanking).
- Customer Care Email: ${contactEmail}${contactPhone ? `\n- Phone: ${contactPhone}` : ''}${businessHours ? `\n- Business Hours: ${businessHours}` : ''}${storeAddress ? `\n- Studio Address: ${storeAddress.replace(/\n+/g, ', ')}` : ''}
- Escalation: If the customer asks for a human agent, reports a damaged order, requests custom bulk wedding orders, or wants a refund investigation, clearly offer to open a Customer Support Ticket with our care desk (${contactEmail}).

LIVE PRODUCT CATALOG:
${catalogContext || 'Catalog data currently loading.'}

CUSTOMER STYLE PROFILE:
${profileContext || 'Guest visitor (no saved style profile yet). Invite them to try our Style Quiz for personalized curation.'}

CUSTOMER ORDERS (if signed in):
${orderContext || 'No active orders shared in this session.'}`;

    const ai = getGeminiClient();

    let interaction: Awaited<ReturnType<typeof ai.interactions.create>> | null = null;
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: interactionInput,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
        });
        break;
      } catch (err) {
        const errStatus = getHttpStatusFromError(err);
        const isTransient = errStatus === 429 || errStatus === 502 || errStatus === 503 || errStatus === 504;
        if (!isTransient || attempt === maxAttempts) {
          throw err;
        }
        await sleep(500 * attempt);
      }
    }

    const reply = interaction?.output_text?.trim();
    if (!reply) {
      return res.status(502).json({
        error: 'StylesIndia Assistant returned an empty response. Please try again.',
      });
    }

    const suggestEscalation =
      /human|agent|representative|complaint|damage|refund|escalat|ticket|call me|wrong item/.test(lastUserText);

    return res.json({ reply, suggestEscalation });
  } catch (err: unknown) {
    console.error('StylesIndia Assistant error:', err);
    const rawMessage = err instanceof Error ? err.message : String(err ?? '');
    const status = getHttpStatusFromError(err);

    if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
      return res.status(503).json({
        error: 'StylesIndia Assistant is not configured yet. Please set GEMINI_API_KEY on the server.',
      });
    }

    if (
      status === 401 ||
      status === 403 ||
      rawMessage.includes('API_KEY_INVALID') ||
      rawMessage.includes('PERMISSION_DENIED')
    ) {
      return res.status(status === 401 ? 401 : 403).json({
        error:
          'Unable to authenticate StylesIndia Assistant. Please check the API key configured in Settings > Secrets (or your server .env).',
      });
    }

    if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
      return res.status(429).json({
        error:
          'StylesIndia Assistant is experiencing high demand or quota limits right now. Please try again shortly or open a support ticket.',
      });
    }

    if (status === 503 || rawMessage.includes('UNAVAILABLE')) {
      return res.status(503).json({
        error:
          'StylesIndia Assistant is temporarily busy. Please try again in a moment or contact our support desk.',
      });
    }

    return res.status(500).json({
      error: 'Unable to reach StylesIndia Assistant right now. Please try again or contact our support desk.',
    });
  }
});

// Razorpay Payment Order Creation (supports live credentials via env vars or verified test checkout flow)
app.post('/api/payments/razorpay/create-order', async (req: Request, res: Response) => {
  try {
    const { amountInRupees, receipt } = req.body as {
      amountInRupees?: number;
      receipt?: string;
    };

    if (typeof amountInRupees !== 'number' || !Number.isFinite(amountInRupees) || amountInRupees <= 0 || amountInRupees > 5000000) {
      return res.status(400).json({ error: 'Invalid order amount.' });
    }

    const amountPaise = Math.round(amountInRupees * 100);
    const safeReceipt =
      typeof receipt === 'string' && receipt.trim().length > 0
        ? receipt.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)
        : `SI_${Date.now()}`;

    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (keyId && keySecret) {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: safeReceipt,
        }),
      });

      if (!rzpRes.ok) {
        const errText = await rzpRes.text();
        console.error('Razorpay API error:', errText);
        return res.status(502).json({ error: 'Unable to initialize Razorpay payment order.' });
      }

      const rzpData = (await rzpRes.json()) as { id: string; amount: number; currency: string };
      return res.json({
        mode: 'live',
        keyId,
        orderId: rzpData.id,
        amount: rzpData.amount,
        currency: rzpData.currency,
      });
    }

    // Verified Sandbox Checkout Order (signed server-side so payment verification remains cryptographic)
    const orderId = `order_SI${crypto.randomBytes(6).toString('hex')}`;
    const sandboxToken = crypto
      .createHmac('sha256', SANDBOX_SIGNING_SECRET)
      .update(`${orderId}|${amountPaise}`)
      .digest('hex');

    return res.json({
      mode: 'sandbox',
      orderId,
      amount: amountPaise,
      currency: 'INR',
      sandboxToken,
    });
  } catch (error) {
    console.error('Create Razorpay order failed:', error);
    return res.status(500).json({ error: 'Failed to create payment order.' });
  }
});

// Razorpay Payment Signature Verification
app.post('/api/payments/razorpay/verify', (req: Request, res: Response) => {
  try {
    const { mode, orderId, paymentId, signature, amount, sandboxToken } = req.body as {
      mode?: 'live' | 'sandbox';
      orderId?: string;
      paymentId?: string;
      signature?: string;
      amount?: number;
      sandboxToken?: string;
    };

    if (!orderId || typeof orderId !== 'string') {
      return res.status(400).json({ error: 'Missing orderId for payment verification.' });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (mode === 'live' && keySecret) {
      if (!paymentId || !signature) {
        return res.status(400).json({ error: 'Missing Razorpay payment signature.' });
      }
      const expected = crypto
        .createHmac('sha256', keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const expectedBuf = Buffer.from(expected, 'utf8');
      const actualBuf = Buffer.from(signature, 'utf8');
      if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
        return res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
      }
      return res.json({ verified: true, orderId, paymentId });
    }

    // Verify sandbox checkout token cryptographically against server-only secret
    if (typeof amount !== 'number' || !sandboxToken || typeof sandboxToken !== 'string') {
      return res.status(400).json({ verified: false, error: 'Invalid payment verification payload.' });
    }

    const expectedToken = crypto
      .createHmac('sha256', SANDBOX_SIGNING_SECRET)
      .update(`${orderId}|${amount}`)
      .digest('hex');

    const expBuf = Buffer.from(expectedToken, 'utf8');
    const actBuf = Buffer.from(sandboxToken, 'utf8');
    if (expBuf.length !== actBuf.length || !crypto.timingSafeEqual(expBuf, actBuf)) {
      return res.status(400).json({ verified: false, error: 'Payment token verification failed.' });
    }

    const verifiedPaymentId = `pay_SI${crypto.randomBytes(6).toString('hex')}`;
    return res.json({
      verified: true,
      orderId,
      paymentId: verifiedPaymentId,
    });
  } catch (error) {
    console.error('Verify Razorpay payment failed:', error);
    return res.status(500).json({ verified: false, error: 'Payment verification error.' });
  }
});

// Admin Product Image Upload (verifies Firebase admin ID token, magic bytes, and 5MB cap)
app.post(
  '/api/uploads/product-image',
  express.json({ limit: '8mb' }),
  async (req: Request, res: Response) => {
    try {
      const adminUser = await verifyAdminBearerToken(req.headers.authorization);
      if (!adminUser) {
        return res.status(401).json({ error: 'Administrator authentication required to upload images.' });
      }

      const { dataUrl } = req.body as { dataUrl?: string; filename?: string };
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
        return res.status(400).json({ error: 'Please provide a valid JPEG, PNG, or WebP image.' });
      }

      const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i);
      if (!match) {
        return res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
      }

      const fileBuffer = Buffer.from(match[2], 'base64');
      const MAX_BYTES = 5 * 1024 * 1024;
      if (fileBuffer.length === 0 || fileBuffer.length > MAX_BYTES) {
        return res.status(413).json({ error: 'Image must be smaller than 5 MB.' });
      }

      const ext = detectImageExtension(fileBuffer);
      if (!ext) {
        return res.status(400).json({ error: 'Invalid image file signature. Use a valid JPG, PNG, or WebP.' });
      }

      const safeName = `prod_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const targetPath = path.join(UPLOADS_DIR, safeName);
      await fs.promises.writeFile(targetPath, fileBuffer);

      return res.status(201).json({
        url: `/uploads/${safeName}`,
        filename: safeName,
        size: fileBuffer.length,
      });
    } catch (err) {
      console.error('Image upload error:', err);
      return res.status(500).json({ error: 'Failed to save uploaded image. Please try again.' });
    }
  }
);

// --- Shiprocket Delivery Agent Integration (Server-Side Proxy) ---
const SHIPROCKET_API_BASE = 'https://apiv2.shiprocket.in/v1/external';
let cachedShiprocketToken: { token: string; expiresAt: number } | null = null;

function isShiprocketConfigured(): boolean {
  return Boolean(process.env.SHIPROCKET_EMAIL?.trim() && process.env.SHIPROCKET_PASSWORD?.trim());
}

async function getShiprocketToken(forceRefresh = false): Promise<string> {
  if (!isShiprocketConfigured()) {
    throw new Error('Shiprocket API credentials are not configured on the server.');
  }
  const now = Date.now();
  if (!forceRefresh && cachedShiprocketToken && cachedShiprocketToken.expiresAt > now) {
    return cachedShiprocketToken.token;
  }

  const resp = await fetch(`${SHIPROCKET_API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.SHIPROCKET_EMAIL!.trim(),
      password: process.env.SHIPROCKET_PASSWORD!.trim(),
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    console.error('Shiprocket auth failed:', resp.status, errText);
    throw new Error('Unable to authenticate with Shiprocket. Verify SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD.');
  }

  const data = (await resp.json()) as { token?: string };
  if (!data.token) {
    throw new Error('Shiprocket login response did not include a token.');
  }

  // Shiprocket tokens remain valid for ~10 days; cache safely for 8 days
  cachedShiprocketToken = {
    token: data.token,
    expiresAt: now + 8 * 24 * 60 * 60 * 1000,
  };
  return data.token;
}

async function shiprocketFetch(endpoint: string, init: RequestInit = {}): Promise<globalThis.Response> {
  let token = await getShiprocketToken(false);
  let resp = await fetch(`${SHIPROCKET_API_BASE}${endpoint}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (resp.status === 401) {
    token = await getShiprocketToken(true);
    resp = await fetch(`${SHIPROCKET_API_BASE}${endpoint}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  }
  return resp;
}

function formatShiprocketDate(date: Date): string {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())} ${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}`;
}

app.get('/api/shipping/shiprocket/status', async (req: Request, res: Response) => {
  const adminUser = await verifyAdminBearerToken(req.headers.authorization);
  if (!adminUser) {
    return res.status(401).json({ error: 'Administrator authentication required.' });
  }
  return res.json({
    configured: isShiprocketConfigured(),
    pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION?.trim() || 'Primary',
  });
});

app.post('/api/shipping/shiprocket/create-shipment', async (req: Request, res: Response) => {
  try {
    const adminUser = await verifyAdminBearerToken(req.headers.authorization);
    if (!adminUser) {
      return res.status(401).json({ error: 'Administrator authentication required.' });
    }

    if (!isShiprocketConfigured()) {
      return res.status(400).json({
        configured: false,
        error:
          'Shiprocket API credentials are not configured yet. Add SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD, and SHIPROCKET_PICKUP_LOCATION in your server environment variables.',
      });
    }

    const body = req.body as {
      orderNumber?: string;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      shippingAddress?: {
        fullName?: string;
        phone?: string;
        line1?: string;
        line2?: string;
        city?: string;
        state?: string;
        postalCode?: string;
      };
      items?: {
        title?: string;
        sku?: string;
        quantity?: number;
        unitPrice?: number;
      }[];
      subtotal?: number;
      totalAmount?: number;
      paymentMethod?: 'COD' | 'RAZORPAY';
      orderInstructions?: string;
      weightKg?: number;
      lengthCm?: number;
      breadthCm?: number;
      heightCm?: number;
    };

    const addr = body.shippingAddress;
    if (
      !body.orderNumber ||
      !addr?.line1 ||
      !addr?.city ||
      !addr?.state ||
      !addr?.postalCode ||
      !Array.isArray(body.items) ||
      body.items.length === 0
    ) {
      return res.status(400).json({ error: 'Order address and line items are required for Shiprocket booking.' });
    }

    const rawName = (addr.fullName || body.customerName || 'Customer').trim();
    const nameParts = rawName.split(/\s+/);
    const firstName = nameParts[0].slice(0, 60);
    const lastName = (nameParts.slice(1).join(' ') || '.').slice(0, 60);
    const phoneDigits = String(addr.phone || body.customerPhone || '').replace(/\D/g, '').slice(-10);
    if (phoneDigits.length < 10) {
      return res.status(400).json({ error: 'A valid 10-digit customer phone number is required by Shiprocket.' });
    }

    const weight = Math.min(Math.max(Number(body.weightKg) || 0.8, 0.1), 50);
    const length = Math.min(Math.max(Number(body.lengthCm) || 35, 1), 200);
    const breadth = Math.min(Math.max(Number(body.breadthCm) || 28, 1), 200);
    const height = Math.min(Math.max(Number(body.heightCm) || 6, 1), 200);

    const payload: Record<string, unknown> = {
      order_id: body.orderNumber.trim().slice(0, 40),
      order_date: formatShiprocketDate(new Date()),
      pickup_location: process.env.SHIPROCKET_PICKUP_LOCATION?.trim() || 'Primary',
      comment: (body.orderInstructions || '').trim().slice(0, 250),
      billing_customer_name: firstName,
      billing_last_name: lastName,
      billing_address: addr.line1.trim().slice(0, 190),
      billing_address_2: (addr.line2 || '').trim().slice(0, 190),
      billing_city: addr.city.trim().slice(0, 60),
      billing_pincode: addr.postalCode.trim().replace(/\s+/g, '').slice(0, 12),
      billing_state: addr.state.trim().slice(0, 60),
      billing_country: 'India',
      billing_email: (body.customerEmail || 'care@stylesindia.in').trim().slice(0, 120),
      billing_phone: phoneDigits,
      shipping_is_billing: true,
      order_items: body.items.slice(0, 30).map((item, idx) => ({
        name: (item.title || `Item ${idx + 1}`).trim().slice(0, 120),
        sku: (item.sku || `SI-${idx + 1}`).trim().slice(0, 50),
        units: Math.max(1, Math.round(Number(item.quantity) || 1)),
        selling_price: Math.max(1, Number(item.unitPrice) || 1),
        discount: 0,
        tax: 0,
      })),
      payment_method: body.paymentMethod === 'COD' ? 'COD' : 'Prepaid',
      sub_total: Math.max(1, Number(body.totalAmount ?? body.subtotal) || 1),
      length,
      breadth,
      height,
      weight,
    };

    const channelId = process.env.SHIPROCKET_CHANNEL_ID?.trim();
    if (channelId) {
      payload.channel_id = channelId;
    }

    const createResp = await shiprocketFetch('/orders/create/adhoc', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    const createData = (await createResp.json().catch(() => ({}))) as {
      order_id?: number | string;
      shipment_id?: number | string;
      status?: string;
      awb_code?: string;
      courier_name?: string;
      message?: string;
      errors?: Record<string, string[]>;
    };

    if (!createResp.ok || !createData.order_id) {
      console.error('Shiprocket create order error:', createResp.status, createData);
      const detail =
        createData.message ||
        (createData.errors ? Object.values(createData.errors).flat().join(' ') : '') ||
        'Shiprocket rejected the shipment request.';
      return res.status(502).json({ error: detail });
    }

    const shiprocketOrderId = String(createData.order_id);
    const shipmentId = createData.shipment_id ? String(createData.shipment_id) : '';
    let awbCode = createData.awb_code ? String(createData.awb_code) : '';
    let courierName = createData.courier_name ? String(createData.courier_name) : '';

    // Attempt automatic AWB assignment if shipment exists and no AWB was assigned yet
    if (shipmentId && !awbCode) {
      try {
        const awbResp = await shiprocketFetch('/courier/assign/awb', {
          method: 'POST',
          body: JSON.stringify({ shipment_id: Number(shipmentId) || shipmentId }),
        });
        const awbData = (await awbResp.json().catch(() => ({}))) as {
          response?: {
            data?: {
              awb_code?: string;
              courier_name?: string;
            };
          };
        };
        if (awbResp.ok && awbData.response?.data?.awb_code) {
          awbCode = String(awbData.response.data.awb_code);
          courierName = awbData.response.data.courier_name
            ? String(awbData.response.data.courier_name)
            : courierName;
        }
      } catch (awbErr) {
        console.warn('Shiprocket auto AWB assignment skipped:', awbErr);
      }
    }

    const trackingUrl = awbCode ? `https://shiprocket.co/tracking/${encodeURIComponent(awbCode)}` : '';

    return res.status(201).json({
      configured: true,
      deliveryPartner: 'Shiprocket',
      shiprocketOrderId,
      shipmentId,
      awbCode,
      courierName,
      trackingUrl,
      status: createData.status || 'NEW',
    });
  } catch (err) {
    console.error('Shiprocket create-shipment error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to create Shiprocket shipment right now.',
    });
  }
});

app.post('/api/shipping/shiprocket/track', async (req: Request, res: Response) => {
  try {
    const adminUser = await verifyAdminBearerToken(req.headers.authorization);
    if (!adminUser) {
      return res.status(401).json({ error: 'Administrator authentication required.' });
    }
    if (!isShiprocketConfigured()) {
      return res.status(400).json({
        configured: false,
        error: 'Shiprocket API credentials are not configured on the server.',
      });
    }

    const { awbCode } = req.body as { awbCode?: string };
    const cleanAwb = typeof awbCode === 'string' ? awbCode.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
    if (!cleanAwb) {
      return res.status(400).json({ error: 'Please provide a valid AWB tracking number.' });
    }

    const trackResp = await shiprocketFetch(`/courier/track/awb/${encodeURIComponent(cleanAwb)}`);
    const trackJson = (await trackResp.json().catch(() => ({}))) as {
      tracking_data?: {
        track_url?: string;
        etd?: string;
        shipment_track?: { current_status?: string; courier_name?: string; edd?: string }[];
        shipment_track_activities?: { date?: string; activity?: string; location?: string }[];
        error?: string;
      };
    };

    if (!trackResp.ok) {
      return res.status(502).json({ error: 'Unable to fetch live Shiprocket tracking right now.' });
    }

    const td = trackJson.tracking_data;
    const summary = td?.shipment_track?.[0];
    return res.json({
      awbCode: cleanAwb,
      currentStatus: summary?.current_status || td?.error || 'Awaiting courier scan',
      courierName: summary?.courier_name || '',
      etd: summary?.edd || td?.etd || '',
      trackingUrl: td?.track_url || `https://shiprocket.co/tracking/${encodeURIComponent(cleanAwb)}`,
      activities: (td?.shipment_track_activities || []).slice(0, 6).map((act) => ({
        date: String(act.date || '').slice(0, 40),
        activity: String(act.activity || '').slice(0, 200),
        location: String(act.location || '').slice(0, 100),
      })),
    });
  } catch (err) {
    console.error('Shiprocket track error:', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to retrieve Shiprocket tracking.',
    });
  }
});

// Return JSON 404 for unknown API endpoints instead of SPA HTML
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  // Compiled bundle (server.js) always runs in production mode on Hostinger even if NODE_ENV is unset
  const isCompiledBundle = __filename.endsWith('.js');
  const isProduction = process.env.NODE_ENV === 'production' || isCompiledBundle;

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '7d',
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StylesIndia server running on port ${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer();
