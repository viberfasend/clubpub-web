// Spec: §2.1 Backend client (UI-AC01, UI-AC02)
import { describe, expect, it } from 'vitest';
import { createBackend, forwardedFor, toApiError, type RequestContext } from './client';

const ORIGIN = 'https://vereine.example';
const BACKEND = 'http://backend:8080';

/** A backend client whose fetch records requests and answers with `reply`. */
function recording(ctx: Partial<RequestContext> = {}, reply: () => Response = () => Response.json({})) {
  const requests: Request[] = [];
  const backend = createBackend(
    { cookie: null, forwardedFor: null, peer: null, ...ctx },
    {
      backendUrl: BACKEND,
      publicOrigin: ORIGIN,
      timeoutMs: 1000,
      fetch: async (input) => {
        requests.push(input as Request);
        return reply();
      },
    },
  );
  return { backend, requests };
}

describe('UI-AC01 non-GET requests carry Origin and a JSON content type', () => {
  it('POST with a body', async () => {
    const { backend, requests } = recording();
    await backend.api.POST('/api/v1/auth/login', { body: { email: 'a@b.c', password: 'x' } });
    const r = requests[0]!;
    expect(r.url).toBe(`${BACKEND}/api/v1/auth/login`);
    expect(r.headers.get('origin')).toBe(ORIGIN);
    expect(r.headers.get('content-type')).toBe('application/json');
    expect(await r.text()).toBe('{"email":"a@b.c","password":"x"}');
  });

  it('body-less POST and DELETE', async () => {
    const { backend, requests } = recording({}, () => new Response(null, { status: 204 }));
    await backend.api.POST('/api/v1/auth/logout');
    await backend.api.DELETE('/api/v1/me/notes/{uuid}', { params: { path: { uuid: 'u1' } } });
    for (const r of requests) {
      expect(r.headers.get('origin')).toBe(ORIGIN);
      expect(r.headers.get('content-type')).toBe('application/json');
    }
    expect(requests.map((r) => r.method)).toEqual(['POST', 'DELETE']);
  });

  it('PATCH uses application/merge-patch+json', async () => {
    const { backend, requests } = recording();
    await backend.api.PATCH('/api/v1/me/club', { body: { name: 'Neu' } });
    expect(requests[0]!.headers.get('content-type')).toBe('application/merge-patch+json');
    expect(requests[0]!.headers.get('origin')).toBe(ORIGIN);
  });

  it('GET sends neither Origin nor Content-Type, but Accept: application/json', async () => {
    const { backend, requests } = recording();
    await backend.api.GET('/api/v1/instance');
    const r = requests[0]!;
    expect(r.headers.get('origin')).toBeNull();
    expect(r.headers.get('content-type')).toBeNull();
    expect(r.headers.get('accept')).toBe('application/json');
  });

  it('raw requests follow the same rules', async () => {
    const { backend, requests } = recording();
    await backend.raw('/e/u1', { headers: { accept: 'application/activity+json' } });
    await backend.raw('/api/v1/me/events/u1/cancel', { method: 'POST' });
    expect(requests[0]!.headers.get('accept')).toBe('application/activity+json');
    expect(requests[0]!.headers.get('origin')).toBeNull();
    expect(requests[1]!.headers.get('origin')).toBe(ORIGIN);
    expect(requests[1]!.headers.get('content-type')).toBe('application/json');
  });

  it('does not follow backend redirects', async () => {
    const { backend, requests } = recording();
    await backend.raw('/v/club');
    expect(requests[0]!.redirect).toBe('manual');
  });
});

describe('UI-AC02 cookies are relayed and X-Forwarded-For is extended', () => {
  it('forwards the browser Cookie header unchanged', async () => {
    const cookie = '__Host-session=abc; other=1';
    const { backend, requests } = recording({ cookie });
    await backend.api.GET('/api/v1/auth/me');
    expect(requests[0]!.headers.get('cookie')).toBe(cookie);
  });

  it('sends no Cookie header for anonymous visitors', async () => {
    const { backend, requests } = recording();
    await backend.api.GET('/api/v1/instance');
    expect(requests[0]!.headers.get('cookie')).toBeNull();
  });

  it('relays every Set-Cookie of the backend unchanged and in order', async () => {
    const a = '__Host-session=new; HttpOnly; Secure; SameSite=Lax; Path=/';
    const b = 'x=1; Path=/';
    const { backend } = recording({}, () => {
      const h = new Headers();
      h.append('set-cookie', a);
      h.append('set-cookie', b);
      return new Response('{}', { status: 200, headers: h });
    });
    await backend.api.POST('/api/v1/auth/login', { body: { email: 'a@b.c', password: 'x' } });
    const out = new Headers();
    backend.relayCookies(out);
    expect(out.getSetCookie()).toEqual([a, b]);
  });

  it('appends the peer to X-Forwarded-For', async () => {
    const { backend, requests } = recording({ forwardedFor: '203.0.113.7', peer: '10.0.0.2' });
    await backend.api.GET('/api/v1/instance');
    expect(requests[0]!.headers.get('x-forwarded-for')).toBe('203.0.113.7, 10.0.0.2');
  });

  it('uses the peer alone without an incoming header', () => {
    expect(forwardedFor(null, '198.51.100.1')).toBe('198.51.100.1');
    expect(forwardedFor(' 203.0.113.7 ', null)).toBe('203.0.113.7');
    expect(forwardedFor(null, null)).toBeNull();
  });
});

describe('toApiError', () => {
  it('reads code, message, fields and Retry-After', () => {
    const res = new Response(null, { status: 429, headers: { 'retry-after': '900' } });
    expect(
      toApiError(res, { error: 'rate_limited', message: 'slow down', fields: { email: 'x', n: 1 } }),
    ).toEqual({ status: 429, error: 'rate_limited', message: 'slow down', fields: { email: 'x' }, retryAfter: 900 });
  });

  it('copes with a non-JSON body', () => {
    const e = toApiError(new Response(null, { status: 502, statusText: 'Bad Gateway' }), undefined);
    expect(e).toMatchObject({ status: 502, error: 'internal', fields: {} });
  });
});
