// What every /verwaltung/feeds page does first, and API calls as values.
// Spec: §5.16, §5.11
import type { AstroGlobal } from 'astro';
import { toApiError, unavailableError, type Api, type ApiError } from './api';
import { formToMapping, formValues, sourceInput } from './feeds';
import { resolveSession } from './auth';
import { api, siteData } from './load';

/**
 * Session guard and instance data. A `Response` is the redirect to the login;
 * `error` is a 404 when the instance has no feed import.
 */
export async function feedPage(astro: AstroGlobal) {
  const session = await resolveSession(astro);
  if (!session.me) {
    const next = encodeURIComponent(astro.url.pathname + astro.url.search);
    return astro.redirect(`/anmelden?next=${next}`, 303);
  }
  const client = api(astro);
  const site = await siteData(client);
  const disabled: ApiError = { status: 404, error: 'not_found', message: '', fields: {} };
  const error = site.error ?? (site.instance?.feeds?.enabled ? undefined : disabled);
  return { client, site, error };
}

/** Runs a changing call. `error` is unset on success, also for `204`. */
export async function attempt<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<{ data?: T; error?: ApiError }> {
  try {
    const { data, error, response } = await call;
    return response.ok ? { data } : { error: toApiError(response, error) };
  } catch (e) {
    return { error: unavailableError(e) };
  }
}

/** Current terms version; `undefined` if the instance has none (404). */
export async function termsVersion(client: Api): Promise<{ terms?: string; error?: ApiError }> {
  const { data, error } = await attempt(client.GET('/api/v1/terms'));
  return error && error.status !== 404 ? { error } : { terms: data?.version };
}

/**
 * Reads the source form. Reports what the backend cannot see: an unreadable
 * own mapping and missing acceptance of the terms.
 */
export function readSourceForm(form: FormData, askTerms: boolean) {
  const values = formValues(form);
  const mapping = formToMapping(values);
  const fields: Record<string, string> = {};
  if (!mapping) fields.mapping = 'invalid_mapping';
  if (askTerms && values.terms_accepted !== 'true') fields.terms_version = 'must_be_true';
  if (!mapping || Object.keys(fields).length > 0) {
    const error: ApiError = { status: 422, error: 'validation_failed', message: '', fields };
    return { values, error };
  }
  return { values, input: sourceInput(values, mapping, values.terms_version) };
}
