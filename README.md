# clubpub-web

Reference web UI for [ClubPub](https://github.com/viberfasend/clubpub), the
headless ActivityPub backend for clubs. Astro with server-side rendering
(ADR 0001): every page works without JavaScript except the map.

- Spec: [`docs/spec.md`](docs/spec.md) · Tasks: [`docs/tasks.md`](docs/tasks.md)
  · ADRs: [`docs/adr/`](docs/adr/) · Working rules: [`CLAUDE.md`](CLAUDE.md)
- Licence: AGPL-3.0-only

## Commands

| Command | Action |
|---|---|
| `npm ci` | install |
| `astro dev --background` | dev server on `localhost:4321` (`astro dev stop/status/logs`) |
| `npm run check` | type check (`astro check`) |
| `npm run build` / `npm start` | production build / run it (validates the environment first) |
| `npm test` | unit tests (Vitest) |
| `npm run test:e2e` | Playwright tests; needs the seeded backend on `:8088` (once: `npx playwright install chromium`) |
| `npm run gen:api` | fetch `openapi.json` from `BACKEND_URL` and regenerate types |
| `npm run gen:api:types` | regenerate `src/lib/api/schema.d.ts` from the committed `openapi.json` |

CI (`.github/workflows/ci.yml`) runs on every pull request. `CI passed` is the
one check to require in the branch rules; add each new CI job to its `needs`.

Configuration: environment variables (spec §3), see `.env.example`.

## Local backend

The backend's `[web] base_url` must be `http://localhost` (no port), so the
browser uses Astro on `:4321` while the backend thinks it runs on
`http://localhost`. The Vite dev proxy forwards the backend paths to
`127.0.0.1:8088`.

1. Export the backend without touching its working tree:
   `git -C ../clubpub archive origin/main | tar -x -C <dir>`; build with your
   own `CARGO_TARGET_DIR`.
2. Config from `config.example.toml`: `domain = "localhost"`, `debug = true`,
   `listen = "127.0.0.1:8088"`, a scratch `data_dir`, `[web] base_url =
   "http://localhost"`, the German `[web]` paths of spec §4, the Saarland
   `[instance]` values. Copy `docs/terms.example.md` to `<data_dir>/terms.md`.
3. Seed: `cargo run --example demo_seed -- <config>` (example from backend
   PR #54 until it is merged).
   For the feed import (spec §5.16, `e2e/feeds.spec.ts`): `[feeds] enabled =
   true` and a club account from `clubpub club create feedclub …`
   (`E2E_FEED_EMAIL`, `E2E_FEED_PASSWORD`). `npm run gen:api` needs the feed
   import enabled too, otherwise the document leaves its routes out.
4. `cp .env.example .env`, then `astro dev --background`.

Deployment (container image, nginx, rollback): [`docs/deploy.md`](docs/deploy.md).

Production: `[limits] trusted_proxies` of the backend must list Caddy and the
UI server (spec §2.1).
