// Spec: §7.4 (UI-AC03)
import { describe, expect, it } from 'vitest';
import { ERROR_MESSAGES, FIELD_MESSAGES, errorMessage, fieldMessage, fieldMessages } from './errors';

// Copied from backend spec §5.10.6. When the backend adds a code, add it here
// and to the map.
const BACKEND_ERROR_CODES = [
  'malformed_json', 'unknown_field', 'invalid_parameter',
  'unauthenticated', 'invalid_credentials',
  'forbidden', 'csrf_failed', 'registration_closed', 'club_suspended', 'email_not_verified',
  'not_found', 'inbox_item_not_found', 'reply_not_allowed', 'invalid_state', 'gone', 'payload_too_large',
  'validation_failed', 'invalid_token', 'token_expired',
  'rate_limited', 'pending_limit_reached', 'internal',
];
const BACKEND_FIELD_CODES = [
  'required', 'too_short', 'too_long', 'invalid_format', 'invalid_choice',
  'slug_reserved', 'slug_taken', 'outside_region', 'end_before_start', 'start_in_past',
  'too_long_duration', 'invalid_local_time', 'invalid_timezone',
  'password_too_short', 'password_too_long', 'password_blocked',
  'must_be_https', 'must_be_true', 'incomplete_location', 'outdated',
  'invalid_feed_url', 'unsupported_feed_format', 'invalid_mapping', 'incomplete_draft', 'stale_draft',
  'feed_fetch_failed', 'feed_parse_failed', 'feed_too_large', 'ai_not_enabled',
  // Item `validation_errors`, backend §5.15.3.
  'conflicting_values', 'conflicting_rules', 'structured_conflict', 'identity_conflict', 'ambiguous_local_time',
];

describe('UI-AC03 every backend error and field code has a German message', () => {
  it.each(BACKEND_ERROR_CODES)('error %s', (code) => {
    expect(ERROR_MESSAGES[code]).toBeTruthy();
  });

  it.each(BACKEND_FIELD_CODES)('field %s', (code) => {
    expect(FIELD_MESSAGES[code]).toBeTruthy();
  });

  it('has no messages for codes the backend does not know', () => {
    expect(Object.keys(ERROR_MESSAGES).sort()).toEqual([...BACKEND_ERROR_CODES, 'unavailable'].sort());
    expect(Object.keys(FIELD_MESSAGES).sort()).toEqual([...BACKEND_FIELD_CODES].sort());
  });

  it('falls back to a generic message for unknown codes', () => {
    expect(errorMessage({ error: 'brand_new' })).toMatch(/nicht geklappt/);
    expect(fieldMessage('brand_new')).toMatch(/prüfe/);
  });

  it('names the wait time for rate limits', () => {
    expect(errorMessage({ error: 'rate_limited', retryAfter: 900 })).toMatch(/in 15 Minuten\.$/);
    expect(errorMessage({ error: 'rate_limited', retryAfter: 1 })).toMatch(/in einer Sekunde\.$/);
  });

  it('maps dotted field names', () => {
    expect(fieldMessages({ fields: { 'address.postal_code': 'invalid_format' } })).toEqual({
      'address.postal_code': 'Das Format stimmt nicht.',
    });
  });
});
