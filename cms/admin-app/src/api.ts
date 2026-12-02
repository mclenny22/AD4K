import type { AdminData } from './types';

/** Calls a CMS endpoint. Errors carry the server's German message. */
export async function api<T = Record<string, unknown>>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((payload as { error?: string }).error || 'Ein Fehler ist aufgetreten');
  return payload as T;
}

export function json(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

export function mediaUploadForm(file: File, fields: Record<string, unknown>): FormData {
  const form = new FormData();
  form.append('image', file);
  Object.entries(fields).forEach(([key, value]) => form.append(key, Array.isArray(value) ? JSON.stringify(value) : String(value)));
  return form;
}

export const endpoints = {
  session: () => api<{ authenticated: boolean }>('/api/session'),
  login: (password: string) => api('/api/login', json('POST', { password })),
  logout: () => api('/api/logout', { method: 'POST' }),
  bootstrap: () => api<AdminData>('/api/admin/bootstrap'),
};
