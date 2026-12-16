import { useAuthStore } from '@/store/auth.store';

export const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
const BASE = apiBase;

function getToken(): string | null {
  return useAuthStore.getState().accessToken ?? null;
}

export function resolveUrl(url: string | null | undefined): string {
  if (!url) return '';
  let fixed = String(url).replace(/\\/g, '/');
  if (fixed.startsWith('uploads/')) {
    fixed = '/' + fixed;
  }
  if (fixed.startsWith('/')) {
    return `${BASE}${fixed}`;
  }
  if (fixed.includes('localhost:3001')) {
    fixed = fixed.replace(/http:\/\/localhost:3001/g, BASE);
  }
  if (fixed.includes('localhost:3000')) {
    fixed = fixed.replace(/http:\/\/localhost:3000/g, BASE);
  }
  if (fixed.includes('192.168.43.224:3001') && BASE !== 'http://192.168.43.224:3001') {
    fixed = fixed.replace(/http:\/\/192.168.43.224:3001/g, BASE);
  }
  return fixed;
}

function fixUrls(obj: any): any {
  if (typeof obj === 'string') {
    return resolveUrl(obj);
  }
  if (Array.isArray(obj)) {
    return obj.map(fixUrls);
  }
  if (obj !== null && typeof obj === 'object') {
    const newObj: any = {};
    for (const key in obj) {
      newObj[key] = fixUrls(obj[key]);
    }
    return newObj;
  }
  return obj;
}

async function parseResponse(res: Response): Promise<any> {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      return await res.json();
    } catch {
      return null;
    }
  }
  try {
    const text = await res.text();
    return { error: { message: text || `Erro ${res.status}` } };
  } catch {
    return null;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken();
  const res = await fetch(`${BASE}/api/v1${path}`, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await parseResponse(res);
  if (!res.ok) throw new Error(data?.error?.message ?? `Erro ${res.status}`);
  return fixUrls(data?.data ?? data);
}

async function requestForm<T>(method: string, path: string, form: FormData): Promise<T> {
  const token = getToken();
  const res = await fetch(`${BASE}/api/v1${path}`, {
    method,
    credentials: 'include',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: form,
  });
  const data = await parseResponse(res);
  if (!res.ok) throw new Error(data?.error?.message ?? `Erro ${res.status}`);
  return fixUrls(data?.data ?? data);
}

export const api = {
  get:       <T = unknown>(path: string)                 => request<T>('GET',    path),
  post:      <T = unknown>(path: string, body?: unknown) => request<T>('POST',   path, body),
  patch:     <T = unknown>(path: string, body?: unknown) => request<T>('PATCH',  path, body),
  put:       <T = unknown>(path: string, body?: unknown) => request<T>('PUT',    path, body),
  delete:    <T = unknown>(path: string)                 => request<T>('DELETE', path),
  postForm:  <T = unknown>(path: string, form: FormData) => requestForm<T>('POST',  path, form),
  patchForm: <T = unknown>(path: string, form: FormData) => requestForm<T>('PATCH', path, form),
};

/**
 * Upload de ficheiro para um servidor de comunidade.
 * Usado nos modais de comunidade (ServerSettingsModal, etc.)
 */
export async function uploadCommunityFile(file: File, serverId: string): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const result = await api.postForm<{ url: string }>(`/community/servers/${serverId}/upload`, form);
  return result.url;
}

/**
 * Upload de avatar ou banner do utilizador.
 *
 * Usa os endpoints dedicados do perfil pessoal:
 *   avatar → POST /users/me/avatar  (devolve o profile actualizado)
 *   banner → POST /users/me/banner  (devolve o profile actualizado)
 *
 * Devolve o URL final do ficheiro guardado.
 */
export async function uploadUserFile(
  file: File,
  type: 'avatar' | 'banner',
): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const profile = await api.postForm<{ avatarUrl?: string; bannerUrl?: string }>(
    `/users/me/${type}`,
    form,
  );
  const url = type === 'avatar' ? profile.avatarUrl : profile.bannerUrl;
  if (!url) throw new Error(`O servidor não devolveu o URL do ${type}.`);
  return url;
}

/**
 * Upload da Persona Transparente (aba "Sobre").
 * Guarda o ficheiro separado do avatar, sem o afectar.
 */
export async function uploadUserPersona(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const result = await api.postForm<{ personaUrl?: string }>(
    '/users/me/persona',
    form,
  );
  if (!result.personaUrl) throw new Error('O servidor não devolveu o URL da persona.');
  return result.personaUrl;
}

/**
 * Lazer Communities
 */
export async function uploadLazerCommunityFile(file: File, communityId: string): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const result = await api.postForm<{ url: string }>(`/lazer/communities/${communityId}/upload`, form);
  return result.url;
}

export const lazerApi = {
  // Posts
  getFeed: (cursor?: string, communityId?: string) => 
    api.get<any[]>(`/lazer/feed?${cursor ? `cursor=${cursor}&` : ''}${communityId ? `communityId=${communityId}` : ''}`),
  createPost: (data: any) => api.post('/lazer/posts', data),
  votePost: (postId: string, voteType: 'upvote' | 'downvote') =>
    api.post<{ liked: boolean; myVote: 'upvote' | 'downvote' | null; upvotes: number; downvotes: number; score: number; reactionCount: number }>('/lazer/posts/reactions', { postId, voteType }),
  getTrendingDiscussions: (trope?: string, limit = 20, scope: 'all' | 'network' | 'communities' = 'all') => {
    const qs = new URLSearchParams();
    if (trope) qs.set('trope', trope);
    qs.set('limit', String(limit));
    qs.set('scope', scope);
    return api.get<any[]>(`/lazer/discussions/trending?${qs.toString()}`);
  },
  
  // Communities
  getMyCommunities: () => api.get<any[]>('/lazer/communities/my'),
  exploreCommunities: () => api.get<any[]>('/lazer/communities/explore'),
  getCommunity: (id: string) => api.get<any>(`/lazer/communities/${id}`),
  createCommunity: (data: any) => api.post('/lazer/communities', data),
  updateCommunity: (id: string, data: any) => api.patch(`/lazer/communities/${id}`, data),
  joinCommunity: (inviteCode: string) => api.post('/lazer/communities/join', { inviteCode }),
  leaveCommunity: (id: string) => api.delete(`/lazer/communities/${id}/leave`),
  
  // Rules
  addRule: (communityId: string, text: string) => api.post(`/lazer/communities/${communityId}/rules`, { text }),
  deleteRule: (ruleId: string) => api.delete(`/lazer/communities/rules/${ruleId}`),
  
  // Tropes
  getAllTropes: () => api.get<any[]>('/lazer/tropes'),
  createTrope: (data: { name: string; description: string; category: string; iconEmoji: string }) => api.post('/lazer/tropes', data),
};