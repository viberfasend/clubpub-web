// Session guard for the club area. Spec: §5.8, §5.11
// Calls GET /api/v1/auth/me; on 401 the caller redirects to /anmelden?next=.
import type { APIContext } from 'astro';
import { backendFor, type ApiError } from './api';
import type { components } from './api/schema';

export type Me = components['schemas']['Me'];

export interface AuthResult {
  me: Me | null;
  error: ApiError | null;
}

/**
 * Resolves the current session. Returns `{ me: null, error: null }` when
 * there is no session cookie at all (no backend call), `{ me: null, error }`
 * when the backend rejects the session, and `{ me, error: null }` when
 * authenticated.
 */
export async function resolveSession(ctx: APIContext): Promise<AuthResult> {
  const hasSession = ctx.request.headers.get('cookie')?.includes('__Host-session=');
  if (!hasSession) return { me: null, error: null };

  const backend = backendFor(ctx);
  try {
    const { data, error, response } = await backend.api.GET('/api/v1/auth/me');
    if (response.ok && data) return { me: data, error: null };
    return {
      me: null,
      error: {
        status: response.status,
        error: (error as { error?: string })?.error ?? 'unauthenticated',
        message: '',
        fields: {},
      },
    };
  } catch {
    return {
      me: null,
      error: { status: 503, error: 'unavailable', message: '', fields: {} },
    };
  }
}

/** Redirect target after login: the `next` query param, or `/verwaltung`. */
export function loginRedirect(url: URL): string {
  const next = url.searchParams.get('next');
  // Only allow same-origin relative paths to prevent open redirects.
  if (next?.startsWith('/') && !next.startsWith('//')) return next;
  return '/verwaltung';
}
