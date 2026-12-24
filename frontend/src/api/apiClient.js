import { z } from 'zod';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api').replace(/\/$/, '');

export const captionFormSchema = z.object({
  memeId: z.number().int().positive(),
  text: z
    .string()
    .trim()
    .min(1, 'Caption cannot be empty')
    .max(150, 'Caption cannot be longer than 150 characters'),
});

async function parseResponse(res) {
  if (res.status === 204) return null;
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const message = payload?.error?.message || `Request failed with status ${res.status}`;
    const err = new Error(message);
    err.status = res.status;
    err.code = payload?.error?.code;
    throw err;
  }
  return payload;
}

export async function fetchCurrentMeme() {
  const res = await fetch(`${API_BASE_URL}/memes/current`);
  return parseResponse(res);
}

export async function fetchCaptions() {
  const res = await fetch(`${API_BASE_URL}/captions`);
  return parseResponse(res);
}

export async function fetchLeaderboard() {
  const res = await fetch(`${API_BASE_URL}/leaderboard`);
  const body = await parseResponse(res);
  return {
    data: body?.data || [],
    cacheStatus: res.headers.get('X-Cache') || 'UNKNOWN',
    cacheTtl: res.headers.get('X-Cache-TTL') || '0',
  };
}

export function createAuthenticatedApi(getAccessTokenSilently) {
  async function authedFetch(path, { method = 'GET', body } = {}) {
    const token = await getAccessTokenSilently();
    const headers = {
      Authorization: `Bearer ${token}`,
    };

    if (method !== 'GET' && method !== 'HEAD') {
      headers['X-Requested-With'] = 'XMLHttpRequest';
    }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return parseResponse(res);
  }

  return {
    getMe: () => authedFetch('/me'),
    createCaption: ({ memeId, text }) => authedFetch('/captions', { method: 'POST', body: { memeId, text } }),
    voteCaption: (captionId) => authedFetch(`/captions/${captionId}/vote`, { method: 'POST' }),
    deleteAdminCaption: (captionId) => authedFetch(`/admin/captions/${captionId}`, { method: 'DELETE' }),
  };
}
