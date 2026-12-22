const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

// Avoid double "/api/api/..." if VITE_API_BASE_URL is configured as "https://domain.com/api" or "/api"
export const API_BASE_URL = RAW_API_BASE_URL.replace(/\/api$/i, '');

export function apiUrl(path: string): string {
  const normalized = (path.startsWith('/') ? path : `/${path}`).replace(/^\/api\/api(\/|$)/i, '/api$1');
  return `${API_BASE_URL}${normalized}`;
}

export function resolveMediaUrl(src: string): string {
  if (!src) return src;
  if (src.startsWith('/uploads/') && API_BASE_URL) {
    return `${API_BASE_URL}${src}`;
  }
  return src;
}
