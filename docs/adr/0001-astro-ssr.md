# 0001 – Astro with server-side rendering, talking to the backend from the server

- Status: Accepted
- Date: 2026-12-15
- Spec: §2, §3, §7; backend spec §2.2, §5.7.4, §5.10.2, §5.10.4, §5.12, Q-05
- Backend ADRs: 0009 (headless backend, separate UI), 0011 (sessions and CSRF)

## Context

ClubPub is a headless backend (backend ADR 0009): ActivityPub, feeds and a
JSON API under `/api/v1`. It serves no HTML. Browsers that open an actor or
object URI get a `303` to the UI URL configured in `[web]`.

The backend spec §5.10.4 requires any public UI to:

- offer every function except the map **without JavaScript**, with the
  event list as the equivalent of the map;
- load **no external resources** (fonts, tiles, scripts);
- meet **WCAG 2.1 AA** (BITV 2.0);
- show `/impressum` and `/datenschutz` from `GET /api/v1/instance`.

Backend Q-05 left the UI stack open and assumed a static UI. A static,
client-rendered UI cannot meet the no-JS rule: without JavaScript it cannot
list events, render a club page or submit a login form, because the API only
accepts JSON bodies (CSRF rule, §5.10.2) and HTML forms cannot send JSON.

This UI is also a showcase: it runs on the owner's deployment as a demo, so it
should look good and show the Fediverse side of ClubPub (AS2 objects, remote
follow, calendar subscriptions).

## Decision

**Astro 7 in server mode** (`output: "server"`) with `@astrojs/node` in
standalone mode. Pages render on the server for every request. JavaScript in
the browser is progressive enhancement only, plus the map island (MapLibre).

### Request flow

```
browser ──► Caddy ──┬─ /api/* /v/* /e/* /n/* /inbox /relay /relay/*
                    │  /.well-known/* /nodeinfo/* /healthz
                    │  /map.geojson /events.ics /events.rss      ──► backend :8080
                    └─ everything else                           ──► UI (Node) :4321
                                                                      │
                                                     server-side API calls ──► backend (BACKEND_URL)
```

- Caddy routes the backend paths of backend spec §5.2 to the backend, as
  today, and everything else to the UI server (replacing `file_server` in
  backend §5.7.4).
- The browser may still call `/api/v1` directly (same origin) for
  enhancements; the CSRF check passes via `Origin`/`Sec-Fetch-Site`.

### Server-side API client

The UI server calls the backend at `BACKEND_URL` (internal address, e.g.
`http://backend:8080`). One wrapper module does this for every call and:

1. sends `Origin: PUBLIC_ORIGIN` on non-GET requests. `PUBLIC_ORIGIN` must
   equal the backend's `[web] base_url`; otherwise the CSRF check answers
   `403 csrf_failed` (§5.10.2);
2. sends `Content-Type: application/json`, or `application/merge-patch+json`
   for `PATCH`, on every non-GET request, also body-less `POST` and `DELETE`;
3. forwards the browser's `Cookie` header and passes every `Set-Cookie` of the
   backend back to the browser unchanged (`__Host-session`, §5.11.2). The UI
   keeps no session state of its own;
4. appends the address of its own peer to `X-Forwarded-For`, like any reverse
   proxy. The backend takes the rightmost address not in `[limits]
   trusted_proxies` (§5.12), so `trusted_proxies` must contain the addresses
   of Caddy **and** the UI server. Without that, every rate limit counts the
   UI server as one client;
5. sends `Accept: application/json`, applies a timeout, and never follows
   redirects of the backend silently.

### Forms without JavaScript

An HTML form posts (`application/x-www-form-urlencoded`) to an Astro route on
the same path. The route validates the obvious, builds the JSON body, calls
the API and then either

- answers `303 See Other` to the result page (POST/redirect/GET), with a
  one-shot flash message, or
- re-renders the form with status `422` (or the API's status), the entered
  values and the field errors, each tied to its input by
  `aria-describedby`, and an error summary at the top.

Astro's own `security.checkOrigin` stays on: form posts from other origins are
refused before they reach the API. API error codes (backend §5.10.6) are
translated into German in one module.

### Links and routes

Links to clubs, events and announcements come from the `url` fields of API
payloads, reduced to `new URL(url).pathname`. The UI's routes match the
backend's `[web]` templates (German pilot paths, spec §4). So links work the
same in development (`localhost:4321`) and production.

### API types

`openapi.json` is committed and pinned to a backend version. `npm run
gen:api` refreshes it from a running backend; `openapi-typescript` turns it
into `src/lib/api/schema.d.ts`; `openapi-fetch` uses those types. CI fails if
the generated file is out of date.

## Consequences

- The UI is a Node process, not a folder of files. Deployment needs a second
  service (container image or systemd unit) next to the backend. Backend spec
  §2.2 and §5.7.4 must be updated (separate PR in the backend repository; Q-05
  decided).
- Every page view costs at least one backend call. The backend is built for
  far more load than page views produce (backend §3); public pages can use
  short `Cache-Control` where they do not depend on the session.
- No-JS is the default, not an afterthought: everything is a link or a form
  first. Enhancements (theme toggle, copy buttons, map) are islands.
- The session cookie is set by the backend and only relayed. The UI cannot
  read or forge it (`HttpOnly`), and it holds no secret of its own.
- The UI needs `X-Forwarded-For` handling and the right `trusted_proxies`
  entry in the backend configuration; the install guide must say so.
- The backend cookie is `__Host-` and `Secure`. Browsers accept it on
  `http://localhost` (a secure context), so local development works without
  HTTPS as long as it uses the host name `localhost` (spec §3).

## Alternatives considered

- **Static UI (HTML/CSS/JS calling the API from the browser):** what the
  backend spec assumed. Fails the no-JS rule for every dynamic page and for
  every form. Rejected.
- **Static site generated at build time plus JS for forms:** event lists go
  stale between builds and forms still need JS. Rejected.
- **Server-rendered HTML in the backend (askama):** what the first scaffold
  did; reversed by backend ADR 0009 to keep the backend headless and
  reusable. Rejected.
- **SvelteKit, Remix/React Router, Next.js:** all can do SSR and forms
  without JS. Astro ships no client framework by default, renders plain HTML,
  and keeps islands opt-in, which fits "HTML first, map as the only real
  client code". Its Node adapter is a small standalone server. The others
  would work but pull in a client runtime we do not need.
- **Plain Node server with a template engine:** least magic, but we would
  rebuild routing, layouts, asset bundling and CSP hashing by hand.
