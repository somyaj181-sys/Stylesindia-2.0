export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export function resolveMediaUrl(src: string): string {
  if (!src) return src;
  if (src.startsWith('/uploads/') && API_BASE_URL) {
    return `${API_BASE_URL}${src}`;
  }
  return src;
}
