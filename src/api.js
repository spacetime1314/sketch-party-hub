const TOKEN_KEY = 'sketch_party_token';

export function getSavedToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request(url, options = {}) {
  const token = getSavedToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

export const api = {
  getMeta: () => request('/api/meta'),
  getNetwork: () => request('/api/network'),
  getMe: () => request('/api/auth/me'),
  register: (body) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  guest: (nickname) =>
    request('/api/auth/guest', { method: 'POST', body: JSON.stringify({ nickname }) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  updateProfile: (body) =>
    request('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(body) }),
  getLeaderboard: () => request('/api/leaderboard'),
};

export function createWsUrl(token) {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token || '')}`;
}
