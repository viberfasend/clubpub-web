// Types the backend's OpenAPI document does not provide yet (spec §2.4,
// TEMPORARY: delete once the backend serves the generated OpenAPI document (UQ-04).
// UQ-04). The public read endpoints are routed by the backend but missing
// from `openapi.json`, and request bodies are untyped there. Shapes follow
// backend spec §5.9.1, §5.10.3 and §5.10.5. Remove entries as the backend
// document gains them.
import type { components } from './schema';

type Schemas = components['schemas'];

/** `Page<T>` of backend §5.10.1. */
export interface Page<T> {
  items: T[];
  page: number;
  per_page: number;
  total: number;
}

/** API error body (backend §5.10.1). */
export interface ErrorBody {
  error: string;
  message: string;
  fields?: Record<string, string>;
}

/** Filter parameters of backend §5.9.1 (without `limit`) plus search. */
export interface ListQuery {
  category?: string;
  place?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  per_page?: number;
}

type Json<T> = { headers: { [name: string]: unknown }; content: { 'application/json': T } };

interface Get<Query, Path, Ok> {
  parameters: { query?: Query; header?: never; cookie?: never } & ([Path] extends [never]
    ? { path?: never }
    : { path: Path });
  requestBody?: never;
  responses: {
    200: Json<Ok>;
    400: Json<ErrorBody>;
    403: Json<ErrorBody>;
    404: Json<ErrorBody>;
    410: Json<ErrorBody>;
  };
}

interface PathItem<Op> {
  parameters: { query?: never; header?: never; path?: never; cookie?: never };
  get: Op;
  put?: never;
  post?: never;
  delete?: never;
  options?: never;
  head?: never;
  patch?: never;
  trace?: never;
}

type Slug = { slug: string };
type Uuid = { uuid: string };

export interface ExtraPaths {
  '/api/v1/clubs': PathItem<Get<Omit<ListQuery, 'from' | 'to'>, never, Page<Schemas['ClubPublic']>>>;
  '/api/v1/clubs/{slug}': PathItem<Get<never, Slug, Schemas['ClubPublic']>>;
  '/api/v1/clubs/{slug}/events': PathItem<Get<ListQuery, Slug, Page<Schemas['EventPublic']>>>;
  '/api/v1/clubs/{slug}/notes': PathItem<Get<Pick<ListQuery, 'page' | 'per_page'>, Slug, Page<Schemas['NotePublic']>>>;
  '/api/v1/events': PathItem<Get<ListQuery, never, Page<Schemas['EventPublic']>>>;
  '/api/v1/events/{uuid}': PathItem<Get<never, Uuid, Schemas['EventPublic']>>;
  '/api/v1/notes/{uuid}': PathItem<Get<never, Uuid, Schemas['NotePublic']>>;
}

/** `EventInput` (backend §5.10.5); `PATCH` takes the same fields, all optional. */
export interface EventInput {
  name: string;
  description?: string | null;
  category?: string | null;
  all_day?: boolean;
  start_local: string;
  end_local?: string | null;
  timezone?: string | null;
  location_name?: string | null;
  address?: Schemas['Address'] | null;
  location?: Schemas['Location'] | null;
}

export type EventPatch = Partial<EventInput> & { status?: 'scheduled' | 'postponed' };

/** `ClubPatch` (backend §5.10.5), all optional. */
export interface ClubPatch {
  name?: string;
  summary?: string;
  category?: string;
  legal_form?: 'registered' | 'unregistered';
  register_nr?: string | null;
  register_court?: string | null;
  website?: string | null;
  address?: Schemas['Address'];
  location?: Schemas['Location'] | null;
  discoverable?: boolean;
}
