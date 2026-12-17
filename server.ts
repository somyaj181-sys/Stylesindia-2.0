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
app.use(express.json({ limit: '1mb' }));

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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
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
  res.json({ status: 'ok', service: 'StylesIndia' });
});

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      messages?: IncomingChatMessage[];
      catalogSummary?: string;
      styleProfileSummary?: string;
      orderSummary?: string;
      chatbotTone?: string;
    };

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return res.status(400).json({ error: 'Please provide a message to StylesIndia Assistant.' });
    }

    const sanitizedMessages = body.messages
      .slice(-12)
      .filter(
        (m): m is IncomingChatMessage =>
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content.trim().slice(0, 1200) }],
      }));

    if (sanitizedMessages.length === 0) {
      return res.status(400).json({ error: 'Message content cannot be empty.' });
    }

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

    const systemInstruction = `You are StylesIndia Assistant, the official shopping concierge and customer care advisor for StylesIndia ("Discover Your Style. Wear Your Elegance.").

Tone: ${toneNote}
Be concise, warm, helpful, and accurate (typically 2-5 short sentences or clean bullet points). Use Indian Rupees (₹) for pricing. Never invent products, SKUs, or order statuses that are not in the provided live context.

Store Policies:
- Categories: Ladies' Unstitched Embroidered Suits (3-piece unstitched fabric sets: kurta, bottom, dupatta) and Kids' Jodhpuri Suits (tailored royal bandhgala jacket + trousers/churidar).
- Shipping: Complimentary insured shipping across India on orders above ₹4,999; flat ₹199 delivery below ₹4,999. Standard dispatch in 24-48 hours; delivery in 4-7 business days.
- Returns & Refunds: Easy 7-day return/exchange for unused, unstitched items with original tags intact. Refunds processed to original payment method within 5-7 business days.
- Payment Methods: Cash on Delivery (COD) and secure online payments via Razorpay (UPI, Credit/Debit Cards, NetBanking).
- Escalation: If the customer asks for a human agent, reports a damaged order, requests custom bulk wedding orders, or wants a refund investigation, clearly offer to open a Customer Support Ticket with our care desk (care@stylesindia.in).

LIVE PRODUCT CATALOG:
${catalogContext || 'Catalog data currently loading.'}

CUSTOMER STYLE PROFILE:
${profileContext || 'Guest visitor (no saved style profile yet). Invite them to try our Style Quiz for personalized curation.'}

CUSTOMER ORDERS (if signed in):
${orderContext || 'No active orders shared in this session.'}`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: sanitizedMessages,
      config: {
        systemInstruction,
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'StylesIndia Assistant returned an empty response. Please try again.' });
    }

    const lastUserText = sanitizedMessages[sanitizedMessages.length - 1]?.parts[0]?.text.toLowerCase() || '';
    const suggestEscalation =
      /human|agent|representative|complaint|damage|refund|escalat|ticket|call me|wrong item/.test(lastUserText);

    return res.json({ reply, suggestEscalation });
  } catch (err: unknown) {
    console.error('StylesIndia Assistant error:', err);
    const message =
      err instanceof Error ? err.message : 'Unable to reach StylesIndia Assistant right now.';
    const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
    return res.status(status).json({
      error:
        status === 429
          ? 'Our assistant is experiencing high demand. Please try again in a moment or raise a support ticket.'
          : 'Unable to reach StylesIndia Assistant right now. Please try again or contact our support desk.',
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
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StylesIndia server running on port ${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer();
