# Deploying the web UI

Spec: §10. Example: one host with system nginx (TLS by certbot), the ClubPub
backend in Docker with host networking on `127.0.0.1:8081`, and this UI as a
second container on `127.0.0.1:4321`. Adapt ports and paths to your server.

## 1. Image

CI publishes `ghcr.io/viberfasend/clubpub-web:<commit sha>` and `:main` on
every push to `main` (`.github/workflows/image.yml`). Pin the SHA tag, not
`:main`. Nothing is built on the server.

Without CI, build elsewhere and copy the image:

```sh
docker build -t clubpub-web:<sha> .
docker save clubpub-web:<sha> | ssh <server> sudo docker load
```

## 2. Container

Add to the server's `compose.yml` next to the backend:

```yaml
  web:
    image: ghcr.io/viberfasend/clubpub-web:<commit sha>
    network_mode: host
    restart: unless-stopped
    environment:
      HOST: 127.0.0.1                 # default; do not expose the port publicly
      PORT: "4321"
      PUBLIC_ORIGIN: https://vereine.example     # exactly the backend's [web] base_url
      BACKEND_URL: http://127.0.0.1:8081         # the backend's `listen`
      SOURCE_URL: https://github.com/viberfasend/clubpub-web
      DEMO_MODE: "true"               # only for demo instances with fictional data
```

Check first that the port is free: `ss -ltn | grep :4321`.

The container refuses to start with an invalid configuration (`docker compose
logs web` says why) and reports `healthy` once `/ui-health` answers.

With host networking everything talks over `127.0.0.1`, so the backend's
default `[limits] trusted_proxies = ["127.0.0.1", "::1"]` already covers nginx
and the UI. On a bridge network, set `HOST=0.0.0.0`, pin fixed
`ipv4_address`es for the proxy and the UI, and list those exact addresses in
`trusted_proxies` (no CIDR ranges).

## 3. Backend configuration

The backend builds links (303 redirects, ActivityPub `url`, mails) from
`[web]`. They must match this UI's routes (spec §4):

```toml
[web]
club = "/verein/{slug}"
event = "/termin/{uuid}"
note = "/mitteilung/{uuid}"
verify_email = "/registrieren/bestaetigen?token={token}"
reset_password = "/passwort-zuruecksetzen?token={token}"
login = "/anmelden"
forgot_password = "/passwort-vergessen"
admin_club = "/admin/vereine/{id}"
admin_reports = "/admin/meldungen"
feed_source = "/verwaltung/feeds/{id}"
feed_review = "/verwaltung/feeds/eintraege"

[instance]
region = "Saarland"   # turns on the Saarland theme and map (spec §7.8)
```

Login, password, registration and admin pages are not built yet (slices
S4–S6); until then those links lead to the UI's 404 page. The English
defaults would lead there too.

## 4. nginx

Replace the static `location /` of the site with a proxy to the UI. Keep the
existing location that sends the backend paths to the backend unchanged
(`/api/`, `/v/`, `/e/`, `/n/`, `/inbox`, `/relay`, `/.well-known/`,
`/nodeinfo/`, `/healthz`, `/map.geojson`, `/events.ics`, `/events.rss`).

```nginx
location / {
    proxy_pass http://127.0.0.1:4321;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

Remove `no-cache` headers from the old static setup; the UI sets
`Cache-Control` itself (spec §7.7).

Forms post to the UI with `Origin: https://vereine.example`, which the UI
accepts because it equals `PUBLIC_ORIGIN` (spec §2.2). If `PUBLIC_ORIGIN` is
wrong, every form answers `403`.

## 5. Rollout and rollback

1. Copy the current site file:
   `sudo cp /etc/nginx/sites-available/<site> ~/<site>.before-ui`.
   Keep the old static UI folder.
2. `sudo docker compose pull web && sudo docker compose up -d web`, then
   `curl -s http://127.0.0.1:4321/ui-health` → `ok`.
3. Change `location /`, then `sudo nginx -t && sudo systemctl reload nginx`.
   Other sites may share this nginx: never reload without `nginx -t`.
4. Check: the start page, a club page, the „Folgen“ form (it redirects to the
   visitor's server), `curl -sI https://<domain>/v/<slug>` → `303` to
   `/verein/<slug>`.

Rollback: copy the saved site file back, `sudo nginx -t && sudo systemctl
reload nginx`. The container can keep running or be stopped with
`sudo docker compose stop web`.

## 6. Before going public

- Impressum: operator data comes from the backend's `[legal]`.
- Datenschutz is a draft (backend Q-06, legal review); the page says so.
- Demo instance: fictional clubs are visible to the real Fediverse. Their
  names or summaries must say they are fictional, or the instance must not
  join a relay (spec §7.10).
