// The only way the UI server talks to the backend.
// Spec: §2.1 Backend client; backend §5.10.1, §5.10.2, §5.11.2, §5.12
import createClient, { type Client, type Middleware } from 'openapi-fetch';
import type { paths } from './schema';
import type { ExtraPaths } from './extra';

// Hand-written entries replace generated ones: the document leaves request
// bodies untyped (UQ-04).
export type ApiPaths = Omit<paths, keyof ExtraPaths> & ExtraPaths;
export type Api = Client<ApiPaths>;

/** What the UI server knows about the browser request it is serving. */
export interface RequestContext {
  /** `Cookie` header of the browser request, forwarded unchanged. */
  cookie: string | null;
  /** `X-Forwarded-For` of the incoming request (set by Caddy). */
  forwardedFor: string | null;
  /** Address of the UI server's peer: Caddy in production, the browser in dev. */
  peer: string | null;
}

export interface BackendOptions {
  backendUrl: string;
  /** Equal to the backend's `[web] base_url`; sent as `Origin` on non-GET. */
  publicOrigin: string;
  timeoutMs: number;
  /** For tests. */
  fetch?: typeof globalThis.fetch;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * `X-Forwarded-For` for the backend: the incoming value with the peer
 * appended, like any reverse proxy. The backend takes the rightmost address
 * that is not in `[limits] trusted_proxies` (backend §5.12).
 */
export function forwardedFor(incoming: string | null, peer: string | null): string | null {
  const parts = [incoming?.trim(), peer?.trim()].filter((p): p is string => !!p);
  return parts.length ? parts.join(', ') : null;
}

/**
 * Sets the headers every backend request needs (spec §2.1). `headers` is
 * changed in place.
 */
export function applyBackendHeaders(
  headers: Headers,
  method: string,
  ctx: RequestContext,
  publicOrigin: string,
): Headers {
  const m = method.toUpperCase();
  if (!headers.has('accept')) headers.set('accept', 'application/json');
  if (ctx.cookie) headers.set('cookie', ctx.cookie);
  else headers.delete('cookie');
  const xff = forwardedFor(ctx.forwardedFor, ctx.peer);
  if (xff) headers.set('x-forwarded-for', xff);
  if (!SAFE_METHODS.has(m)) {
    // Backend CSRF check (§5.10.2): Origin = [web] base_url and a JSON
    // content type, also on body-less POST and DELETE.
    headers.set('origin', publicOrigin);
    headers.set(
      'content-type',
      m === 'PATCH' ? 'application/merge-patch+json' : 'application/json',
    );
  }
  return headers;
}

/** A backend client bound to one browser request. */
export interface Backend {
  api: Api;
  /** `Set-Cookie` values received from the backend, in order. */
  readonly setCookies: readonly string[];
  /** Appends every received `Set-Cookie` to `headers` (browser response). */
  relayCookies(headers: Headers): void;
  /** Raw request to a backend path (feeds, AS2 objects), same header rules. */
  raw(path: string, init?: RequestInit): Promise<Response>;
}

export function createBackend(ctx: RequestContext, opts: BackendOptions): Backend {
  const baseFetch = opts.fetch ?? globalThis.fetch;
  const setCookies: string[] = [];

  // Never follow backend redirects silently; bound every call in time.
  const send = async (request: Request): Promise<Response> => {
    const response = await baseFetch(
      new Request(request, {
        redirect: 'manual',
        signal: AbortSignal.timeout(opts.timeoutMs),
        // Node needs this to re-wrap a request with a streamed body.
        ...(request.body ? { duplex: 'half' } : {}),
      } as RequestInit),
    );
    setCookies.push(...response.headers.getSetCookie());
    return response;
  };

  const middleware: Middleware = {
    onRequest({ request }) {
      applyBackendHeaders(request.headers, request.method, ctx, opts.publicOrigin);
      return request;
    },
  };

  const api = createClient<ApiPaths>({ baseUrl: opts.backendUrl, fetch: send });
  api.use(middleware);

  return {
    api,
    get setCookies() {
      return setCookies;
    },
    relayCookies(headers) {
      for (const c of setCookies) headers.append('set-cookie', c);
    },
    raw(path, init = {}) {
      if (!path.startsWith('/')) throw new Error(`backend path must start with /: ${path}`);
      const method = init.method ?? 'GET';
      const headers = applyBackendHeaders(new Headers(init.headers), method, ctx, opts.publicOrigin);
      return send(new Request(opts.backendUrl + path, { ...init, method, headers }));
    },
  };
}

/** A backend error, normalised from the JSON body of backend §5.10.1. */
export interface ApiError {
  status: number;
  /** Backend error code (§5.10.6), or `unavailable` if the backend did not answer. */
  error: string;
  message: string;
  /** Field name (dotted for nested fields) → field code. */
  fields: Record<string, string>;
  /** Seconds from `Retry-After` on `429`. */
  retryAfter?: number;
}

/** Builds an `ApiError` from a backend response and its parsed body. */
export function toApiError(response: Response, body: unknown): ApiError {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  if (b.fields && typeof b.fields === 'object') {
    for (const [k, v] of Object.entries(b.fields as Record<string, unknown>)) {
      if (typeof v === 'string') fields[k] = v;
    }
  }
  const retry = Number(response.headers.get('retry-after'));
  return {
    status: response.status,
    error: typeof b.error === 'string' ? b.error : response.status >= 500 ? 'internal' : 'unknown',
    message: typeof b.message === 'string' ? b.message : response.statusText,
    fields,
    ...(Number.isFinite(retry) && retry > 0 ? { retryAfter: retry } : {}),
  };
}

/** The error for a backend that did not answer (network error, timeout). */
export function unavailableError(cause: unknown): ApiError {
  return {
    status: 503,
    error: 'unavailable',
    message: cause instanceof Error ? cause.message : String(cause),
    fields: {},
  };
}
