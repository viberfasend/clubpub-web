// Spec: §2.2 (UI-AC30)
import { describe, expect, it } from 'vitest';
import { originAllowed } from './origin';

const PUBLIC = 'https://vereine.example';
const req = (method: string, headers: Record<string, string>, url = 'http://127.0.0.1:4321/folgen') =>
  new Request(url, { method, headers });

describe('UI-AC30 originAllowed', () => {
  it('allows safe methods', () => expect(originAllowed(req('GET', {}), PUBLIC)).toBe(true));
  it('allows the public origin behind a proxy', () => expect(originAllowed(req('POST', { origin: PUBLIC }), PUBLIC)).toBe(true));
  it('allows the origin the server sees', () =>
    expect(originAllowed(req('POST', { origin: 'http://localhost:4321' }, 'http://localhost:4321/folgen'), PUBLIC)).toBe(true));
  it('refuses other origins', () => {
    expect(originAllowed(req('POST', { origin: 'https://evil.example' }), PUBLIC)).toBe(false);
    expect(originAllowed(req('POST', { origin: 'https://vereine.example.evil.example' }), PUBLIC)).toBe(false);
    expect(originAllowed(req('POST', { origin: 'null' }), PUBLIC)).toBe(false);
  });
  it('without Origin needs Sec-Fetch-Site: same-origin', () => {
    expect(originAllowed(req('POST', {}), PUBLIC)).toBe(false);
    expect(originAllowed(req('POST', { 'sec-fetch-site': 'cross-site' }), PUBLIC)).toBe(false);
    expect(originAllowed(req('POST', { 'sec-fetch-site': 'same-origin' }), PUBLIC)).toBe(true);
  });
});
