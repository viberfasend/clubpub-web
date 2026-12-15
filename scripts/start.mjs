// Validates the environment, then starts the built server. Used by
// `npm start` and the container image. Spec: §3, UQ-08 (UI-AC31)
import { ConfigError, parseConfig } from '../src/lib/config.ts';

try {
  parseConfig(process.env, process.env.NODE_ENV !== 'development');
} catch (e) {
  if (!(e instanceof ConfigError)) throw e;
  console.error(`clubpub-web: invalid configuration: ${e.message}`);
  process.exit(1);
}
process.env.HOST ??= '127.0.0.1';
await import('../dist/server/entry.mjs');
