// Security and caching headers. Spec: §7.3, §7.7
import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (ctx, next) => {
  const res = await next();
  res.headers.set('Referrer-Policy', 'same-origin');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const session = ctx.request.headers.get('cookie')?.includes('__Host-session=');
  const cacheable = ctx.request.method === 'GET' && res.status === 200 && !session;
  res.headers.set('Cache-Control', cacheable ? 'public, max-age=60' : 'no-store');
  return res;
});
