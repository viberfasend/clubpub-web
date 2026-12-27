// Types the backend's OpenAPI document does not provide yet (spec §2.4,
// TEMPORARY: delete once the backend serves the generated OpenAPI document (UQ-04).
// UQ-04). The public read endpoints are routed by the backend but missing
// from `openapi.json`, and request bodies are untyped there. Shapes follow
// backend spec §5.9.1, §5.10.3 and §5.10.5. Remove entries as the backend
// document gains them.
import type { components, paths } from './schema';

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
type Id = { id: string };
type InboxId = { id: number };

/** Path item with a `POST` operation (the admin actions). */
interface PostPathItem<Op> {
  parameters: { query?: never; header?: never; path?: never; cookie?: never };
  get?: never;
  put?: never;
  post: Op;
  delete?: never;
  options?: never;
  head?: never;
  patch?: never;
  trace?: never;
}

/** Error responses the admin endpoints share (backend §5.10.3, §5.10.6). */
interface AdminErrors {
  400: Json<ErrorBody>;
  401: Json<ErrorBody>;
  403: Json<ErrorBody>;
  404: Json<ErrorBody>;
  409: Json<ErrorBody>;
  422: Json<ErrorBody>;
}

interface AdminListOp {
  parameters: { query?: AdminClubsQuery; header?: never; path?: never; cookie?: never };
  requestBody?: never;
  responses: { 200: Json<Page<AdminClub>> } & AdminErrors;
}

interface AdminDetailOp {
  parameters: { query?: never; header?: never; path: Id; cookie?: never };
  requestBody?: never;
  responses: { 200: Json<AdminClub> } & AdminErrors;
}

interface AdminApproveOp {
  parameters: { query?: never; header?: never; path: Id; cookie?: never };
  requestBody?: never;
  responses: { 200: Json<AdminClub> } & AdminErrors;
}

interface AdminRejectOp {
  parameters: { query?: never; header?: never; path: Id; cookie?: never };
  requestBody: { content: { 'application/json': RejectInput } };
  responses: { 200: Json<AdminClub> } & AdminErrors;
}

interface AdminDeleteOp {
  parameters: { query?: never; header?: never; path: Id; cookie?: never };
  requestBody?: never;
  responses: { 204: { headers: { [name: string]: unknown }; content?: never } } & AdminErrors;
}

/** One feed import operation (backend §5.15.6). */
type FeedOp<Ok, Body = never, Path = never, Query = never> = {
  parameters: { header?: never; cookie?: never } & ([Path] extends [never] ? { path?: never } : { path: Path }) &
    ([Query] extends [never] ? { query?: never } : { query?: Query });
  responses: { 200: Ok } & AdminErrors & { 429: Json<ErrorBody> };
} & ([Body] extends [never]
  ? { requestBody?: never }
  : { requestBody: { content: { 'application/json': Body } } });
type NoContent = { headers: { [name: string]: unknown }; content?: never };
interface FeedPathItem {
  parameters: { query?: never; header?: never; path?: never; cookie?: never };
}

export interface ExtraPaths {
  '/api/v1/me/feed-sources': FeedPathItem & {
    get: FeedOp<Json<Page<FeedSource>>, never, never, { page?: number; per_page?: number }>;
    post: FeedOp<Json<FeedSource>, FeedSourceInput>;
  };
  '/api/v1/me/feed-sources/{id}': FeedPathItem & {
    get: FeedOp<Json<FeedSource>, never, Id>;
    patch: FeedOp<Json<FeedSource>, Partial<FeedSourceInput>, Id>;
    delete: FeedOp<NoContent, never, Id>;
  };
  '/api/v1/me/feed-sources/{id}/preview': FeedPathItem & {
    post: FeedOp<Json<FeedItem[]>, { limit?: number }, Id>;
  };
  '/api/v1/me/feed-sources/{id}/activate': FeedPathItem & {
    post: FeedOp<Json<FeedSource>, { existing: string }, Id>;
  };
  '/api/v1/me/feed-sources/{id}/poll': FeedPathItem & {
    post: Omit<FeedOp<never, never, Id>, 'responses'> & {
      responses: { 202: Json<FeedSource> } & AdminErrors & { 429: Json<ErrorBody> };
    };
  };
  '/api/v1/me/feed-items': FeedPathItem & {
    get: FeedOp<Json<Page<FeedItem>>, never, never, FeedItemsQuery>;
  };
  '/api/v1/me/feed-items/{id}': FeedPathItem & {
    get: FeedOp<Json<FeedItem>, never, Id>;
    patch: FeedOp<Json<FeedItem>, FeedItemReview, Id>;
  };
  '/api/v1/me/feed-items/{id}/publish': FeedPathItem & {
    post: FeedOp<Json<FeedItem>, never, Id>;
  };
  '/api/v1/clubs': PathItem<Get<Omit<ListQuery, 'from' | 'to'>, never, Page<Schemas['ClubPublic']>>>;
  '/api/v1/clubs/{slug}': PathItem<Get<never, Slug, Schemas['ClubPublic']>>;
  '/api/v1/clubs/{slug}/events': PathItem<Get<ListQuery, Slug, Page<Schemas['EventPublic']>>>;
  '/api/v1/clubs/{slug}/notes': PathItem<Get<Pick<ListQuery, 'page' | 'per_page'>, Slug, Page<Schemas['NotePublic']>>>;
  '/api/v1/events': PathItem<Get<ListQuery, never, Page<Schemas['EventPublic']>>>;
  '/api/v1/events/{uuid}': PathItem<Get<never, Uuid, Schemas['EventPublic']>>;
  '/api/v1/notes/{uuid}': PathItem<Get<never, Uuid, Schemas['NotePublic']>>;
  '/api/v1/admin/clubs': PathItem<AdminListOp>;
  '/api/v1/admin/clubs/{id}': Omit<PathItem<AdminDetailOp>, 'delete'> & { delete: AdminDeleteOp };
  '/api/v1/admin/clubs/{id}/approve': PostPathItem<AdminApproveOp>;
  '/api/v1/admin/clubs/{id}/reject': PostPathItem<AdminRejectOp>;
  '/api/v1/admin/clubs/{id}/suspend': PostPathItem<AdminRejectOp>;
  '/api/v1/auth/register': {
    parameters: { query?: never; header?: never; path?: never; cookie?: never };
    get?: never;
    put?: never;
    post: {
      parameters: { query?: never; header?: never; path?: never; cookie?: never };
      requestBody: { content: { 'application/json': RegisterInput } };
      responses: {
        201: Json<RegisterOutput>;
        400: Json<ErrorBody>;
        403: Json<ErrorBody>;
        422: Json<ErrorBody>;
        429: Json<ErrorBody>;
      };
    };
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/auth/verify-email': {
    parameters: { query?: never; header?: never; path?: never; cookie?: never };
    get?: never;
    put?: never;
    post: {
      parameters: { query?: never; header?: never; path?: never; cookie?: never };
      requestBody: { content: { 'application/json': VerifyEmailInput } };
      responses: {
        204: { headers: { [name: string]: unknown }; content?: never };
        400: Json<ErrorBody>;
        409: Json<ErrorBody>;
        422: Json<ErrorBody>;
      };
    };
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/auth/password/forgot': {
    parameters: { query?: never; header?: never; path?: never; cookie?: never };
    get?: never;
    put?: never;
    post: {
      parameters: { query?: never; header?: never; path?: never; cookie?: never };
      requestBody: { content: { 'application/json': PasswordForgotInput } };
      responses: {
        // Always 204, also for unknown addresses (no account enumeration).
        204: { headers: { [name: string]: unknown }; content?: never };
        400: Json<ErrorBody>;
        429: Json<ErrorBody>;
      };
    };
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
  '/api/v1/me/inbox/{id}/reply': PostPathItem<{
    parameters: { query?: never; header?: never; path: InboxId; cookie?: never };
    requestBody: { content: { 'application/json': Schemas['NoteInput'] } };
    responses: {
      201: Json<Schemas['NoteOwn']>;
      400: Json<ErrorBody>;
      401: Json<ErrorBody>;
      403: Json<ErrorBody>;
      404: Json<ErrorBody>;
      409: Json<ErrorBody>;
      422: Json<ErrorBody>;
    };
  }>;
  // The document has GET and PATCH; DELETE (club self-deletion, backend §5.11.5) is added here.
  '/api/v1/me/club': Omit<paths['/api/v1/me/club'], 'delete'> & {
    delete: {
      parameters: { query?: never; header?: never; path?: never; cookie?: never };
      requestBody: { content: { 'application/json': ClubDeleteInput } };
      responses: {
        202: { headers: { [name: string]: unknown }; content?: never };
        400: Json<ErrorBody>;
        401: Json<ErrorBody>;
        403: Json<ErrorBody>;
        404: Json<ErrorBody>;
        422: Json<ErrorBody>;
      };
    };
  };
  '/api/v1/auth/password/reset': {
    parameters: { query?: never; header?: never; path?: never; cookie?: never };
    get?: never;
    put?: never;
    post: {
      parameters: { query?: never; header?: never; path?: never; cookie?: never };
      requestBody: { content: { 'application/json': PasswordResetInput } };
      responses: {
        204: { headers: { [name: string]: unknown }; content?: never };
        400: Json<ErrorBody>;
        422: Json<ErrorBody>;
        429: Json<ErrorBody>;
      };
    };
    delete?: never;
    options?: never;
    head?: never;
    patch?: never;
    trace?: never;
  };
}

/** `RegisterAddressInput` (backend §5.10.5): all three fields required. */
export interface RegisterAddressInput {
  street?: string | null;
  postal_code?: string | null;
  locality?: string | null;
}

/** `RegisterLocationInput` (backend §5.10.5): `lat`/`lon`, both or none. */
export interface RegisterLocationInput {
  lat?: number | null;
  lon?: number | null;
}

/** `RegisterInput` (backend §5.10.5). `website_url` is the honeypot and must be empty. */
export interface RegisterInput {
  name?: string | null;
  slug?: string | null;
  legal_form?: string | null;
  register_nr?: string | null;
  register_court?: string | null;
  category?: string | null;
  address?: RegisterAddressInput | null;
  location?: RegisterLocationInput | null;
  website?: string | null;
  email?: string | null;
  password?: string | null;
  declaration_accepted?: boolean | null;
  declaration_version?: string | null;
  terms_version?: string | null;
  website_url?: string | null;
}

/** `RegisterOutput` (backend §5.10.5): always `{status: "pending"}`. */
export interface RegisterOutput {
  status: string;
}

/** `VerifyEmailInput` (backend §5.10.5): `{token}`. */
export interface VerifyEmailInput {
  token: string;
}

/** `PasswordForgotInput` (backend §5.9): `{email}`. The backend always
 *  answers 204, also for unknown addresses (no account enumeration). */
export interface PasswordForgotInput {
  email: string;
}

/** `PasswordResetInput` (backend §5.9): `{token, password}`. */
export interface PasswordResetInput {
  token: string;
  password: string;
}

/** Body of `DELETE /api/v1/me/club` (backend §5.10.3, §5.11.5): the club slug
 *  and the account password, so the deletion is deliberate. `202` on success. */
export interface ClubDeleteInput {
  slug: string;
  password: string;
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

/**
 * `AdminClub` (backend §5.10.5): `ClubOwn` plus `id`, the account fields
 * (email, verification, declaration) and the `flags` of §5.11.1. `email` is
 * absent for deleted clubs (their account is purged).
 */
export type AdminClub = Schemas['ClubOwn'] & {
  id: number;
  email?: string | null;
  email_verified_at?: string | null;
  declaration: string;
  declaration_version: string;
  terms_version: string;
  declared_at?: string | null;
  flags: string[];
};

/** Query of `GET /api/v1/admin/clubs` (backend §5.10.3); absent `status` = all. */
export interface AdminClubsQuery {
  status?: 'pending' | 'active' | 'suspended' | 'rejected' | 'deleted';
  page?: number;
  per_page?: number;
}

/** Body of `POST /api/v1/admin/clubs/{id}/reject` and `/suspend` (backend §5.10.5): required, max 1000. */
export interface RejectInput {
  reason: string;
}

// Feed import (backend §5.15.2, §5.15.6). The document types the responses,
// but not `mapping`, the drafts and the request bodies.

export type FeedKind = 'event' | 'note';

export type FeedSelector = { field: string } | { namespace: string; name: string; attribute?: string };

/** Versioned mapping; `event` stays open because the UI passes own mappings through. */
export interface FeedMapping {
  version: number;
  event?: Record<string, unknown>;
  categories?: { event?: string[]; note?: string[] };
}

export type FeedSource = Omit<Schemas['FeedSourceJson'], 'mapping'> & { mapping: FeedMapping };

export interface FeedSourceInput {
  url: string;
  default_kind: string;
  publish_policy: string;
  mapping: FeedMapping;
  poll_interval_seconds?: number;
  terms_version?: string;
}

/** The event draft is flat, unlike `EventInput`. */
export interface FeedEventDraft {
  name: string | null;
  description: string | null;
  category?: string | null;
  all_day: boolean;
  start_local: string | null;
  end_local: string | null;
  timezone: string;
  location_name: string | null;
  street: string | null;
  postal_code: string | null;
  locality: string | null;
  lat: number | null;
  lon: number | null;
}

export interface FeedNoteDraft {
  content: string;
}

export type FeedItem = Omit<Schemas['FeedItemJson'], 'event' | 'note'> & {
  event?: FeedEventDraft;
  note?: FeedNoteDraft;
};

export interface FeedItemsQuery {
  source_id?: string;
  status?: string;
  page?: number;
  per_page?: number;
}

export interface FeedItemReview {
  decision: 'pending' | 'approved' | 'ignored';
  content_hash?: string;
  reviewed_kind?: FeedKind;
  event?: FeedEventDraft;
  note?: FeedNoteDraft;
}
