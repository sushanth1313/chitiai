const PRODUCTION_API_URL = 'https://chitiai.onrender.com/api';
const API_BASE = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? PRODUCTION_API_URL : '/api')
).replace(/\/$/, '');

export function getToken() {
  return localStorage.getItem('chitti_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('chitti_token', token);
  } else {
    localStorage.removeItem('chitti_token');
  }
}

async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const authAPI = {
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),
};

export const chatAPI = {
  list: (search = '') =>
    request(`/chats${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  create: (payload = {}) =>
    request('/chats', { method: 'POST', body: JSON.stringify(payload) }),
  get: (id) => request(`/chats/${id}`),
  update: (id, payload) =>
    request(`/chats/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  delete: (id) => request(`/chats/${id}`, { method: 'DELETE' }),
};

/**
 * Streams AI response via SSE over fetch (supports POST + Authorization header + AbortController).
 */
export async function streamAIResponse({
  conversationId,
  message,
  model,
  regenerate = false,
  signal,
  onMeta,
  onChunk,
  onDone,
  onError,
}) {
  const token = getToken();
  const res = await fetch(`${API_BASE}/ai/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ conversationId, message, model, regenerate }),
    signal,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Streaming request failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';

    for (const part of parts) {
      const lines = part.split('\n');
      let eventType = 'message';
      let dataStr = '';

      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataStr += line.slice(5).trim();
        }
      }

      if (!dataStr) continue;
      let parsed;
      try {
        parsed = JSON.parse(dataStr);
      } catch {
        continue;
      }

      if (eventType === 'meta') onMeta?.(parsed);
      else if (eventType === 'chunk') onChunk?.(parsed);
      else if (eventType === 'done') onDone?.(parsed);
      else if (eventType === 'error') onError?.(parsed);
    }
  }
}
