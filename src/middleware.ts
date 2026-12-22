// Security and caching headers. Spec: §7.3, §7.7
import { defineMiddleware } from 'astro:middleware';
import { resolveSession } from './lib/auth';
import { config } from './lib/env';
import { originAllowed } from './lib/origin';

// UI-level kill switch for the registration section (spec §3, §5.10).
// When REGISTRATION_ENABLED=false, all /registrieren routes return 404
// before any page code or backend call runs.
const REGISTRATION_PREFIX = '/registrieren';

export const onRequest = defineMiddleware(async (ctx, next) => {
  const cfg = config();

  // Spec: §2.2 – cross-site form posts are refused.
  if (!originAllowed(ctx.request, cfg.publicOrigin)) {
    return new Response('Anfrage aus Sicherheitsgründen abgelehnt.', {
      status: 403,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  // Registration kill switch: 404 for all /registrieren paths when disabled.
  if (!cfg.registrationEnabled && ctx.url.pathname.startsWith(REGISTRATION_PREFIX)) {
    return new Response('Not Found', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  // Spec: §5.11 – admin accounts have no club; only the password page of the
  // club area works for them.
  const path = ctx.url.pathname;
  const clubPage = /^\/verwaltung(\/|$)/.test(path) && !/^\/verwaltung\/passwort\/?$/.test(path);
  const toAdmin = clubPage && (await resolveSession(ctx)).me?.is_admin;

  const res = toAdmin ? ctx.redirect('/admin', 303) : await next();
  res.headers.set('Referrer-Policy', 'same-origin');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const session = ctx.request.headers.get('cookie')?.includes('__Host-session=');
  // Spec: §7.7 – a mail-link token in the URL must not end up in a cache.
  const secret = ctx.url.searchParams.has('token');
  const cacheable = ctx.request.method === 'GET' && res.status === 200 && !session && !secret;
  res.headers.set('Cache-Control', cacheable ? 'public, max-age=60' : 'no-store');
  return res;
});
