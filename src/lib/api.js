// Same-origin API client for the Worker (D1-backed).
const BASE = import.meta.env.VITE_API_BASE || '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { accept: 'application/json', ...(options.headers || {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || `Request failed (${res.status})`);
  return body;
}

export const api = {
  posts: (category) =>
    request(
      category && category !== 'blog'
        ? `/posts?category=${encodeURIComponent(category)}`
        : '/posts'
    ),
  post: (slug) => request(`/posts/${encodeURIComponent(slug)}`),
  items: (category) => request(`/items?category=${encodeURIComponent(category)}`),
  subscribe: (email) =>
    request('/subscribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email }),
    }),
};
