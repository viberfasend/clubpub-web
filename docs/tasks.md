# Tasks

Every task refers to its section in `docs/spec.md`. Order per task: check or
extend the spec → test (enable the `UI-ACxx` test or write a unit test) →
code. Status: `[ ]` open, `[~]` in progress or partial, `[x]` done.

## Slices

| Slice | Content | Spec | Acceptance |
|---|---|---|---|
| S0 | Repository setup, docs, Node adapter, config, API client, error map, CI | §2, §3, §7.4 | UI-AC01–UI-AC03 |
| S1 | Layout, design tokens, fonts, public read pages, legal pages, error pages, CSP, e2e harness | §4, §5.1–§5.6, §5.12, §5.14, §6, §7 | UI-AC04–UI-AC13, UI-AC24 (anon), UI-AC25 |
| S2 | Map island: MapLibre, PMTiles, self-hosted basemap, `/map.geojson` | §5.15 | UI-AC10 (map), UI-AC14 |
| S3 | Fediverse panel, remote follow, subscribe buttons | §5.4–§5.7, §6.4 | UI-AC15–UI-AC17 |
| S4 | Login, logout, club area (profile, events, announcements, password) | §5.8, §5.9 (pilot), §5.11 | UI-AC18–UI-AC23, UI-AC24 |
| S5 | Registration, verification, password reset (needs backend endpoints) | §5.9, §5.10 | UI-AC26 |
| S6 | Admin pages (needs backend admin API) | §5.13 | UI-AC27 |
| S7 | Deployment: Dockerfile, compose (backend, UI, Caddy), nightly demo reset | §3, UQ-01 | – |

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
- [ ] Startup validation of the configuration (UQ-08) – §3, S7
- [ ] Owner review of spec skeleton and ADR 0001 (ADR status Proposed → Accepted)

## S1 Public pages

- [ ] Decide fonts (UQ-03), design tokens, light/dark – §7.6
- [ ] Layout, header, footer with legal and source links – §5.14, §6
- [ ] Start page, event list, club list with filters and paging – §5.1–§5.3
- [ ] Club, event, announcement pages – §5.4–§5.6
- [ ] Impressum, Datenschutz, Nutzungsregeln – §5.14
- [ ] Error pages 404/410/403/500/503 – §5.12
- [ ] Date formatting – §7.5
- [ ] CSP and security headers – §7.3
- [ ] Playwright harness: seeded backend, `js` and `nojs` projects, axe, request recorder – §9

## Later slices

Detailed when the slice starts (S2–S7).

## Backend follow-ups (repository `viberfasend/clubpub`, own branch and PR)

- [ ] Spec: Q-05 decided (Astro SSR, ADR 0001 here), §2.2 (reference UI is a
      Node SSR server), §5.7.4 (Caddy `handle` proxies to the UI server;
      install steps; `trusted_proxies` includes the UI server), change log,
      note in ADR 0009.
- [ ] OpenAPI document misses the public read endpoints and request body
      schemas (UQ-04): report as an issue or fix in the backend.
- [ ] **Bug:** `src/cli.rs` `serve` wraps the whole `axum::serve` future in
      the 10 s drain timeout, so the server stops serving 10 s after start
      (log: "shutdown complete" without a signal). The timeout must start at
      the shutdown signal (backend §5.7.1).
