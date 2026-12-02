import type { AdminData, Asset } from '../types';

export function asset(id: string, overrides: Partial<Asset> = {}): Asset {
  return {
    id, url: `/uploads/${id}.jpg`, original_name: `${id}.jpg`, alt_text: '', mime_type: 'image/jpeg', aspect_ratio: 1.25,
    tag_ids: [], project_ids: ['p1'], created_at: '2026-11-01 10:00:00', published: 1, archived: 0, ...overrides,
  };
}

export function fixture(overrides: Partial<AdminData> = {}): AdminData {
  return {
    projects: [
      { id: 'p1', slug: 'one', title: 'Project One', client: 'Client', description: 'First', sort_order: 0, published: 1, thumbnail_id: '' },
      { id: 'p2', slug: 'two', title: 'Project Two', client: '', description: '', sort_order: 10, published: 0, thumbnail_id: '' },
    ],
    images: [
      asset('a', { tag_ids: ['t1'] }),
      asset('b', { tag_ids: ['t2'] }),
      asset('c', { tag_ids: ['t1', 't2'] }),
      asset('d', { project_ids: ['p1', 'p2'] }),
      asset('v', { mime_type: 'video/mp4', url: '/uploads/v.mp4', original_name: 'v.mp4' }),
      asset('hidden', { published: 0 }),
    ],
    tags: [{ id: 't1', name: 'Branding' }, { id: 't2', name: 'Web' }],
    settings: { eyebrow: 'Studio', about: 'About', clients: 'A\nB' },
    ...overrides,
  };
}

/** A fetch mock that records calls and answers each path with the given handler. */
export function mockFetch(handler: (url: string, init: RequestInit | undefined) => unknown | Promise<unknown>) {
  const calls: { url: string; init?: RequestInit; body?: unknown }[] = [];
  const fetchMock = async (url: string, init?: RequestInit) => {
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body;
    calls.push({ url, init, body });
    try {
      const payload = await handler(url, init);
      return { ok: true, json: async () => payload ?? {} } as Response;
    } catch (error) {
      return { ok: false, json: async () => ({ error: (error as Error).message }) } as Response;
    }
  };
  globalThis.fetch = fetchMock as typeof fetch;
  return calls;
}
