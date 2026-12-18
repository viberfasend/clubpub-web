// Spec: §3 Configuration
import { describe, expect, it } from 'vitest';
import { ConfigError, parseConfig } from './config';

describe('parseConfig', () => {
  it('applies defaults', () => {
    expect(parseConfig({ PUBLIC_ORIGIN: 'http://localhost' }, false)).toEqual({
      backendUrl: 'http://127.0.0.1:8088',
      publicOrigin: 'http://localhost',
      sourceUrl: '',
      backendTimeoutMs: 5000,
      demo: false,
      registrationEnabled: true,
    });
  });

  it('requires PUBLIC_ORIGIN without a path', () => {
    expect(() => parseConfig({}, false)).toThrow(ConfigError);
    expect(() => parseConfig({ PUBLIC_ORIGIN: 'https://x.example/ui' }, false)).toThrow(ConfigError);
    expect(parseConfig({ PUBLIC_ORIGIN: 'https://x.example/' }, false).publicOrigin).toBe('https://x.example');
  });

  it('requires SOURCE_URL in production', () => {
    expect(() => parseConfig({ PUBLIC_ORIGIN: 'https://x.example' }, true)).toThrow(/SOURCE_URL/);
  });

  it('rejects a bad timeout', () => {
    expect(() => parseConfig({ PUBLIC_ORIGIN: 'https://x.example', BACKEND_TIMEOUT_MS: '0' }, false)).toThrow(ConfigError);
  });
});

describe('UI-AC29 DEMO_MODE', () => {
  const base = { PUBLIC_ORIGIN: 'https://x.example' };
  it('is off by default', () => expect(parseConfig(base, false).demo).toBe(false));
  it.each(['true', '1', 'TRUE'])('%s turns it on', (v) => expect(parseConfig({ ...base, DEMO_MODE: v }, false).demo).toBe(true));
  it.each(['false', '0', ''])('%j leaves it off', (v) => expect(parseConfig({ ...base, DEMO_MODE: v }, false).demo).toBe(false));
  it('rejects anything else', () => expect(() => parseConfig({ ...base, DEMO_MODE: 'yes please' }, false)).toThrow(ConfigError));
});

describe('REGISTRATION_ENABLED', () => {
  const base = { PUBLIC_ORIGIN: 'https://x.example' };
  it('is on by default', () => expect(parseConfig(base, false).registrationEnabled).toBe(true));
  it.each(['true', '1', 'TRUE', ''])('%j keeps it on', (v) =>
    expect(parseConfig({ ...base, REGISTRATION_ENABLED: v }, false).registrationEnabled).toBe(true));
  it.each(['false', '0', 'FALSE'])('%j turns it off', (v) =>
    expect(parseConfig({ ...base, REGISTRATION_ENABLED: v }, false).registrationEnabled).toBe(false));
  it('rejects anything else', () =>
    expect(() => parseConfig({ ...base, REGISTRATION_ENABLED: 'yes please' }, false)).toThrow(ConfigError));
});
