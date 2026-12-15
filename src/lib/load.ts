// Page-level data loading: backend results as values, errors normalised.
// Spec: §2.1, §5.12
import type { AstroGlobal } from 'astro';
import { regionTheme } from './region';
import { backendFor, toApiError, unavailableError, type Api, type ApiError } from './api';

export type Loaded<T> = { data: T; error?: never } | { data?: never; error: ApiError };

export async function load<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<Loaded<T>> {
  try {
    const { data, error, response } = await call;
    if (response.ok && data !== undefined) return { data };
    return { error: toApiError(response, error) };
  } catch (e) {
    return { error: unavailableError(e) };
  }
}

export function api(astro: Pick<AstroGlobal, 'request' | 'clientAddress'>): Api {
  return backendFor(astro).api;
}

/** Instance data and category labels, needed by most pages. */
export async function siteData(client: Api) {
  const [instance, categories] = await Promise.all([
    load(client.GET('/api/v1/instance')),
    load(client.GET('/api/v1/categories')),
  ]);
  const labels = Object.fromEntries((categories.data ?? []).map((c) => [c.slug, c.label]));
  return {
    instance: instance.data,
    categories: categories.data ?? [],
    labels,
    zone: instance.data?.timezone ?? 'UTC',
    theme: regionTheme(instance.data?.region),
    error: instance.error ?? categories.error,
  };
}

/** Non-empty filter values from a query string (GET forms submit empty fields). */
export function listQuery(params: URLSearchParams) {
  const q: Record<string, string> = {};
  for (const k of ['category', 'place', 'from', 'to', 'q']) {
    const v = params.get(k)?.trim();
    if (v) q[k] = v;
  }
  const page = Number(params.get('page'));
  return { filter: q, page: Number.isInteger(page) && page > 1 ? page : 1 };
}
