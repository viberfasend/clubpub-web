import { describe, expect, it } from 'vitest';
import { normalizeDomain } from './domain';

// UI-AC39: the check before the confirmation mirrors backend §5.10.5.
describe('normalizeDomain', () => {
  it('UI-AC39 lower-cases a plain host name', () => {
    expect(normalizeDomain('  Spam.Example ')).toBe('spam.example');
    expect(normalizeDomain('xn--mller-kva.de')).toBe('xn--mller-kva.de');
  });

  it.each(['', 'https://spam.example', 'spam.example/x', 'spam.example:443', 'a@spam.example', 'spam example', 'müller.de'])(
    'UI-AC39 refuses %j',
    (input) => expect(normalizeDomain(input)).toBeNull(),
  );
});
