# Deploying StylesIndia on Hostinger

StylesIndia is a full-stack React + Express + Firebase application. Use **Option A (Hostinger Node.js Web App / Cloud / VPS)** for all features including the **StylesIndia Assistant** AI chatbot and **Razorpay** payment verification.

---

## Step 1: Authorize Your Domain in Firebase (Required for Google Sign-In)
1. Open the [Firebase Console](https://console.firebase.google.com/) and select project `analytical-forge-h4cnq`.
2. Go to **Authentication → Settings → Authorized domains**.
3. Click **Add domain** and add your Hostinger domain (both `yourdomain.com` and `www.yourdomain.com`).

---

## Option A: Hostinger Node.js Web App / Cloud / VPS (Recommended — Full Stack)
1. **Upload or Connect Git**:
   - Upload the project folder (excluding `node_modules` and `dist`) to Hostinger via Git or File Manager, or run `npm install && npm run build` locally and upload along with `package.json`, `server.js`, `dist/`, `firebase-applet-config.json`, and `node_modules` (or install on server).
2. **Environment Variables** (set in Hostinger hPanel **Node.js → Environment Variables** or a `.env` file in the root directory):
   - `NODE_ENV=production`
   - `GEMINI_API_KEY=your_gemini_api_key`
   - `APP_URL=https://yourdomain.com`
   - `RAZORPAY_KEY_ID=rzp_live_...` *(optional; leave empty to use the built-in verified sandbox checkout)*
   - `RAZORPAY_KEY_SECRET=...` *(optional)*
3. **Hostinger Node.js Settings**:
   - **Node.js Version**: `22.x` (22.13+ required by Vite 8 / `@google/genai`; Node 18 will fail during build)
   - **Build Command**: `npm install && npm run build`
     *(This builds the React storefront into `dist/` and compiles `server.ts` into `server.js`.)*
   - **Start Command / Entry File**: `npm start` (or `server.js`)
4. **Verify**:
   - Visit `https://yourdomain.com/api/health` — it should return `{"status":"ok","service":"StylesIndia"}`.

---

## Option B: Hostinger Shared Web Hosting (`public_html` Static Upload)
Hostinger Shared Hosting (`public_html`) serves static files via Apache/LiteSpeed and does **not** run Node.js backend routes (`/api/chat`, `/api/payments/razorpay/*`).
1. If you host the Node.js backend separately (e.g., Hostinger VPS at `https://api.yourdomain.com`):
   - On the backend server, set `ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com`.
   - Before building the frontend, set `VITE_API_BASE_URL=https://api.yourdomain.com` in `.env`.
2. Run `npm install && npm run build`.
3. Upload **the entire contents inside `dist/`** (including the hidden `.htaccess` file and `dist/src/assets/images/`) directly into `public_html/`.
4. Ensure `public_html/.htaccess` is present (it enforces HTTPS and handles SPA routing).
