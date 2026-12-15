// Container health check: answers without calling the backend.
// Spec: UQ-01, §10 (UI-AC31)
import type { APIRoute } from 'astro';

export const GET: APIRoute = () =>
  new Response('ok', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
