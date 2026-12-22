import { describe, expect, it } from 'vitest';
import { registrationBlocked } from './registration';

describe('UI-AC40 registration kill switch and the email confirmation page', () => {
  it('UI-AC40 keeps the confirmation page reachable when registration is disabled', () => {
    expect(registrationBlocked('/registrieren/bestaetigen', false)).toBe(false);
    expect(registrationBlocked('/registrieren/bestaetigen/', false)).toBe(false);
  });

  it('UI-AC40 keeps every other registration route blocked', () => {
    for (const path of ['/registrieren', '/registrieren/', '/registrieren/danke', '/registrieren/bestaetigen/x', '/registrieren/bestaetigenx']) {
      expect(registrationBlocked(path, false), path).toBe(true);
    }
  });

  it('UI-AC40 blocks nothing when registration is enabled, and no other routes', () => {
    expect(registrationBlocked('/registrieren', true)).toBe(false);
    expect(registrationBlocked('/anmelden', false)).toBe(false);
  });
});
