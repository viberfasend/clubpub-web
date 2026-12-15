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
