import { describe, expect, it } from 'vitest';
import { loginRedirect } from './redirect';

describe('UI-AC38 login redirect target', () => {
  it('sends admins to /admin and everyone else to /verwaltung', () => {
    expect(loginRedirect(null, true)).toBe('/admin');
    expect(loginRedirect(null, false)).toBe('/verwaltung');
    expect(loginRedirect('', false)).toBe('/verwaltung');
  });

  it('follows a path of this site', () => {
    expect(loginRedirect('/verwaltung/profil', false)).toBe('/verwaltung/profil');
    expect(loginRedirect('/admin/vereine?status=pending', true)).toBe('/admin/vereine?status=pending');
  });

  it('ignores anything that leaves this site', () => {
    for (const next of [
      'https://evil.example/',
      'evil.example',
      '//evil.example',
      '/\\evil.example',
      '/\t/evil.example',
      '/\n/evil.example',
      '/.//evil.example',
      'javascript:alert(1)',
    ]) {
      expect(loginRedirect(next, false), JSON.stringify(next)).toBe('/verwaltung');
    }
  });
});
