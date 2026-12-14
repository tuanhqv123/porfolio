// Portfolio API + static assets.
// Routes: /api/posts, /api/posts/:slug, /api/items, /api/subscribe
// Everything else falls through to the Vite build in ./dist.

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'public, max-age=30',
};

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  });

const fail = (message, status = 400) => json({ error: message }, status);

const isEmail = (value) =>
  typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);

async function listPosts(env, url) {
  const category = url.searchParams.get('category');
  const base = `select slug, title, excerpt, date_label, category, created_at, pinned
                from posts
                where published = 1`;
  const stmt = category
    ? env.DB.prepare(`${base} and category = ?1 order by pinned desc, created_at desc`).bind(category)
    : env.DB.prepare(`${base} order by pinned desc, created_at desc`);
  const { results } = await stmt.all();
  return json(results || []);
}

async function getPost(env, slug) {
  const row = await env.DB.prepare(
    'select * from posts where slug = ?1 and published = 1'
  )
    .bind(slug)
    .first();
  if (!row) return fail('Not found', 404);
  return json(row);
}

async function listItems(env, url) {
  const category = url.searchParams.get('category');
  if (!category) return fail('category is required');
  const { results } = await env.DB.prepare(
    `select id, title, description, meta, date_label, sort_order
       from items
      where category = ?1
      order by sort_order asc, coalesce(date_label, '') desc`
  )
    .bind(category)
    .all();
  return json(
    (results || []).map((row) => {
      let meta = null;
      if (row.meta) {
        try {
          meta = JSON.parse(row.meta);
        } catch {
          meta = null;
        }
      }
      return { ...row, meta };
    })
  );
}

async function subscribe(env, request) {
  let email;
  try {
    ({ email } = await request.json());
  } catch {
    return fail('Invalid body');
  }
  email = String(email || '').trim().toLowerCase();
  if (!isEmail(email)) return fail('Invalid email');
  await env.DB.prepare('insert into subscribers (email) values (?1) on conflict (email) do nothing')
    .bind(email)
    .run();
  return json({ ok: true });
}

async function sitemap(env, origin) {
  const { results } = await env.DB.prepare(
    'select slug, category, updated_at from posts where published = 1 order by created_at desc'
  ).all();
  const entries = (results || [])
    .map(
      (p) =>
        `<url><loc>${origin}/blog/${p.category}/${p.slug}</loc>` +
        `<lastmod>${String(p.updated_at || '').slice(0, 10)}</lastmod></url>`
    )
    .join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
      `<url><loc>${origin}/</loc></url>` +
      `<url><loc>${origin}/blog</loc></url>` +
      entries +
      `</urlset>`,
    {
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      },
    }
  );
}

async function handleApi(env, request, url) {
  if (url.pathname === '/api/health') return json({ ok: true });

  if (url.pathname === '/api/posts') {
    if (request.method === 'GET') return listPosts(env, url);
    return fail('Method not allowed', 405);
  }

  const postMatch = url.pathname.match(/^\/api\/posts\/(.+)$/);
  if (postMatch) {
    if (request.method !== 'GET') return fail('Method not allowed', 405);
    return getPost(env, decodeURIComponent(postMatch[1]));
  }

  if (url.pathname === '/api/items') {
    if (request.method !== 'GET') return fail('Method not allowed', 405);
    return listItems(env, url);
  }

  if (url.pathname === '/api/subscribe') {
    if (request.method !== 'POST') return fail('Method not allowed', 405);
    return subscribe(env, request);
  }

  return fail('Not found', 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/sitemap.xml') {
      try {
        return await sitemap(env, url.origin);
      } catch (error) {
        console.error('sitemap error', error);
        return fail('Server error', 500);
      }
    }
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(env, request, url);
      } catch (error) {
        console.error('api error', error);
        return fail('Server error', 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
