// Runtime configuration from the environment.
// Spec: §3 Configuration and local development

export interface Config {
  /** Backend base URL as seen from the UI server, without trailing slash. */
  backendUrl: string;
  /** Public origin, equal to the backend's `[web] base_url`. */
  publicOrigin: string;
  /** Link to the source code (AGPL, backend ADR 0003); may be empty in dev. */
  sourceUrl: string;
  /** Timeout per backend call in milliseconds. */
  backendTimeoutMs: number;
  /** Demo instance with fictional data (spec §7.10). */
  demo: boolean;
  /**
   * Whether the registration pages (/registrieren…) are enabled.
   * When false, the registration routes return 404 and no backend call is made
   * (except the email confirmation page, spec §5.10).
   * Independent of the backend's `[instance] registration_open` — this is a
   * UI-level kill switch (spec §3, §5.10).
   */
  registrationEnabled: boolean;
}

export class ConfigError extends Error {}

type Env = Record<string, string | undefined>;

function parseOrigin(name: string, value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError(`${name} is not a URL: ${value}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ConfigError(`${name} must use http or https: ${value}`);
  }
  return url;
}

/** Parses and validates the configuration. Throws `ConfigError`. */
export function parseConfig(env: Env, production: boolean): Config {
  const backend = parseOrigin('BACKEND_URL', env.BACKEND_URL || 'http://127.0.0.1:8088');

  if (!env.PUBLIC_ORIGIN) {
    throw new ConfigError('PUBLIC_ORIGIN is required (equal to the backend [web] base_url)');
  }
  const pub = parseOrigin('PUBLIC_ORIGIN', env.PUBLIC_ORIGIN);
  // Backend §5.7.2: base_url is scheme://domain only. The Origin header we
  // send must match it exactly.
  if (pub.origin !== env.PUBLIC_ORIGIN.replace(/\/$/, '') || pub.pathname !== '/') {
    throw new ConfigError(
      `PUBLIC_ORIGIN must be scheme://host[:port] without path: ${env.PUBLIC_ORIGIN}`,
    );
  }

  const sourceUrl = env.SOURCE_URL ?? '';
  if (production && !sourceUrl) {
    throw new ConfigError('SOURCE_URL is required in production (AGPL source link)');
  }
  if (sourceUrl) parseOrigin('SOURCE_URL', sourceUrl);

  const timeout = Number(env.BACKEND_TIMEOUT_MS ?? '5000');
  if (!Number.isInteger(timeout) || timeout <= 0) {
    throw new ConfigError(`BACKEND_TIMEOUT_MS must be a positive integer: ${env.BACKEND_TIMEOUT_MS}`);
  }

  const demoRaw = (env.DEMO_MODE ?? '').trim().toLowerCase();
  if (!['', 'true', '1', 'false', '0'].includes(demoRaw)) {
    throw new ConfigError(`DEMO_MODE must be true or false: ${env.DEMO_MODE}`);
  }

  const regRaw = (env.REGISTRATION_ENABLED ?? '').trim().toLowerCase();
  if (!['', 'true', '1', 'false', '0'].includes(regRaw)) {
    throw new ConfigError(`REGISTRATION_ENABLED must be true or false: ${env.REGISTRATION_ENABLED}`);
  }

  return {
    demo: demoRaw === 'true' || demoRaw === '1',
    backendUrl: backend.origin + backend.pathname.replace(/\/$/, ''),
    publicOrigin: pub.origin,
    sourceUrl,
    backendTimeoutMs: timeout,
    // Default: enabled. Set REGISTRATION_ENABLED=false to disable all
    // /registrieren routes at the UI level (404, no backend call).
    registrationEnabled: regRaw !== 'false' && regRaw !== '0',
  };
}
