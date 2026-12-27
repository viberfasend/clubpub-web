# ClubPub web UI – Specification

Reference web UI for ClubPub. It renders the pages a ClubPub instance needs
(backend spec §5.10.4) and doubles as a showcase of the Fediverse side of
ClubPub.

"Backend §x" refers to `docs/spec.md` of the backend repository
(`viberfasend/clubpub`). This document says what the UI does; the backend spec
says what the API, the feeds and the protocol do. Where they disagree, the
backend spec wins and this document is fixed.

## 0. About this document

### 0.1 Markers

- `UI-ACxx` – acceptance criterion (§8). Each one has a test named after it.
- **Slice** – the delivery slice (S0–S8, `docs/tasks.md`) that builds a page
  or feature.
- *Pilot* / *MVP* – what the backend pilot (backend §4.1) supports. Pages for
  endpoints that do not exist yet are specified but built in later slices.
- `TODO` – a section that is still a skeleton.

### 0.2 Change log

| Date | Change |
|---|---|
| 2026-12-15 | Skeleton: architecture, routes, pages, acceptance criteria (S0). |
| 2026-12-15 | Deployment (§10): own origin check for forms behind a reverse proxy (§2.2, UI-AC30), container image, start script validates the configuration (UQ-01, UQ-08 decided). |
| 2026-12-15 | Demo mode `DEMO_MODE` (§7.10), UI-AC29. |
| 2026-12-15 | Visual identity „Vereinsheim“ (§7.9), regional theme (§7.8), fonts changed (UQ-03), UI-AC28. |
| 2026-12-15 | S1 + S3: fonts decided (UQ-03), terms rendered with markdown-it (`html: false`), theme script is a same-origin file, remote follow errors render on `/folgen` itself. |
| 2026-12-18 | S5: Registration (§5.10) and email verification built against backend PR #64 (`POST /api/v1/auth/register`, `POST /api/v1/auth/verify-email`). Routes `/registrieren`, `/registrieren/danke`, `/registrieren/bestaetigen`. UI-AC26. |
| 2026-12-18 | S5 hardening: declaration/terms text in the registration form now rendered through markdown-it `html: false` (was raw `set:html` — XSS vector). `REGISTRATION_ENABLED` env var added as UI-level kill switch: `false` returns 404 for all `/registrieren` routes in middleware before any page code or backend call. |
| 2026-12-18 | S4: Login (`/anmelden`), logout (`POST /abmelden`), and club area (`/verwaltung` — overview, profile, events, announcements, password) built. Header shows login state based on session cookie. UI-AC18–UI-AC23. |
| 2026-12-19 | S6: Admin club list (`/admin/vereine`) with status filter tabs added. Spec §5.13 detailed. E2e tests for S4, S5, S6 added (`e2e/club-area.spec.ts`, `e2e/registration.spec.ts`, `e2e/admin.spec.ts`). |
| 2026-12-19 | S2: Map island (MapLibre GL) built — `MapIsland` on `/` and `/termine` (filter-aware), `MapPicker` on `/verwaltung/profil`. Clusters, popups, keyboard operable, no-JS fallback. Minimal same-origin basemap (PMTiles deferred to S7, UQ-02). Spec §5.15 detailed. UI-AC14. |
| 2026-12-21 | S8: Feed import (§5.16) specified and built against backend §5.15.6 (source setup, preview, activation, review queue). Routes `/verwaltung/feeds…`; flash cookie of §2.2 implemented; longer timeout for the preview call (§2.1); field codes of backend §5.15.6 in the error map. UI-AC32–UI-AC36. |
| 2026-12-22 | S8: "Fetch now" on an active feed source (§5.16), as the backend now has the poll worker and `POST …/poll`; UQ-10 reduced to the pause route; the feed pages are mapped to the backend `[web]` keys `feed_source` and `feed_review` (§4). UI-AC37. |
| 2026-12-22 | Admin sessions (§5.8, §5.11, §5.13): login leads admins to `/admin`, the header offers the admin area and logout, the club area sends admins to `/admin`; `next` is honoured after the login POST and checked more strictly. UI-AC38. |
| 2026-12-22 | §5.9 Password forgotten / reset written down as built (`POST /api/v1/auth/password/forgot` and `…/reset`), replacing the pilot notice and the TODO; §1 and §4 updated. Pages with a `?token=` link are `no-store` (§7.7). UI-AC41. |
| 2026-12-22 | Change of the login email in the club area (`/verwaltung/email`, §5.11, backend §5.10.5). The `verify_email` page is shared with registration: neutral wording, and `REGISTRATION_ENABLED=false` no longer blocks it (§5.10). UI-AC40. |
| 2026-12-22 | S6: suspend, unsuspend and delete a club on `/admin/vereine/{id}` with no-JS confirmation steps (§5.13, part of UI-AC27); the backend API for them exists. Reports stay open. |
| 2026-12-22 | S6: admin pages for the federation APIs of backend §5.10.3: domain blocks, host health, audit log, and counts on `/admin` (§4, §5.13). UI-AC39. |
| 2026-12-22 | S8: pause an active feed source (§5.16, backend §5.15.6); resumed with the activation form. UQ-10 closed. UI-AC42. |
| 2026-12-22 | S7: self-hosted PMTiles basemap for the map island — Saarland extract from Geofabrik OSM via tippecanoe (`scripts/build-basemap.sh`), Noto Sans glyph PBFs (OFL), light/dark `--map-*` tokens, OSM attribution (ADR 0002). UQ-02 closed. UI-AC10, UI-AC14. |
| 2026-12-27 | Inbox documented (§4, §5.11): the postfach pages built on 2026-12-22 are now in the spec — list with unread filter, mark read/unread, delete. Replying to a public inbox item via `POST /api/v1/me/inbox/{id}/reply` (backend §5.5.2, AC-40) on `/verwaltung/postfach/{id}/antworten`; private items cannot be answered (`409 reply_not_allowed`). UI-AC43. |
| 2026-12-27 | Club area (§5.11): edit an announcement on `/verwaltung/mitteilungen/{uuid}` (`PATCH /api/v1/me/notes/{uuid}`, backend §5.10.3) — UI-AC44; delete the own club on `/verwaltung/loeschen` with no-JS confirm steps (`DELETE /api/v1/me/club`, backend §5.11.5) — UI-AC45. |

### 0.3 Open questions

- **UQ-01 Health endpoint.** *Decided 2026-12-15:* `GET /ui-health`, `200 ok`,
  no backend call, not linked. (`/healthz` belongs to the backend; Astro
  ignores page files starting with `_`.)
- **UQ-02 Basemap source.** *Decided 2026-12-22 (ADR 0002):* self-hosted
  PMTiles vector archive of the Saarland (Geofabrik OSM extract → tippecanoe
  → PMTiles, `scripts/build-basemap.sh`); labels use self-hosted Noto Sans
  glyph PBFs (OpenMapTiles release, SIL OFL); no sprite icons. Colours are
  `--map-*` design tokens with light/dark variants.
- **UQ-03 Fonts.** *Decided 2026-12-15, revised the same day:* Big Shoulders
  Display (headlines, signs), Atkinson Hyperlegible Next (text), IBM Plex Mono
  (dates, handles). All OFL, bundled from `@fontsource`.
- **UQ-04 Backend OpenAPI gaps.** The served `openapi.json` (backend 0.1.0)
  lists 20 paths; the public read endpoints (`/clubs`, `/clubs/{slug}`,
  `/clubs/{slug}/events`, `/clubs/{slug}/notes`, `/events`, `/events/{uuid}`,
  `/notes/{uuid}`) are routed but missing from the document (the
  `#[openapi(paths(…))]` list in `src/api/mod.rs` is out of step with the
  router). Their response schemas are present. Request bodies are untyped
  (`unknown`; no `EventInput`, `ClubPatch` schemas). Until the backend fixes
  it, the client types those by hand in `src/lib/api/extra.ts` (§2.4).
- **UQ-05 Fediverse fetch through `BACKEND_URL`.** The Fediverse panel (§5.4)
  fetches AS2 objects from the backend's internal address. Check in S3 that
  the backend answers independent of the `Host` header.
- **UQ-07 Form of address.** Draft texts use „du“. Clubs may expect „Sie“.
  Decide before S1 texts.
- **UQ-08 Startup validation.** *Decided 2026-12-15:* `scripts/start.mjs`
  validates the environment with `src/lib/config.ts` (Node strips the types)
  and only then loads the server. `npm start` and the container use it.
- **UQ-09 Demo flag in the backend.** *Decided 2026-12-15 with the backend:*
  no; the demo flag is UI-only (`DEMO_MODE`). Operator text belongs in
  `[instance] description`.
- **UQ-10 Feed import, pausing.** *Decided 2026-12-22:* the backend has
  `POST …/pause` (backend §5.15.6); the source page offers it (§5.16).

## 1. Scope

- Public pages: start page with event list, filters and map; club, event and
  announcement pages; club and event lists; legal pages.
- Showcase: Fediverse panel (AS2 JSON plus rendered preview), remote follow,
  calendar and feed subscriptions, handle copy.
- Club area after login: profile (with map picker), events, announcements,
  password; password forgotten and reset.
- Later, as the backend gains the endpoints: inbox, report form, admin pages (backend §4.1 "Deferred to the MVP").
  Registration and email verification are built (S5, backend PR #64).
- Not in scope: anything the backend does not offer; geocoding (backend
  §5.11.6); analytics; third-party embeds.

## 2. Architecture

Decision and alternatives: ADR 0001. Summary:

- Astro in server mode, `@astrojs/node` standalone. Every page is rendered on
  the server; client JS is optional enhancement, except the map.
- Caddy routes the backend paths (backend §5.2, §5.7.4) to the backend and
  everything else to the UI server.

### 2.1 Backend client

One module (`src/lib/api/`) makes every call to the backend. Rules:

| Rule | Why |
|---|---|
| Base URL `BACKEND_URL` (internal) | UI and backend may run in different containers |
| Non-GET: `Origin: PUBLIC_ORIGIN` | backend CSRF check (backend §5.10.2) |
| Non-GET: `Content-Type: application/json`; `PATCH`: `application/merge-patch+json`; also with an empty body | backend CSRF check |
| `Cookie` of the browser request forwarded unchanged | session (backend §5.11.2) |
| every `Set-Cookie` of the response passed to the browser response unchanged | login, logout, session renewal |
| `X-Forwarded-For` = incoming value plus `, <peer address>` (or just the peer address) | rate limits per visitor (backend §5.12) |
| `Accept: application/json`, timeout `BACKEND_TIMEOUT_MS` (default 5000; the feed preview at least 15 s, because the backend itself fetches for up to 10 s, backend §5.15.4), `redirect: "manual"` | predictable errors |
| errors parsed into `{status, error, message, fields}` (backend §5.10.1) | §7.4 |
| backend unreachable or `5xx` → error page 503 / 500 (§5.12) | |

Responses that depend on the session are never cached by the UI.

### 2.2 Forms

- Every action is an HTML `<form method="post">` to an Astro route,
  `application/x-www-form-urlencoded`.
- Origin check (middleware, every non-GET/HEAD request): accepted when
  `Origin` equals `PUBLIC_ORIGIN` (the public site behind the reverse proxy)
  or the origin the UI server itself sees (direct access, development), or
  when `Sec-Fetch-Site: same-origin`; otherwise `403`. Astro's own
  `security.checkOrigin` is off: behind a TLS-terminating proxy it compares
  `https://…` with the plain-http request URL and refuses every form.
- This check is the only CSRF protection of the UI's forms (the UI server
  always passes the backend's check). It applies to every non-GET route, and
  the request URL is never built from `X-Forwarded-Host`.
- Success: `303 See Other` to the result page (POST/redirect/GET) with a
  one-shot flash message (cookie `flash`, `HttpOnly; SameSite=Lax; Path=/;
  Max-Age=60`, set only after a form post – anonymous readers still get no
  cookie, backend §5.13.1).
- Failure: the form is rendered again with the entered values (never
  passwords), status `422` (validation) or the API's status, an error summary
  at the top (`role="alert"`, links to the fields) and per-field messages tied
  with `aria-describedby` and `aria-invalid="true"`.
- Field names in forms follow the API field names; nested fields use dotted
  names (`address.postal_code`) so backend field codes map one to one.

### 2.3 Links

- Links to clubs, events and announcements are `new URL(item.url).pathname`
  of the API payload (`ClubRef.url`, `EventPublic.url`, …). The UI never
  builds these paths itself except in route definitions (§4).
- Feed and protocol links (`.ics`, `.rss`, AS2 ids) are absolute on
  `PUBLIC_ORIGIN`; `webcal://` links replace the scheme of the `.ics` URL.

### 2.4 API types

- `openapi.json` (repository root) is pinned to a backend version (its
  `info.version`). `npm run gen:api` fetches it from `BACKEND_URL` and
  regenerates `src/lib/api/schema.d.ts`; `npm run gen:api:types` only
  regenerates the types. CI regenerates and fails on a diff.
- Endpoints missing from the document (UQ-04) are typed in
  `src/lib/api/extra.ts` using `components["schemas"]`; that file shrinks as
  the backend document is fixed.

## 3. Configuration and local development

Environment variables (read once at start, validated, the server refuses to
start on invalid values):

| Variable | Default | Meaning |
|---|---|---|
| `BACKEND_URL` | `http://127.0.0.1:8088` | backend base URL as seen from the UI server |
| `PUBLIC_ORIGIN` | – (required) | public origin = backend `[web] base_url`, e.g. `https://vereine.example` |
| `SOURCE_URL` | – (required in production) | source code link in the footer (AGPL, backend ADR 0003) |
| `BACKEND_TIMEOUT_MS` | `5000` | timeout per backend call |
| `DEMO_MODE` | `false` | `true` marks the instance as a demo with fictional data (§7.10) |
| `REGISTRATION_ENABLED` | `true` | `false` disables all `/registrieren` routes (404 in middleware, no backend call). UI-level kill switch (except `/registrieren/bestaetigen`, §5.10), independent of the backend's `[instance] registration_open` (§5.10) |
| `HOST`, `PORT` | `127.0.0.1`, `4321` | listen address (Astro Node adapter) |

Local development (details in `README.md`):

- Backend from `viberfasend/clubpub` on `127.0.0.1:8088`, `debug = true`,
  `domain = "localhost"`, `[web] base_url = "http://localhost"` and the German
  `[web]` paths of §4, Saarland `[instance]` values, seeded with the backend's
  `demo_seed` example.
- `astro dev` on `localhost:4321` with a Vite proxy for the backend paths of
  §2 to `127.0.0.1:8088`, so browser-side requests stay same-origin
  (CSRF passes through `Sec-Fetch-Site: same-origin`).
- `PUBLIC_ORIGIN=http://localhost` matches the backend's `base_url`, so
  server-side non-GET calls pass the `Origin` check.

## 4. Routes

Every UI route, the backend `[web]` key it must match (backend §5.7.2), and
the slice that builds it. Paths are the German pilot values; they are the
only place where UI paths are written down in code (`src/lib/routes.ts`).

| Route | `[web]` key | Page (§5) | Slice |
|---|---|---|---|
| `/` | – | Start page §5.1 | S1 |
| `/termine` | – | Event list §5.2 | S1 |
| `/vereine` | – | Club list §5.3 | S1 |
| `/verein/{slug}` | `club` | Club page §5.4 | S1, S3 |
| `/termin/{uuid}` | `event` | Event page §5.5 | S1, S3 |
| `/mitteilung/{uuid}` | `note` | Announcement page §5.6 | S1, S3 |
| `POST /folgen` | – | Remote follow §5.7 | S3 |
| `/anmelden` | `login` | Login §5.8 | S4 ✅ |
| `POST /abmelden` | – | Logout §5.8 | S4 ✅ |
| `/passwort-vergessen` | `forgot_password` | Forgot password §5.9 | S5 ✅ |
| `/passwort-zuruecksetzen?token=` | `reset_password` | Reset password §5.9 | S5 ✅ |
| `/registrieren` | – | Registration §5.10 | S5 ✅ |
| `/registrieren/danke` | – | Registration success §5.10 | S5 ✅ |
| `/registrieren/bestaetigen?token=` | `verify_email` | Email verification (registration and email change) §5.10 | S5 ✅ |
| `/verwaltung` | – | Club area overview §5.11 | S4 ✅ |
| `/verwaltung/profil` | – | Club profile §5.11 | S4 ✅ |
| `/verwaltung/termine`, `/neu`, `/{uuid}` | – | Club events §5.11 | S4 ✅ |
| `/verwaltung/mitteilungen`, `/neu`, `/{uuid}`, `/{uuid}/loeschen` | – | Club announcements §5.11 | S4 ✅ |
| `/verwaltung/postfach`, `/{id}/lesen`, `/{id}/loeschen`, `/{id}/antworten` | – | Inbox (postfach) §5.11 | S4 ✅ |
| `/verwaltung/loeschen` | – | Delete own club §5.11 | S4 ✅ |
| `/verwaltung/passwort` | – | Password change §5.11 | S4 ✅ |
| `/verwaltung/email` | – | Email change §5.11 | S4 ✅ |
| `/verwaltung/feeds`, `/neu`, `/{id}`, `/{id}/bearbeiten` | `feed_source` (`/{id}`) | Feed sources §5.16 | S8 ✅ |
| `/verwaltung/feeds/eintraege`, `/{id}` | `feed_review` (list) | Feed review queue §5.16 | S8 ✅ |
| `/admin`, `/admin/vereine`, `/admin/vereine/{id}` | `admin_club` | Admin §5.13 | S6 |
| `/admin/meldungen` | `admin_reports` | Admin reports §5.13 | S6 |
| `/admin/sperren` | – | Domain blocks §5.13 | S6 ✅ |
| `/admin/server` | – | Host health §5.13 | S6 ✅ |
| `/admin/protokoll` | – | Audit log §5.13 | S6 ✅ |
| `/impressum` | – | Impressum §5.14 | S1 |
| `/datenschutz` | – | Privacy notice §5.14 | S1 |
| `/nutzungsregeln` | – | Terms of use §5.14 | S1 |
| any other | – | 404 §5.12 | S1 |

## 5. Pages

Each page: data (API calls), content, behaviour without JS, enhancement with
JS, states. `TODO` marks parts to detail in the page's slice.

### 5.1 Start page `/`

- Data: `GET /instance`, `GET /events` (next 10, §5.9.1 parameters from the
  query string), `GET /clubs` (up to 12), `GET /categories`.
- Hero: instance name and description, region.
- Filter form (`method="get"`, action `/termine`): category, place, from, to.
  Plain links/forms only.
- Next events (event cards, §6), link "Alle Termine".
- Map (§5.15) as an island next to or above the list; without JS a short
  note that the list is the full content.
- Club cards, link "Alle Vereine".
- Subscribe block: `events.ics`, `webcal://`, `events.rss`.

### 5.2 Event list `/termine`

- Data: `GET /events` with `category`, `place`, `from`, `to`, `q`, `page`.
  Filter values are passed through unchanged; `400 invalid_parameter` shows
  the form with field errors (§7.4), not an error page.
- Grouped by day (instance timezone), paged with links (`rel="next"`/`prev"`).
- Subscribe block for the current filter (same query on `.ics`/`.rss`,
  backend §5.9.1).
- This list is the no-JS equivalent of the map (backend §5.10.4).

### 5.3 Club list `/vereine`

- Data: `GET /clubs` with `category`, `place`, `q`, `page`.
- Club cards, paged.

### 5.4 Club page `/verein/{slug}`

- Data: `GET /clubs/{slug}`, `/clubs/{slug}/events`, `/clubs/{slug}/notes`.
- Header: name, category, locality, handle `@slug@domain` with copy button
  (enhancement; without JS the handle is selectable text), follower count.
- Follow box: remote follow form (§5.7), subscribe links (`/v/{slug}.ics`,
  `webcal://`, `/v/{slug}.rss`).
- Summary (`summary_html`, already sanitized by the backend), website,
  address, register data (legal form, number, court – backend §5.13.1).
- Upcoming events, announcements.
- Fediverse panel (§6.4) for the `Group` object.
- States: `404` → 404 page; suspended (`403 club_suspended` from the API) →
  notice page "Dieser Verein ist vorübergehend gesperrt." with status 403;
  deleted (`410`) → 410 page.

### 5.5 Event page `/termin/{uuid}`

- Data: `GET /events/{uuid}`.
- Name, status badge (abgesagt, verschoben – with the old date if given),
  date line (all-day, multi-day, time zone if it differs from the instance),
  place (name, address, "Ort des Vereins" when `address_source = club`),
  category, club (link), description, like and boost counts.
- Small static map? `TODO` (S2: only with JS; without JS an address line).
- Add to calendar: club `.ics`/`webcal://` (single-event `.ics` does not exist
  in the backend – `TODO` decide whether to ask for it).
- "Im Fediverse öffnen" (remote interaction, §5.7) and Fediverse panel.
- States: `404`, `410` (deleted: "Dieser Termin wurde gelöscht."), cancelled
  and postponed shown prominently.

### 5.6 Announcement page `/mitteilung/{uuid}`

- Data: `GET /notes/{uuid}`. Content, club, date, counts, Fediverse panel,
  remote interaction. States as §5.5.

### 5.7 Remote follow and interaction `POST /folgen`

- Form fields: `account` (handle `@user@server`, `user@server`, or a server
  name), `uri` (the `ap_id` to follow or open; hidden).
- The server name is taken from the input, lower-cased, checked as a host
  name (no scheme, path, port or IP literal; IDN converted to punycode).
- `uri` must start with `PUBLIC_ORIGIN` + `/v/`, `/e/` or `/n/`.
- Success: `303` to `https://{server}/authorize_interaction?uri={uri}`
  (Mastodon convention, also supported by other servers) [Conv].
- The UI server makes **no** request to the given server (no SSRF, no
  external requests).
- Invalid input: status `422`, `/folgen` renders the form again with the
  entered value and a field error.
- Enhancement: remember the last server in `localStorage` (only with JS,
  only on the visitor's device).

### 5.8 Login and logout

- `/anmelden` (GET): login form with email and password. Supports `?next=`
  for post-login redirect (validated as same-origin relative path).
- `/anmelden` (POST): calls `POST /api/v1/auth/login`; on success relays
  `Set-Cookie` and `303` to `next`, else to `/admin` for admins (`is_admin`)
  and `/verwaltung` for everyone else. `next` comes from the hidden form
  field and is honoured only if it resolves to a path of this site. A
  visitor who is already signed in gets the same `303` from the GET. Errors:
  `invalid_credentials`, `email_not_verified`, `rate_limited` (with
  `Retry-After` in words) — re-renders form with error summary.
- `POST /abmelden`: calls `POST /api/v1/auth/logout`, relays `Set-Cookie`,
  `303` to `/`.
- The header shows "Anmelden" when signed out. When signed in it shows
  "Abmelden" (form button) after a link to the own area: the club name
  (`/verwaltung`) or, for admins, "Admin" (`/admin`; admin accounts have no
  club). The state is based on `GET /api/v1/auth/me` — only called when a session cookie is
  present, so anonymous page views cost no extra call. Implemented in
  `src/lib/auth.ts` (`resolveSession`) and `src/layouts/Base.astro`.

### 5.9 Password forgotten / reset

- `/passwort-vergessen` (GET+POST): email form → `POST
  /api/v1/auth/password/forgot`. Every address, known or not, gets the same
  confirmation. An empty field is a field error (no backend call);
  `rate_limited` (3 requests per address and hour) shows the waiting time.
- `/passwort-zuruecksetzen?token=` (GET+POST): the token travels as a hidden
  field; new password (min. 15 characters) and repetition → `POST
  /api/v1/auth/password/reset`. A mismatch and the password policy are field
  errors, the token stays usable, password values are never rendered again.
  `invalid_token` and `token_expired` replace the form with the message and a
  link to `/passwort-vergessen`; so does a missing token. Success: `303` to
  `/anmelden?reset=success`, which says that the password was changed. The
  backend ends all sessions of the account.

### 5.10 Registration

- `/registrieren` (GET): registration form per backend §5.11.1. Fields:
  name, slug, category (from `/categories`), legal form (radio: registered /
  unregistered), register number and court (when registered), website
  (optional, https), address (street, postal code, locality), coordinates
  (optional, lat/lon in a `<details>`), email, password (min. 15 characters,
  `autocomplete="new-password"`). Declaration text and version from
  `/instance` `declaration`, terms text and version from `/terms` (when
  configured), each in a `<details>` with an acceptance checkbox. Declaration
  and terms text is rendered through markdown-it with `html: false` (same as
  `/nutzungsregeln`, §5.14) — never raw `set:html` on untrusted text.
  Honeypot `website_url` visually hidden, `aria-hidden="true"`,
  `tabindex="-1"`. When `registration_open` is false: 403 notice page.
- `/registrieren` (POST): builds the `RegisterInput` from the flat form
  fields (dotted names for `address.*`, `location.*`), calls
  `POST /api/v1/auth/register`. Success (always `201`, also for known emails
  and filled honeypot – backend §5.11.2): `303` to `/registrieren/danke`.
  Failure: form re-rendered with entered values (never the password), status
  from the API, error summary with `role="alert"` and per-field messages
  (§2.2).
- `/registrieren/danke`: success page after registration. Tells the user to
  check their email for the verification link.
- `/registrieren/bestaetigen?token=` (GET): shows a confirmation form with
  the token in a hidden field. Without a token: error notice.
- `/registrieren/bestaetigen` (POST): calls
  `POST /api/v1/auth/verify-email` with the token. Success (`204`):
  confirmation page. Failure: error message with links to the login page and
  to `/verwaltung/email`.

The backend sends this link (`[web] verify_email`) both for a registration
and for an email change (§5.11), and neither the link nor the API answer says
which it was. The wording therefore covers both: it asks to confirm the email
address, and the success page says what follows in each case. `409
invalid_state` means another account took the new address in the meantime;
the page says that the old address stays.

**UI-level kill switch:** `REGISTRATION_ENABLED=false` returns 404 for all
`/registrieren` routes in the middleware (§2.2) before any page code or
backend call runs, **except** `/registrieren/bestaetigen`, which email
changes need. It creates no registration. This is independent of the backend's
`[instance] registration_open` — the backend flag controls whether the API
accepts registrations, the UI flag controls whether the pages exist at all.
Operators can use the UI flag to hide the registration section entirely
(e.g. during a pilot) while the backend flag controls actual sign-ups.

### 5.11 Club area `/verwaltung…`

All pages require a session (`GET /api/v1/auth/me` via `resolveSession`);
unauthenticated requests get `303` to `/anmelden?next=<path>`. Admin accounts
have no club (the backend answers `403` on club endpoints, backend §5.10.3):
they get `303` to `/admin` from every `/verwaltung…` page except
`/verwaltung/passwort`, which works for any account (`src/middleware.ts`).

- `/verwaltung` (overview): club status (pending / active / rejected /
  suspended with reason — read-only notice), quick links to all sections,
  next 5 events, data export link (`GET /api/v1/me/export`).
- `/verwaltung/profil` (GET+POST): all `ClubPatch` fields — name, summary,
  category, website, address (street/PLZ/locality), coordinates (lat/lon in
  `<details>`), legal form, register data, `discoverable`. POST calls
  `PATCH /api/v1/me/club`; success re-renders with saved values, failure
  re-renders with entered values and field errors.
- `/verwaltung/termine` (GET): list own events with `when=upcoming|past|all`
  filter tabs. Links to create and edit.
- `/verwaltung/termine/neu` (GET+POST): create event form (name, description,
  category, all_day, start/end local, timezone, location name, address).
  POST calls `POST /api/v1/me/events`; `303` to list on success.
- `/verwaltung/termine/{uuid}` (GET+POST): edit event form (same fields as
  create). POST with `_action=save` calls `PATCH`; `_action=cancel` calls
  `POST …/cancel`; `_action=delete` calls `DELETE`. Cancel and delete use
  a confirmation step (`?confirm=cancel` / `?confirm=delete`) without JS.
  Non-editable statuses (cancelled, deleted) show read-only notice.
- `/verwaltung/mitteilungen` (GET): list own announcements with delete
  buttons (POST to `/verwaltung/mitteilungen/{uuid}/loeschen`).
- `/verwaltung/mitteilungen/neu` (GET+POST): create announcement (max 500
  characters). POST calls `POST /api/v1/me/notes`.
- `/verwaltung/mitteilungen/{uuid}/loeschen` (POST): calls
  `DELETE /api/v1/me/notes/{uuid}`, `303` back to list.
- `/verwaltung/mitteilungen/{uuid}` (GET+POST): edit an announcement (max 500
  characters). POST calls `PATCH /api/v1/me/notes/{uuid}`; success `303` to
  the list, validation errors re-render at the field.
- `/verwaltung/postfach` (GET): inbox of Fediverse messages (mentions and
  replies to own objects), `?unread=true` filter, paging. Each item shows
  author, time and content, links to the object in the Fediverse, and offers
  mark read/unread (POST `…/{id}/lesen`) and delete (POST `…/{id}/loeschen`).
- `/verwaltung/postfach/{id}/antworten` (GET+POST): answer a public inbox
  item with a public note — POST calls `POST /api/v1/me/inbox/{id}/reply`
  (backend §5.5.2, max 500 characters). Private items show a notice instead
  of the form: ClubPub notes are always public, so a private item cannot be
  answered (`409 reply_not_allowed`). Success: flash message and `303` to the
  postfach; the reply is listed under Mitteilungen.
- `/verwaltung/loeschen` (GET+POST): delete the own club, irreversible
  (backend §5.11.5). GET explains the consequences and links to the confirm
  step (`?confirm=1`), which asks for the club slug and the password. POST
  calls `DELETE /api/v1/me/club` with `{slug, password}`; `202` ends with `303`
  to `/` and a flash message, wrong slug or password re-renders as field
  errors.
- `/verwaltung/passwort` (GET+POST): current + new + repeat password. POST
  calls `PUT /api/v1/me/password`; client-side checks that new == repeat.
  Success message notes that other sessions are revoked.

- `/verwaltung/email` (GET+POST): shows the current address; new address and
  password. POST calls `PUT /api/v1/me/email` with `{email, password}`. The
  current address again is refused at the field without a call. `202` is the
  same for a free and a taken address, so the page only says that a link was
  sent to the new address and that the old one stays valid until the link is
  confirmed (§5.10). `invalid_credentials` appears at the password field,
  `422` at the fields.

### 5.12 Error pages

- 404, 410, 403 (suspended), 500, 503 (backend unreachable): German text,
  link to the start page, same layout. Correct HTTP status.

### 5.13 Admin

All pages require an admin session (`is_admin` in `GET /api/v1/auth/me`);
unauthenticated requests get `303` to `/anmelden?next=<path>`, authenticated
non-admins get a 403 page.

- `/admin` (overview): lists pending club registrations (`GET
  /api/v1/admin/clubs?status=pending`) with name, slug, category, locality,
  registration date and email verification state. Links to the club detail
  page, to `/admin/vereine` for the full list and to `/verwaltung/passwort`.
  Above the list, counts from
  `GET /api/v1/admin/stats`: pending registrations and servers with delivery
  failures (linking to `/admin/server`); open reports only when the count is
  above zero, as the backend reports `0` until reports exist.
- The overview and the pages below share an admin navigation (Anmeldungen,
  Vereine, Domain-Sperren, Server, Protokoll).
- `/admin/sperren` (domain blocks): `GET /api/v1/admin/domain-blocks`, paged,
  with domain, reason, public note, date and author (`cli` is shown as
  „Kommandozeile“).
  - Adding: a form with `domain` (required), `reason` (required, max 1000)
    and `public_note`. The first submit only checks the input (required
    fields, length, plain host name, lower-cased, as backend §5.10.5) and
    shows a confirmation naming the effects (backend §5.11.5: the server is
    refused, pending deliveries fail, its followers and inbox items are
    deleted and not restored by unblocking). The second submit sends `POST`.
    `409` is shown as „schon gesperrt“ at the domain field.
  - Removing: a link to `?entfernen=<domain>` shows the confirmation, its
    form sends `DELETE …/{domain}`.
  - Both work without JS and end with `303` and a flash message (§2.2).
- `/admin/server` (host health): `GET /api/v1/admin/hosts`, read-only, paged:
  domain, state as text („Nicht erreichbar“ if `unavailable_since` is set,
  „Gestört“ if `consecutive_failures > 0`, else „In Ordnung“), consecutive
  failures, last success, next attempt, pending deliveries.
- `/admin/protokoll` (audit log): `GET /api/v1/admin/audit-log`, read-only,
  newest first, paged: time, account, action, target, channel
  („Weboberfläche“/„Kommandozeile“). Unknown actions are shown as sent.
- `/admin/vereine` (club list): all clubs with status filter tabs (Alle, In
  Prüfung, Aktiv, Gesperrt, Abgelehnt, Gelöscht). `GET /api/v1/admin/clubs`
  with the `status` query parameter. Paged. Each row links to the detail
  page.
- `/admin/vereine/{id}` (club detail): full club data (profile, address,
  register data, account, declaration text) plus flags (PLZ/location outside
  region). For `pending` clubs: approve (`POST …/approve`) and reject (`POST
  …/reject` with `reason`) actions, each with a no-JS confirmation step
  (`?confirm=approve` / `?confirm=reject`); success `303` to `/admin`.
- Moderation on the same page (backend §5.10.3, §5.11.5), same no-JS
  confirmation pattern (`?confirm=suspend|unsuspend|delete`). Only the
  actions the club's state allows are offered:

  | Status | Actions |
  |---|---|
  | `pending` | approve, reject, delete |
  | `active` | suspend, delete |
  | `suspended` | unsuspend, delete |
  | `rejected`, `deleted` | none (read-only notice) |

  - Suspend (`POST …/suspend`): `reason` required (max 1000), error next to
    the field. Success `303` back to the detail page with a flash message.
  - Unsuspend (`POST …/unsuspend`): success as for suspend.
  - Delete (`DELETE …/clubs/{id}`): the confirmation step says that it cannot
    be undone and what is removed. Success `303` to
    `/admin/vereine?status=deleted` with a flash message.
  - A state changed in the meantime (`409 invalid_state`) shows the error
    above the current club data.
- Report management (`/admin/meldungen`): `TODO`, once the backend API exists
  (backend §5.10.3, backend issue viberfasend/clubpub#29).

### 5.14 Legal pages

- `/impressum`: operator name, address, email, representative from
  `GET /instance` `legal` (backend §5.13.1).
- `/datenschutz`: controller from `legal`; fixed German text for purposes,
  legal bases, recipients (federated servers, copies cannot be recalled),
  retention (backend §5.13.2 table), rights, supervisory authority, cookie
  statement (only the session cookie after login, plus the flash cookie of
  §2.2 – both strictly necessary). `TODO` (S1): text; needs legal review
  (backend Q-06).
- `/nutzungsregeln`: `GET /terms`, Markdown rendered on the server with
  markdown-it, `html: false` (no raw HTML passed through).
- Footer on every page: Impressum, Datenschutz, Nutzungsregeln, source code
  link (`SOURCE_URL`, AGPL), "Betrieben mit ClubPub".

### 5.15 Map

Built in S2 as a MapLibre GL island (`src/components/MapIsland.astro`, client
script `src/lib/map/maplibre.ts`). The map is an enhancement: without JS a
note points to the list as the full content (backend §5.10.4, spec §7.1).

- **Data:** the client fetches `/map.geojson` (proxied to the backend, same
  origin) with the current filter query string. The response is a GeoJSON
  `FeatureCollection` of points; each feature's properties carry `name`,
  `url` (API `url` field), `type` (`club`/`event`), `category` and `date`.
- **Basemap:** a self-hosted PMTiles vector archive of the Saarland
  (`public/map/saarland.pmtiles`, zoom 0–14; built by
  `scripts/build-basemap.sh` from a Geofabrik OSM extract via tippecanoe,
  ADR 0002). Layers: green areas, water (areas and lines), roads
  (major/medium/minor with casings) and place labels. Labels use
  self-hosted Noto Sans glyph PBFs (`public/map/fonts`, SIL OFL); the style
  uses no sprite icons. All resources are same-origin (UI-AC10); the vector
  source carries the OpenStreetMap attribution. Colours come from the
  `--map-*` tokens with light/dark variants and follow the theme toggle
  (spec §7.9).
- **Clusters:** points cluster below zoom 14; clicking a cluster zooms in.
  Cluster circles are sized by point count.
- **Popups:** clicking a point opens a popup with the name and a link to the
  UI page (`new URL(url).pathname`, spec §2.3).
- **Keyboard:** MapLibre's keyboard handler is enabled; the map container is
  a `role="region"` with an accessible label (spec §7.2).
- **Pages:** start page `/` (above the event list), event list `/termine`
  (respects the active filter), club profile `/verwaltung/profil` (map
  picker: click or drag the marker to set `location.lat`/`location.lon`; the
  numeric inputs remain usable without JS, UI-AC22).
- **Colours:** design tokens `--map-*` in `src/styles/global.css` (spec §7.9).

### 5.16 Feed import `/verwaltung/feeds…`

A club connects the RSS/Atom feed of its own website; items become events or
announcements (backend §5.15). The UI is a client of backend §5.15.6 only: it
never fetches a feed, classifies nothing and publishes nothing by itself.

Session rules as in §5.11. When `feeds.enabled` of `GET /instance` is not
`true`, every route answers 404 and the club area shows no link. Success
messages use the flash cookie (§2.2). Everything works without JS.

- `/verwaltung/feeds` (GET): the club's sources with URL, status, open and
  approved counts and the last error; link to the review queue. The link to
  add a source is replaced by a notice at `max_sources_per_club`.
- `/verwaltung/feeds/neu` and `/verwaltung/feeds/{id}/bearbeiten` (GET+POST),
  same form:
  - `url`, `default_kind` (event, announcement, decide per item),
    `publish_policy` (`review` preselected; `automatic` explained as an
    explicit opt-in), `poll_interval_seconds`;
  - category labels per kind, one per line;
  - where the event start comes from: nowhere, the RSS event module
    (`http://purl.org/rss/1.0/modules/event/`), the publication date (always
    with the warning that publication and event time can differ) or an own
    mapping as JSON (the `event` object of backend §5.15.2). A stored mapping
    that matches no preset opens as own mapping, unchanged;
  - acceptance of the current terms: a required checkbox on creation, and on
    editing when the terms changed since. AI assistance is not offered.
  - Success: `303` to the source. Editing says that the source returns to
    `pending` and must be activated again.
- `/verwaltung/feeds/{id}` (GET+POST): status, settings and fetch health.
  POST `_action`: `preview` (fetches up to 10 items as drafts, then `303` to
  the queue of this source), `activate` with `existing` = `skip`, `review` or
  `publish_approved`, `delete` with a confirmation step (`?confirm=delete`)
  that says published items stay. An `active` source has no activation form;
  it offers `poll` ("Jetzt abrufen") instead. The backend only queues the
  fetch (`202`), so the message says that new items appear shortly and the
  page must be reloaded. At most one per minute: `429` shows the waiting time.
  An `active` source also offers `pause` ("Pausieren", no confirmation, as
  nothing is lost). A `paused` source has the activation form again, with a
  note that the first fetch treats entries published during the pause as new
  unless the preview is run first (backend §5.15.6).
- `/verwaltung/feeds/eintraege` (GET): drafts, filters `status` (default
  `pending`) and `source_id`, paged. Each row shows the title, suggested kind,
  source date and problems in German.
- `/verwaltung/feeds/eintraege/{id}` (GET+POST): the source text next to the
  draft form. The kind is switched with links (`?art=event` / `?art=note`),
  which prefill from the item; the kind of an already published item is
  fixed. POST `_action`: `save` (`pending`), `approve`, `publish` (approve,
  then publish), `ignore`. The first button, which the Enter
  key triggers, is `save`. Every call sends the `content_hash` the form was
  rendered with; `stale_draft` asks the user to reload. Problems of the stored
  draft appear at their fields. A `published` item is read-only and links to
  its event or announcement.

## 6. Components

| Component | Used on | Notes |
|---|---|---|
| Layout | all | skip link, header (instance name, nav, login state), `main`, footer (§5.14) |
| EventCard | lists | date block, name, club, place, status badge |
| ClubCard | lists | name, category, locality, upcoming count |
| FilterForm | `/`, `/termine`, `/vereine` | GET form; categories from `/categories` |
| Pagination | lists | links with `rel`, `aria-current="page"` |
| SubscribeBox | `/`, `/termine`, club | `.ics`, `webcal://`, `.rss`, copy buttons |
| FediversePanel | club, event, note | §6.4 |
| RemoteFollowForm | club, event, note | §5.7 |
| FormField, ErrorSummary | all forms | §2.2, §7.2 |
| Flash | all | one-shot message after a form post |
| ThemeToggle | header | enhancement, §7.6 |
| MapIsland | `/`, club area | §5.15 |

### 6.4 Fediverse panel ("So sieht das im Fediverse aus")

- The UI server fetches the object from `BACKEND_URL` + the path of `ap_id`
  with `Accept: application/activity+json` (UQ-05).
- Shows, side by side (stacked on narrow screens):
  - a preview of how a Fediverse server renders the object: avatar
    placeholder, name, handle, date line, content, attachment/place – generic
    styling, no other product's branding;
  - the AS2 JSON, pretty-printed and syntax-highlighted on the server (own
    small tokenizer, spans with classes, no client JS), inside
    `<details>` (closed by default), with the `ap_id` and a copy button.
- Works without JS. If the fetch fails, the panel is left out (the page still
  renders).

## 7. Cross-cutting rules

### 7.1 No JavaScript

Every function except the map works without JS (backend §5.10.4). Each
enhancement is checked in the no-JS test run (§9). No `<noscript>` fallbacks
for core content: the core content is the HTML.

### 7.2 Accessibility (WCAG 2.1 AA, BITV 2.0)

- Landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page, heading
  order, skip link to `main`.
- Visible focus styles; everything reachable and usable by keyboard; no
  keyboard traps (map included).
- Contrast at least 4.5:1 for text, 3:1 for UI components, in both themes.
- Every input has a `<label>`; errors per §2.2; required fields marked in
  text, not only by colour.
- Status (cancelled, postponed) as text, not only colour.
- `lang="de"` on `html`; foreign-language fragments (AS2 JSON) `lang="en"`
  where meaningful.
- Respects `prefers-reduced-motion`.
- `axe-core` finds no violations on any page (§8).

### 7.3 No external resources, CSP

- Fonts, scripts, styles, map tiles, glyphs, sprites, icons are served from
  the instance itself. No CDN, no OSM tile servers, no analytics.
- `Content-Security-Policy` on every HTML response: `default-src 'self'`,
  scripts and styles via Astro's CSP hashes (`security.csp`), `img-src
  'self' data:`, `connect-src 'self'`, `worker-src 'self' blob:` (MapLibre),
  `frame-ancestors 'none'`, `form-action 'self' https:` (remote follow
  redirects to the visitor's server), `base-uri 'self'`, `object-src
  'none'`. `TODO` (S1/S2): final policy, header vs. meta.
- Other headers: `Referrer-Policy: same-origin`,
  `X-Content-Type-Options: nosniff`, `Permissions-Policy` minimal.

### 7.4 Text, language and error messages

- All user-facing text is German, in one place per page or component; code,
  comments and docs are English (backend ADR 0008).
- `src/lib/i18n/errors.ts` maps every backend error code and field code of
  backend §5.10.6 to a German message; unknown codes get a generic message.
  A unit test checks the map against the list in backend §5.10.6.
- Category labels come from `GET /categories` (instance language), not from
  the UI.

### 7.5 Dates and times

- Shown in German format (`Sa., 12. Juni 2027, 19:00 Uhr`) using the event's
  `start_local`/`end_local` and `timezone`; the time zone is named only if it
  differs from the instance's.
- All-day and multi-day events per backend §5.10.5 (`end_local` inclusive).
- `<time datetime>` carries the RFC 3339 instant.

### 7.6 Theme

- Light and dark via `prefers-color-scheme`; CSS custom properties (design
  tokens).
- Optional toggle (enhancement): light / dark / system, stored in
  `localStorage`, applied before first paint by a tiny blocking script served
  from the instance (`/theme.js`, allowed by `script-src 'self'`). The header
  control is a two-state toggle; toggling back to the system value removes
  the stored override. Without JS the system setting applies and the control
  is hidden.

### 7.7 HTTP and caching

- Public pages without a session: `Cache-Control: public, max-age=60`.
- Any response for a request with a session cookie: `Cache-Control:
  no-store` (backend §5.10.2).
- A URL with a `?token=` (mail links: §5.9, §5.10) is answered with
  `Cache-Control: no-store`.
- Static assets: hashed file names, `immutable`.

### 7.8 Regional theme

- The core UI is region-neutral like the backend (backend §5.14, ADR 0017).
  Regional flavour lives in one module, `src/lib/region/`, chosen by
  `GET /instance` `region`. Without a matching theme the neutral theme
  applies: no outline map, standard German copy.
- A theme may provide: the region outline and main river as SVG paths with
  their projection (generated from Natural Earth, public domain, by a script;
  never fetched at runtime), copy for decorative places (eyebrows, empty
  states, footer greeting), and pictogram overrides per category.
- Dialect appears only in decorative text. Headings, labels, buttons, errors
  and legal text stay standard German.
- Saarland theme: outline and Saar; „Was is los?“, „Wer is all debei?“,
  „Glück auf!“; Heimat & Brauchtum uses a mine headframe (Förderturm).
- No official symbols (coats of arms, state logos).

### 7.9 Visual identity „Vereinsheim“

- Idea: the notice board of a club house – printed posters, tickets, town
  signs – in the colours of the region's industrial past. Light theme
  „Tagschicht“ (paper, coal ink, rust), dark theme „Nachtschicht“ (coal,
  furnace glow).
- Events are tickets with a perforated stub (date) and a rubber stamp for
  „Abgesagt“/„Verschoben“ (the status is also text, §7.2).
- Places are small town-sign chips (yellow, black border).
- Clubs are pennants with their initial, coloured by category; each category
  has its own pictogram.
- The start page shows the region outline with one dot per club that has
  coordinates, sized by upcoming events. It is decorative for assistive
  technology (the club list is the equivalent) and works without JS; dots
  link to the club pages for pointer users.
- Buttons and cards: square corners, 2 px ink borders, hard offset shadows.

### 7.10 Demo mode

- With `DEMO_MODE=true` every page shows a banner directly below the header:
  „Testinstanz: Alle Vereine, Termine und Mitteilungen hier sind fiktiv und
  dienen nur zum Ausprobieren von ClubPub.“ (`role="note"`, links to the
  source code when `SOURCE_URL` is set). `/impressum` repeats that the data
  is fictional.
- Page titles start with „Demo · “, and every page carries
  `<meta name="robots" content="noindex">`, so fictional data does not end up
  in search engines.
- The flag only changes the UI. Feeds and ActivityPub objects of the backend
  are not marked. The backend has no notion of a demo (UQ-09).
- A public demo instance federates its fictional clubs (followable, relay
  announces). Its seed data must say „fiktiv“ in names or summaries, or the
  instance must not join a relay (operator task, S7).

## 10. Deployment

- Container image `ghcr.io/viberfasend/clubpub-web`, built by CI on every push
  to `main`, tagged with the commit SHA and `main`. Deployments pin the SHA.
  Multi-stage build on `node:24-slim`; the runtime stage has `dist/`, the
  production dependencies and `scripts/start.mjs`; runs as user `node`;
  `HEALTHCHECK` on `/ui-health`.
- `HOST` defaults to `127.0.0.1` in the image, so host networking does not
  expose the port; bridge networks set `HOST=0.0.0.0`.
- Reverse proxy: backend paths to the backend, everything else to the UI,
  with `Host`, `X-Forwarded-For` (appended) and `X-Forwarded-Proto`. Example
  configurations and the rollback live in `docs/deploy.md`.

## 8. Acceptance criteria

Each criterion has a Playwright test (e2e, seeded backend) or a Vitest test
(unit) whose name starts with its ID. Not yet built → test marked
`fixme`/`todo`.

| ID | Criterion | Test | Slice |
|---|---|---|---|
| UI-AC01 | Non-GET backend calls carry `Origin: PUBLIC_ORIGIN` and the JSON content type (merge-patch for `PATCH`), also without a body | unit | S0 |
| UI-AC02 | The client forwards `Cookie`, relays every `Set-Cookie` unchanged, and appends the peer to `X-Forwarded-For` | unit | S0 |
| UI-AC03 | Every backend error code and field code of backend §5.10.6 has a German message | unit | S0 |
| UI-AC04 | Start page lists upcoming seeded events and clubs, with JS disabled | e2e no-JS | S1 |
| UI-AC05 | The filter form (category, place, from, to) narrows the event list without JS; invalid dates show a field error, not an error page | e2e no-JS | S1 |
| UI-AC06 | Club, event and announcement pages render all fields of §5.4–§5.6; links come from API `url`s | e2e | S1 |
| UI-AC07 | Opening `/v/{slug}`, `/e/{uuid}`, `/n/{uuid}` in a browser lands on the matching UI page (backend `303` + UI route) | e2e | S1 |
| UI-AC08 | Unknown, deleted and suspended objects give 404, 410 and 403 pages with German text and the right status | e2e | S1 |
| UI-AC09 | `/impressum` and `/datenschutz` show the operator data of `GET /instance`; every page links them and the source code | e2e | S1 |
| UI-AC10 | No page requests a resource from another origin (checked for every request of every page, map included) | e2e | S1, S2 |
| UI-AC11 | Every page has a CSP as in §7.3 and no CSP violation is reported | e2e | S1 |
| UI-AC12 | axe-core reports no WCAG 2.1 A/AA violations on any page, in light and dark theme | e2e | S1+ |
| UI-AC13 | All pages are usable by keyboard: skip link, visible focus, logical order | e2e | S1+ |
| UI-AC14 | The map shows clubs and events of `/map.geojson` from self-hosted tiles; popups link to the UI pages | e2e JS | S2 |
| UI-AC15 | The Fediverse panel shows the AS2 JSON of the object and a preview, without JS | e2e no-JS | S3 |
| UI-AC16 | Remote follow redirects to `https://{server}/authorize_interaction?uri={ap_id}` for handle and server input and rejects invalid input; the UI server makes no outbound request | e2e no-JS + unit | S3 |
| UI-AC17 | Subscribe links point to the right `.ics`, `webcal://` and `.rss` URLs, including the active filter | e2e | S3 |
| UI-AC18 | Login without JS sets the backend session cookie and lands in the club area; wrong credentials show one German message; logout clears the session | e2e no-JS | S4 ✅ |
| UI-AC19 | Without a session, `/verwaltung…` redirects to `/anmelden?next=` | e2e | S4 ✅ |
| UI-AC20 | A club creates, edits, postpones, cancels and deletes an event without JS; validation errors appear at the fields | e2e no-JS | S4 ✅ |
| UI-AC21 | A club creates and deletes an announcement without JS | e2e no-JS | S4 ✅ |
| UI-AC22 | A club edits its profile including the location (lat/lon without JS, map picker with JS) | e2e | S4 ✅ |
| UI-AC23 | Password change without JS; wrong current password shows a field error | e2e no-JS | S4 ✅ |
| UI-AC24 | Session-dependent responses carry `Cache-Control: no-store`; anonymous visitors get no cookie | e2e | S1, S4 |
| UI-AC25 | Theme follows `prefers-color-scheme`; the toggle overrides it and survives reloads | e2e JS | S1 |
| UI-AC26 | Registration and email verification work without JS | e2e no-JS | S5 ✅ |
| UI-AC28 | With a regional theme, the start page shows the region outline with one dot per club with coordinates, without JS | e2e no-JS | S1 |
| UI-AC29 | With `DEMO_MODE=true` every page shows the demo banner, a „Demo · “ title prefix and `noindex`; without it none of these | e2e + unit | S1 |
| UI-AC30 | Form posts with `Origin = PUBLIC_ORIGIN` or the server's own origin are accepted (reverse proxy, direct); other origins get `403` | e2e + unit | S7 |
| UI-AC31 | `/ui-health` answers `200` without a backend; the start script refuses to start with an invalid configuration | e2e + unit | S7 |
| UI-AC32 | With feed import disabled on the instance, `/verwaltung/feeds…` answers 404 and the club area has no link to it; without a session it redirects to login | e2e no-JS | S8 ✅ |
| UI-AC33 | A club adds, edits and deletes a feed source without JS; validation errors appear at the fields; a mapping survives editing unchanged | e2e no-JS + unit | S8 ✅ |
| UI-AC34 | Preview fills the review queue; a fetch or parse failure shows a German message on the source page | e2e no-JS | S8 ✅ |
| UI-AC35 | A club corrects, approves, publishes and ignores drafts without JS; an incomplete draft cannot be approved and names the fields | e2e no-JS + unit | S8 ✅ |
| UI-AC36 | Activation requires an explicit choice for existing items, and an active source shows no activation form | e2e no-JS | S8 ✅ |
| UI-AC37 | An active source can be fetched at once without JS and new items reach the review queue; a second fetch within a minute shows the waiting time; a source that is not active has no such button | e2e no-JS | S8 ✅ |
| UI-AC41 | Password reset works without JS: request, link from the mail, new password, login with it; the old password and session end; mismatch and policy violations are field errors; a used or unknown token offers a new link; an unknown address gets the same confirmation; token pages are `no-store` | e2e no-JS | S5 ✅ |
| UI-AC40 | A club changes its login email without JS: a wrong password and an invalid address show field errors; the link sent to the new address is confirmed with German wording that fits an email change, also with `REGISTRATION_ENABLED=false` (other `/registrieren` routes stay 404); afterwards login works with the new address only | e2e no-JS + unit | S4 ✅ |
| UI-AC42 | An active source can be paused without JS; it then shows as paused, cannot be fetched and offers activation again, saying what happens to entries published meanwhile | e2e no-JS | S8 ✅ |
| UI-AC27 | Admin can approve, reject, suspend and unsuspend clubs and resolve reports | e2e | S6 |
| UI-AC38 | An admin lands on `/admin` after login and when visiting `/anmelden` while signed in; the header offers the admin link and logout; club pages send the admin to `/admin`, the password page stays usable; `next` is followed only within this site | e2e no-JS + unit | S6 ✅ |
| UI-AC39 | An admin adds and removes a domain block without JS, each after a confirmation step; host health and audit log are listed, `/admin` shows the counts; non-admins get 403, anonymous visitors are sent to login | e2e no-JS + unit | S6 ✅ |
| UI-AC43 | A club answers a public inbox item without JS; the reply appears under Mitteilungen; a private item shows why it cannot be answered | e2e no-JS | S4 |
| UI-AC44 | A club edits an announcement without JS; validation errors appear at the field | e2e no-JS | S4 |
| UI-AC45 | A club deletes its own club without JS after a confirm step (slug + password); a wrong slug or password shows a field error; afterwards the old session no longer works | e2e no-JS | S4 |

## 9. Tests

- **Unit (Vitest):** API client wrapper (headers, cookies, XFF, errors), error
  map, date formatting, remote-follow input parsing, JSON highlighter.
- **End-to-end (Playwright):** against the backend started from a pinned
  build and seeded with `demo_seed`, and the built UI (`astro build` +
  `node dist/server/entry.mjs`). Two projects: `js` (Chromium, default) and
  `nojs` (`javaScriptEnabled: false`). Accessibility via `@axe-core/playwright`.
  Every request is recorded to check UI-AC10.
- Test names start with the acceptance criterion ID, e.g.
  `test("UI-AC04 start page lists events without JS", …)`.
