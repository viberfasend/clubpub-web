// Backend client for one Astro request (pages and endpoints).
// Spec: §2.1 Backend client
import type { APIContext } from 'astro';
import { config } from '../env';
import { createBackend, type Backend } from './client';

export * from './client';
export type * from './extra';

/** A backend client for the browser request behind `ctx`. */
export function backendFor(ctx: Pick<APIContext, 'request' | 'clientAddress'>): Backend {
  const cfg = config();
  let peer: string | null = null;
  try {
    peer = ctx.clientAddress;
  } catch {
    // Not available (e.g. prerendering); the backend then sees the UI server.
  }
  return createBackend(
    {
      cookie: ctx.request.headers.get('cookie'),
      forwardedFor: ctx.request.headers.get('x-forwarded-for'),
      peer,
    },
    { backendUrl: cfg.backendUrl, publicOrigin: cfg.publicOrigin, timeoutMs: cfg.backendTimeoutMs },
  );
}
