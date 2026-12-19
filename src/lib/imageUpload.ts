import { auth } from './firebase';
import { apiUrl } from './api';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_DIMENSION = 1600;
const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The selected file is not a valid image.'));
    img.src = dataUrl;
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.floor((base64.length * 3) / 4);
}

async function optimizeImageForUpload(file: File): Promise<string> {
  const originalDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(originalDataUrl);

  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  const scale = longest > MAX_DIMENSION ? MAX_DIMENSION / longest : 1;
  const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

  // If already compact and within max dimensions, send original bytes directly
  if (scale === 1 && file.size <= 1.2 * 1024 * 1024 && ALLOWED_MIME_TYPES.has(file.type)) {
    return originalDataUrl;
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return originalDataUrl;
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Prefer WebP when supported for crisp quality at small file size; fall back to JPEG for PNGs only if opaque
  const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  let optimized = outputMime === 'image/png'
    ? canvas.toDataURL('image/png')
    : canvas.toDataURL('image/jpeg', 0.86);

  if (estimateDataUrlBytes(optimized) > MAX_UPLOAD_BYTES) {
    optimized = canvas.toDataURL('image/jpeg', 0.8);
  }
  return optimized;
}

export async function uploadProductImageFile(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Please upload a JPG, PNG, or WebP image.');
  }
  if (file.size === 0 || file.size > MAX_SOURCE_BYTES) {
    throw new Error('Source image must be under 15 MB.');
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in as an administrator before uploading images.');
  }

  const dataUrl = await optimizeImageForUpload(file);
  if (estimateDataUrlBytes(dataUrl) > MAX_UPLOAD_BYTES) {
    throw new Error('Image is still larger than 5 MB after optimization. Please choose a smaller photo.');
  }

  const idToken = await currentUser.getIdToken();
  const resp = await fetch(apiUrl('/api/uploads/product-image'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      dataUrl,
      filename: file.name,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!resp.ok || !data.url) {
    throw new Error(data.error || 'Image upload failed. Please try again.');
  }

  return data.url;
}
