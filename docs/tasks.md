# Tasks

Every task refers to its section in `docs/spec.md`. Order per task: check or
extend the spec → test (enable the `UI-ACxx` test or write a unit test) →
code. Status: `[ ]` open, `[~]` in progress or partial, `[x]` done.

## Slices

| Slice | Content | Spec | Acceptance |
|---|---|---|---|
| S0 | Repository setup, docs, Node adapter, config, API client, error map, CI | §2, §3, §7.4 | UI-AC01–UI-AC03 |
| S1 | Layout, design tokens, fonts, public read pages, legal pages, error pages, CSP, e2e harness | §4, §5.1–§5.6, §5.12, §5.14, §6, §7 | UI-AC04–UI-AC13, UI-AC24 (anon), UI-AC25 |
| S2 | Map island: MapLibre, `/map.geojson`, clusters, popups, map picker (PMTiles basemap deferred to S7) | §5.15 | UI-AC10 (map), UI-AC14 |
| S3 | Fediverse panel, remote follow, subscribe buttons | §5.4–§5.7, §6.4 | UI-AC15–UI-AC17 |
| S4 | Login, logout, club area (profile, events, announcements, password) — built | §5.8, §5.9 (pilot), §5.11 | UI-AC18–UI-AC23, UI-AC24 |
| S5 | Registration, verification (built, backend PR #64), password reset | §5.9, §5.10 | UI-AC26, UI-AC41 |
| S6 | Admin pages: approval queue, club list with status filters, club detail with approve/reject | §5.13 | UI-AC27 |
| S7 | Deployment: Dockerfile, compose (backend, UI, Caddy), nightly demo reset | §3, UQ-01 | – |
| S8 | Feed import: sources, preview, activation, review queue | §5.16 | UI-AC32–UI-AC37 |

## S0 Repository setup

- [x] git, AGPL-3.0-only `LICENSE`, `CLAUDE.md`, `README.md` – §1
- [x] ADR 0001 Astro SSR – §2
- [x] Spec skeleton, tasks – all
- [x] Node adapter (standalone), `output: "server"`, dev proxy to the backend – §2, §3
- [x] Config from environment, validated on first use (UQ-08) – §3
- [x] `openapi.json` pinned (backend 0.1.0), `gen:api`, `gen:api:types` – §2.4
- [x] Hand-typed endpoints missing from the OpenAPI document – §2.4, UQ-04
- [x] API client wrapper (Origin, Content-Type, Cookie, Set-Cookie, XFF, errors) – §2.1 (UI-AC01, UI-AC02)
- [x] German error map – §7.4 (UI-AC03)
- [x] GitHub Actions CI file (check, build, unit tests, generated types up to date) – §2.4, §9
- [x] Startup validation of the configuration (UQ-08) – §3 (UI-AC31)
- [x] ADR 0001 accepted (stack decided by the owner)

## S1 Public pages

- [x] Fonts (UQ-03), design tokens, light/dark with toggle – §7.6
- [x] Layout, header, footer with legal and source links – §5.14, §6
- [x] Start page, event list, club list with filters and paging – §5.1–§5.3
- [x] Club, event, announcement pages – §5.4–§5.6
- [~] Impressum, Datenschutz, Nutzungsregeln – §5.14 (privacy text is a draft: legal review)
- [~] Error pages – §5.12 (410 and 403 built, untested: need fixtures, UI-AC08)
- [x] Date formatting – §7.5
- [x] CSP and security headers – §7.3
- [~] Playwright harness: `js` and `nojs` projects, axe, request recorder – §9
      (uses a running seeded backend; not in CI yet; UI-AC13 covers only the skip link)

## Visual identity

- [x] „Vereinsheim“ identity: tokens, tickets, town signs, pennants, pictograms – §7.9
- [x] Regional theme module, Saarland outline from Natural Earth, dialect copy – §7.8 (UI-AC28)
- [x] Contrast check of all token pairs in both themes (`npm run test:contrast`, in CI) – §7.2
- [ ] Regeneration script for the outline lives outside the repo (one-off); add it when a second region is needed – §7.8

## Demo mode

- [x] `DEMO_MODE`: banner, title prefix, noindex, note on /impressum – §7.10 (UI-AC29)
- [ ] S7: demo seed data says „fiktiv“, or the demo instance stays off the relay – §7.10

## S3 Fediverse showcase

- [x] Fediverse panel – §6.4 (UI-AC15)
- [x] Remote follow – §5.7 (UI-AC16)
- [x] Subscribe buttons – §6 (UI-AC17)

## S4 Login and club area

- [x] `src/lib/auth.ts`: `resolveSession` (cookie check + `GET /auth/me`), `loginRedirect` (open-redirect-safe `next` handling) – §5.8
- [x] `/anmelden` GET+POST: login form, backend call, cookie relay, 303 – §5.8
- [x] `POST /abmelden`: logout, cookie relay, 303 – §5.8
- [x] `Base.astro` header: login state (Anmelden link / club name + Abmelden button) – §5.8
- [x] `/verwaltung` overview: auth guard, club status, quick links, next events, export – §5.11
- [x] `/verwaltung/profil` GET+POST: edit all ClubPatch fields – §5.11
- [x] `/verwaltung/termine` GET: list with when filter – §5.11
- [x] `/verwaltung/termine/neu` GET+POST: create event – §5.11
- [x] `/verwaltung/termine/{uuid}` GET+POST: edit, cancel (confirm step), delete (confirm step) – §5.11
- [x] `/verwaltung/mitteilungen` GET: list with delete – §5.11
- [x] `/verwaltung/mitteilungen/neu` GET+POST: create announcement – §5.11
- [x] `/verwaltung/mitteilungen/{uuid}/loeschen` POST: delete announcement – §5.11
- [x] `/verwaltung/mitteilungen/{uuid}` GET+POST: edit announcement (`PATCH /api/v1/me/notes/{uuid}`, backend §5.10.3) – §5.11 (UI-AC44)
- [x] `/verwaltung/postfach` inbox: list with unread filter, mark read/unread, delete – §5.11 (built 2026-12-22, spec added 2026-12-27)
- [x] `/verwaltung/postfach/{id}/antworten` GET+POST: reply to a public inbox item (`POST /api/v1/me/inbox/{id}/reply`, backend §5.5.2, AC-40; private items refused with `409 reply_not_allowed`) – §5.11 (UI-AC43)
- [x] `/verwaltung/loeschen` GET+POST: delete the own club with no-JS confirm steps (`DELETE /api/v1/me/club` `{slug, password}`, backend §5.11.5) – §5.11 (UI-AC45)
- [x] `/verwaltung/passwort` GET+POST: change password – §5.11
- [x] UI-AC18–UI-AC23 e2e tests (no-JS): login, club area flows – §8 (`e2e/club-area.spec.ts`)

## S5 Registration and verification

- [x] API types for `auth/register` and `auth/verify-email` in `extra.ts` – §2.4
- [x] `RegisterForm` component: all fields, honeypot, declaration/terms – §5.10
- [x] `/registrieren` GET+POST: form, backend call, error re-render, 303 – §5.10
- [x] `/registrieren/danke` success page – §5.10
- [x] `/registrieren/bestaetigen` GET+POST: email verification – §5.10
- [x] Security: declaration/terms rendered through markdown-it `html: false` (was raw `set:html`) – §5.10, §5.14
- [x] `REGISTRATION_ENABLED` env var: UI-level kill switch, 404 for all `/registrieren` routes in middleware – §3, §5.10
- [x] UI-AC26 e2e test (no-JS): registration and verification flow – §8 (`e2e/registration.spec.ts`)
- [x] Password forgotten / reset: `/passwort-vergessen`, `/passwort-zuruecksetzen`, e2e test (no-JS) – §5.9 (UI-AC41, `e2e/password-reset.spec.ts`)

## S6 Admin

- [x] `/admin` overview: pending registrations list – §5.13
- [x] `/admin/vereine` club list: status filter tabs (Alle, In Prüfung, Aktiv, Gesperrt, Abgelehnt, Gelöscht), paged – §5.13
- [x] `/admin/vereine/{id}` club detail: full data, flags, approve/reject with no-JS confirm steps – §5.13
- [x] UI-AC27 e2e tests (no-JS): admin auth guard, approve, reject – §8 (`e2e/admin.spec.ts`)
- [x] Admin sessions: landing on `/admin`, header link and logout, no club pages – §5.8, §5.11 (UI-AC38)
- [x] `/admin/vereine/{id}`: suspend (with reason), unsuspend, delete with no-JS confirm steps – §5.13
- [ ] `/admin/meldungen` report management: needs backend API (backend §5.10.3, viberfasend/clubpub#29)
- [x] Domain blocks `/admin/sperren`, host health `/admin/server`, audit log `/admin/protokoll`, counts on `/admin` – §5.13 (UI-AC39)

## S2 Map island

- [x] `MapIsland` component: container, no-JS fallback note, data attributes – §5.15
- [x] `src/lib/map/maplibre.ts`: MapLibre init, self-hosted PMTiles basemap style (no external requests – UI-AC10), GeoJSON fetch from `/map.geojson`, clusters, popups linking to UI pages, keyboard enabled – §5.15
- [x] Map on start page `/` above the event list – §5.1, §5.15
- [x] Map on event list `/termine`, respects the active filter query – §5.2, §5.15
- [x] `MapPicker` component + `initMapPicker`: click/drag marker sets `location.lat`/`location.lon` inputs, two-way sync – §5.15 (UI-AC22)
- [x] Map picker on `/verwaltung/profil` inside the coordinates `<details>` – §5.11, §5.15
- [x] Map design tokens `--map-*` in `global.css` – §7.9
- [x] UI-AC14 e2e tests (JS + no-JS): `e2e/map.spec.ts` – §8
- [x] Self-hosted PMTiles basemap (UQ-02 closed, ADR 0002): Saarland extract (Geofabrik → `scripts/osm2geojson.py` → tippecanoe → PMTiles, `scripts/build-basemap.sh`), `public/map/saarland.pmtiles` (~16 MB, zoom 0–14), Noto Sans glyph PBFs (OFL), light/dark `--map-*` tokens, OSM attribution, style in `src/lib/map/style.ts` with unit tests – §5.15, S7
- [ ] Image size: maplibre-gl + pmtiles are client-only; trim from the runtime image – §10

## S8 Feed import

- [x] OpenAPI regenerated with `[feeds] enabled = true`; request bodies typed in `extra.ts` – §2.4
- [x] Flash message cookie – §2.2
- [x] Field codes of backend §5.15.6 – §7.4 (UI-AC03)
- [x] Mapping presets, draft building (`src/lib/feeds.ts`) – §5.16 (UI-AC33, UI-AC35)
- [x] `/verwaltung/feeds` list, create, detail, edit – §5.16 (UI-AC32–UI-AC34, UI-AC36)
- [x] `/verwaltung/feeds/eintraege` queue and review page – §5.16 (UI-AC35)
- [x] "Fetch now" on an active source – §5.16 (UI-AC37)
- [x] Pause button on an active source – §5.16 (UI-AC42)
- [ ] AI assistance opt-in: only after the backend's Q-12 review (backend §5.15.8)

## Email change

- [x] `/verwaltung/email` and overview link – §5.11 (UI-AC40)
- [x] `verify_email` page: wording for both uses, reachable with `REGISTRATION_ENABLED=false` – §5.10 (UI-AC40)

## Later slices

Detailed when the slice starts (S7).

- [x] Origin check that works behind a TLS-terminating proxy – §2.2 (UI-AC30)
- [x] Dockerfile, image workflow (GHCR, SHA tags), `/ui-health`, `docs/deploy.md` – §10 (UI-AC31)
- [ ] First deployment on vereine.dibbelabb.es (owner) – docs/deploy.md
- [ ] Image size (436 MB): runtime still carries client-only packages (maplibre-gl, pmtiles); trim when S2 lands – §10
- [ ] S7: UI-AC07 end to end through Caddy

## Backend follow-ups (repository `viberfasend/clubpub`, own branch and PR)

- [ ] Spec: Q-05 decided (Astro SSR, ADR 0001 here), §2.2 (reference UI is a
      Node SSR server), §5.7.4 (Caddy `handle` proxies to the UI server;
      install steps; `trusted_proxies` includes the UI server), change log,
      note in ADR 0009.
- [~] OpenAPI document misses the public read endpoints and request body
      schemas (UQ-04): confirmed, the backend session fixes it. Then run
      `npm run gen:api` and delete the temporary types in `extra.ts`.
- [~] **Bug** (confirmed, the backend session fixes it): `src/cli.rs` `serve` wraps the whole `axum::serve` future in
      the 10 s drain timeout, so the server stops serving 10 s after start
      (log: "shutdown complete" without a signal). The timeout must start at
      the shutdown signal (backend §5.7.1).
