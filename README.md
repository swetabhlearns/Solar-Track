# Village Solar PWA

Offline-first PWA for managing families, solar ON/OFF logs, usage, and manual payments.

The app now stores data locally in IndexedDB, queues unsynced mutations, and can push/pull shared data through a Cloudflare Worker backed by MongoDB.

## Run locally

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

The app now uses route-based URLs like `/families` and `/usage`, so a plain static file server without SPA fallback will not handle direct route loads correctly.

## Notes

- The app now uses IndexedDB for local persistence, with `localStorage` as a fallback.
- It is installable as a PWA in Chromium-based browsers.
- English and Hindi are both supported.
- The Cloudflare Worker scaffold lives in [`cloudflare-worker/`](./cloudflare-worker) and expects MongoDB Data API credentials.

## Sync backend

Set these environment variables in the worker before deploying:

- `MONGODB_DATA_API_URL`
- `MONGODB_DATA_API_KEY`
- `MONGODB_DATA_SOURCE`
- `MONGODB_DATABASE`
- `SYNC_TOKEN` if you want a shared secret on sync requests
