// @ts-check
import { defineConfig, envField } from 'astro/config';
import node from '@astrojs/node';
import { loadEnv } from 'vite';

// Backend paths (backend spec §5.2). In production Caddy routes them to the
// backend; in development the Vite proxy does, so browser-side requests stay
// same-origin (spec §3).
const BACKEND_PATHS = [
  '/api',
  '/v',
  '/e',
  '/n',
  '/inbox',
  '/relay',
  '/.well-known',
  '/nodeinfo',
  '/healthz',
  '/map.geojson',
  '/events.ics',
  '/events.rss',
];

// `.env` is not in process.env while the config loads.
const devBackend =
  loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '').BACKEND_URL ??
  'http://127.0.0.1:8088';

// https://astro.build/config
// Spec: §2 Architecture, ADR 0001
export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  env: {
    // Runtime configuration (spec §3). `secret` = read at runtime, not
    // inlined at build time, so one image serves every instance.
    schema: {
      BACKEND_URL: envField.string({ context: 'server', access: 'secret', url: true, default: 'http://127.0.0.1:8088' }),
      // Optional here so builds need no runtime settings; parseConfig requires it (spec §3).
      PUBLIC_ORIGIN: envField.string({ context: 'server', access: 'secret', url: true, optional: true }),
      SOURCE_URL: envField.string({ context: 'server', access: 'secret', url: true, optional: true }),
      DEMO_MODE: envField.string({ context: 'server', access: 'secret', optional: true }),
      REGISTRATION_ENABLED: envField.string({ context: 'server', access: 'secret', optional: true }),
      BACKEND_TIMEOUT_MS: envField.number({ context: 'server', access: 'secret', int: true, gt: 0, default: 5000 }),
    },
    validateSecrets: true,
  },
  security: {
    // Off: behind a TLS-terminating proxy it compares https:// with the
    // plain-http request URL and refuses every form. src/middleware.ts checks
    // the origin against PUBLIC_ORIGIN instead (spec §2.2).
    checkOrigin: false,
    // Do not set allowedDomains: X-Forwarded-Host must not shape request.url
    // (invariant 1 in src/lib/origin.ts).
    // Spec: §7.3. Astro adds hashes for its own scripts and styles.
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "form-action 'self' https:",
        "base-uri 'self'",
        "object-src 'none'",
      ],
    },
  },
  devToolbar: { enabled: false },
  vite: {
    server: {
      proxy: Object.fromEntries(
        BACKEND_PATHS.map((path) => [
          // Match the path itself or a sub-path, not e.g. /vereine for /v.
          `^${path.replace(/\./g, '\\.')}(/|$|\\?)`,
          { target: devBackend, changeOrigin: false },
        ]),
      ),
    },
  },
});
