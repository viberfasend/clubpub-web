// The process configuration, from `astro:env` (validated at start).
// Spec: §3 Configuration and local development
import { getSecret } from 'astro:env/server';
import { parseConfig, type Config } from './config';

let cached: Config | undefined;

export function config(): Config {
  cached ??= parseConfig(
    {
      BACKEND_URL: getSecret('BACKEND_URL'),
      PUBLIC_ORIGIN: getSecret('PUBLIC_ORIGIN'),
      SOURCE_URL: getSecret('SOURCE_URL'),
      BACKEND_TIMEOUT_MS: getSecret('BACKEND_TIMEOUT_MS')?.toString(),
      DEMO_MODE: getSecret('DEMO_MODE'),
      REGISTRATION_ENABLED: getSecret('REGISTRATION_ENABLED'),
    },
    import.meta.env.PROD,
  );
  return cached;
}
