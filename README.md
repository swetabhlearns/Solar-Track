# SuryaGrid

Offline-first PWA for managing village families, solar sessions, usage, payments, reports, and bilingual operator workflows.

The app stores data locally in IndexedDB, queues unsynced mutations, and syncs through a Cloudflare Worker backend built with Hono and connected directly to MongoDB Atlas.

## Frontend local run

Use a server with SPA fallback support, then open it in a browser.

Examples:

```bash
npm run dev
```

For production-style local testing:

```bash
npm run build
npm run preview
```

The app uses route-based URLs like `/families` and `/usage/history`, so a plain static file server without SPA fallback will not handle direct route loads correctly.

For Cloudflare Pages, the SPA fallback is provided by [`public/_redirects`](./public/_redirects).

Create a local env file from the example before connecting to the worker:

```bash
cp .env.example .env
```

Frontend env variables:

- `VITE_SYNC_API_BASE`
- `VITE_SYNC_TOKEN`
- `VITE_VILLAGE_ID`

## Notes

- The app now uses IndexedDB for local persistence, with `localStorage` as a fallback.
- It is installable as a PWA in Chromium-based browsers.
- English and Hindi are both supported.
- The Cloudflare Worker backend lives in [`cloudflare-worker/`](./cloudflare-worker) and uses Hono plus the MongoDB Node driver.

## Backend wiring

### Worker local development

Create worker secrets for local development:

```bash
cp cloudflare-worker/.dev.vars.example cloudflare-worker/.dev.vars
```

Worker configuration lives in [`cloudflare-worker/wrangler.toml`](./cloudflare-worker/wrangler.toml).

Required worker variables:

- `MONGODB_URI`
- `MONGODB_DATABASE`
- `SYNC_TOKEN`

Start the worker:

```bash
cd cloudflare-worker
npm install
wrangler dev
```

### Deploy the worker

From the worker directory:

```bash
cd cloudflare-worker
wrangler secret put MONGODB_URI
wrangler secret put MONGODB_DATABASE
wrangler secret put SYNC_TOKEN
wrangler deploy
```

Then point the frontend at the deployed worker URL:

```bash
VITE_SYNC_API_BASE=https://your-worker.your-subdomain.workers.dev
VITE_SYNC_TOKEN=your-shared-sync-token
VITE_VILLAGE_ID=default-village
```

### Implemented backend endpoints

- `GET /health`
- `POST /auth/login`
- `GET/POST /families`
- `PATCH/DELETE /families/:id`
- `POST /solar/start`
- `POST /solar/stop`
- `GET /solar/sessions`
- `GET/POST /usage`
- `GET/POST /payments`
- `GET /reports/daily`
- `GET /reports/monthly`
- `GET /reports/outstanding`
- `POST /sync/push`
- `GET /sync/pull`

## Recommended production shape

- Frontend PWA on static hosting
- Cloudflare Worker backend with Hono
- MongoDB Atlas as the primary database

## Frontend deploy on Cloudflare Pages

Build settings:

- Framework preset: `Vite`
- Build command: `npm run build`
- Build output directory: `dist`

Production frontend environment variables:

- `VITE_SYNC_API_BASE=https://suryagrid-api.nick900684.workers.dev`
- `VITE_SYNC_TOKEN=solar-sync-2026-secure-key`
- `VITE_VILLAGE_ID=default-village`
