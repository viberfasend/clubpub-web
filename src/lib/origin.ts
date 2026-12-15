// Origin check for state-changing requests to the UI server.
// Spec: §2.2 Forms (UI-AC30)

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
