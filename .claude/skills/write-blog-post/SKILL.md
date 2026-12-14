---
name: write-blog-post
description: Use when the user wants to publish a blog post to Tuan Tran's personal site. Covers inserting a row into the Cloudflare D1 `posts` table via Wrangler, how to host and embed images, and every markdown feature the renderer supports (GFM, LaTeX, syntax-highlighted code, Mermaid diagrams/charts, tables).
---

# Publish a post to Tuan Tran's portfolio

The site is a Cloudflare Worker (`tuan-portfolio`) serving a Vite SPA plus a small JSON API backed by D1.

- **Live:** https://tuan-portfolio.manja-sync.workers.dev (custom domain pending)
- **Source:** this repo. `worker/index.js` = API, `migrations/` = schema, `src/App.jsx` = UI
- Content lives in **D1 `portfolio-db`**, table `posts`. Inserting a row publishes it instantly — no build, no deploy.

## When to use this skill

User says any of:
- "viết bài về X" / "write a post about X"
- "publish bài này" / "đăng cái này lên"
- "ghi blog / nhật ký / coding note"
- Hands you raw notes and asks you to turn them into a post.

Your job: pick category + slug, format the markdown, host any images, insert the row, verify.

---

## 1) Insert a post

Posts are plain SQL. Prefer a file with dollar-free SQL — quote single quotes by doubling them (`'` → `''`).

```bash
cd ~/WorkSpace/porfolio
npx wrangler d1 execute portfolio-db --remote --file /tmp/post.sql -y
```

`/tmp/post.sql`:

```sql
insert into posts (slug, category, title, excerpt, body, pinned, created_at, updated_at)
values (
  'dma-2b-zero-token-android-control',
  'libraries',
  'DMA-2B: one forward pass, zero action tokens',
  'One-line summary used in listings and meta description.',
  'Markdown body here. Newlines are fine inside the quotes.',
  1,
  strftime('%Y-%m-%dT%H:%M:%fZ','now'),
  strftime('%Y-%m-%dT%H:%M:%fZ','now')
);
```

For long bodies, write the SQL with a script instead of hand-escaping — a Python one-liner that doubles `'` is safer than eyeballing backticks and quotes.

### Fields

| Field         | Required | Notes                                                              |
|---------------|----------|--------------------------------------------------------------------|
| `slug`        | yes      | unique, kebab-case ASCII, 3–6 words                                 |
| `category`    | yes      | `coding` \| `libraries` \| `infra` \| `journal`                     |
| `title`       | yes      | plain text                                                          |
| `body`        | yes      | markdown — see §3                                                   |
| `excerpt`     | no       | one line, used in lists + `<meta description>`                      |
| `date_label`  | no       | UI override, e.g. `"Aug 2024"`; else formatted `created_at`          |
| `published`   | no       | default `1`. `0` hides it everywhere                                |
| `pinned`      | no       | default `0`. `1` floats it to the top with a `PINNED` badge         |
| `created_at`  | no       | ISO text. Omit → `now`. Listings sort pinned first, then this desc  |

### Category guide

| category    | Use for                                                           |
|-------------|-------------------------------------------------------------------|
| `coding`    | Technical write-ups: bugs, fixes, language / framework deep-dives |
| `libraries` | Introducing or reviewing a library / model / tool                 |
| `infra`     | Architecture, deployment, CI/CD, devops, observability            |
| `journal`   | Personal experiences, reflections, hackathon recaps               |

### Verify

```bash
curl -s "https://tuan-portfolio.manja-sync.workers.dev/api/posts" | head -c 400
curl -s "https://tuan-portfolio.manja-sync.workers.dev/api/posts/<slug>"
```

Expect the row. 404 → wrong slug or `published = 0`.

Refreshing the live site is enough; the SPA fetches on load.

### Edit / unpublish / pin / delete

```sql
update posts set body = '...', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') where slug = '<slug>';
update posts set published = 0 where slug = '<slug>';   -- hide
update posts set pinned = 1 where slug = '<slug>';      -- pin
update posts set pinned = 0 where slug = '<slug>';      -- unpin
delete from posts where slug = '<slug>';
```

---

## 2) Images and GIFs

The renderer renders any markdown image and adds lazy-loading, rounded corners and a hairline border.

### Preferred: ship it with the site

Put the file in `public/` (e.g. `public/gifs/tars-dance.webp`) and reference the root path:

```
![TARS mini dancing: bob, sway, kicks, scissors, bow](/gifs/tars-dance.webp)
```

That needs a deploy (`npm run deploy`) to go live, but files are versioned with the repo and served from Cloudflare's edge. Keep anything above ~2 MB out of the repo unless it is essential.

### Or: external URL (instant, no deploy)

```
![alt text describing the image](https://huggingface.co/<user>/<repo>/resolve/main/results/dance.gif)
```

### GIFs: convert to animated WebP first

GIFs from simulations are huge (25 fps, 30 MB for 30 s). Convert before shipping:

```bash
ffmpeg -i in.gif -vf "fps=12,scale=720:-1:flags=lanczos" \
  -c:v libwebp_anim -lossless 0 -q:v 85 -loop 0 -preset picture out.webp
```

30 MB → ~3 MB, still crisp. Verify frames with Pillow (`ImageSequence.Iterator`) — `ffprobe` cannot read animated WebP.

### Sizing rules

- Content column is ~700 px; 720–800 px wide is enough.
- Screenshots with text: PNG. Photos: WebP/JPEG.
- Animated WebP is fine in `<img>`; no video tag support in the renderer.

---

## 3) Markdown the renderer supports

- Paragraphs, `**bold**`, `*italic*`, `~~strike~~`, links (external open in new tab), `inline code`
- Headings `##` and `###` only — the page title is rendered separately
- Lists, blockquotes, GFM tables
- Fenced code blocks with a language tag → Prism highlighting (`python`, `js`, `ts`, `rust`, `sql`, `bash`, …)
- LaTeX via KaTeX: `$O(n \log n)$` inline, `$$ … $$` block
- Mermaid via a ```mermaid fence (flowchart, sequence, pie, `xychart-beta`, …)
- **Not supported:** raw HTML (sanitized), `<video>`, footnotes, custom components (no MDX)

`inline code` and code blocks are distinguished by the language class — inline code must not get one.

---

## 4) Stack notes

| Piece | Where |
|-------|-------|
| API | `worker/index.js` — `GET /api/posts`, `GET /api/posts/:slug`, `GET /api/items?category=`, `POST /api/subscribe`, `GET /sitemap.xml` |
| Schema | `migrations/0001_init.sql` (posts, items, subscribers) |
| Config | `wrangler.jsonc` (worker `tuan-portfolio`, D1 binding `DB`, assets `./dist`) |
| Deploy | `npm run deploy` (= `vite build && wrangler deploy`) |
| Local | `npm run dev` + `npm run dev:worker` (vite proxies `/api` to 8787) |
| Domain | Workers → tuan-portfolio → Settings → Domains & Routes. Then update `SITE_URL` in `src/App.jsx`, the URLs in `index.html`, and `public/robots.txt` |

Never commit `.dev.vars` or `.wrangler/`.
