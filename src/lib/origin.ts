// Origin check for state-changing requests to the UI server.
// Spec: §2.2 Forms (UI-AC30)
//
// This is the only CSRF protection for the UI's forms: the UI server calls the
// API with Origin = PUBLIC_ORIGIN, so it always passes the backend's check.
// Invariants:
// 1. request.url must come from the Host header only. Never let Astro build
//    it from X-Forwarded-Host (no wildcard `security.allowedDomains`), or the
//    "own origin" branch would follow whatever a client sends.
// 2. The middleware runs this check for every non-GET route, including any
//    future endpoint that proxies to the API.

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * True if the request may change state: a safe method, or an `Origin` equal
 * to the public origin (behind the reverse proxy) or to the origin the server
 * itself sees (direct access), or `Sec-Fetch-Site: same-origin`.
 */
export function originAllowed(request: Request, publicOrigin: string): boolean {
  if (SAFE.has(request.method.toUpperCase())) return true;
  const origin = request.headers.get('origin');
  if (origin) return origin === publicOrigin || origin === new URL(request.url).origin;
  return request.headers.get('sec-fetch-site') === 'same-origin';
}
