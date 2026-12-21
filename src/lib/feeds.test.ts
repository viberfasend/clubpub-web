// Spec: §5.16 (UI-AC33, UI-AC35), §2.2
import { describe, expect, it } from 'vitest';
import type { FeedItem, FeedMapping } from './api/extra';
import { draftKind, draftValues, eventDraft, formToMapping, mappingToForm, noteDraft, startsAtPublication } from './feeds';

const EV = 'http://purl.org/rss/1.0/modules/event/';
/** As the backend returns it: every list present. */
const stored = (event: Record<string, unknown>, categories = { event: ['Termine'], note: ['News'] }): FeedMapping => ({
  version: 1,
  event: {
    name: [], description: [], start: [], end: [], location_name: [], street: [], postal_code: [],
    locality: [], lat: [], lon: [], ...event,
  },
  categories,
});
const item = (over: Partial<FeedItem> = {}): FeedItem => ({
  id: 'i', source_id: 's', external_id: 'id:1', identity_strong: true, title: 'Sommerfest', content: 'Kaffee und Kuchen',
  content_html: '<p>Kaffee und Kuchen</p>', categories: [], content_hash: 'h', suggested_kind: 'unknown',
  classification_source: 'unknown', status: 'pending', validation_errors: [],
  first_seen_at: '2026-12-21T10:00:00Z', last_seen_at: '2026-12-21T10:00:00Z', ...over,
});

describe('UI-AC33 feed mapping', () => {
  it('recognises the presets in a stored mapping', () => {
    expect(mappingToForm(stored({})).event_fields).toBe('none');
    expect(mappingToForm(stored({ start: [{ field: 'published' }] })).event_fields).toBe('published');
    expect(mappingToForm(stored({
      start: [{ name: 'startdate', namespace: EV }],
      end: [{ namespace: EV, name: 'enddate' }],
      location_name: [{ namespace: EV, name: 'location' }],
    })).event_fields).toBe('module');
  });

  it('keeps an own mapping unchanged through the form', () => {
    const event = {
      start: [{ namespace: 'https://schema.org/', name: 'startDate', attribute: 'content' }],
      status: { from: [{ namespace: 'https://schema.org/', name: 'eventStatus' }], scheduled: [], cancelled: ['abgesagt'], postponed: [] },
    };
    const form = mappingToForm(stored(event));
    expect(form.event_fields).toBe('custom');
    expect(formToMapping(form)).toEqual({ version: 1, event, categories: { event: ['Termine'], note: ['News'] } });
  });

  it('reads one category per line, commas included', () => {
    const m = formToMapping({ event_fields: 'none', categories_event: ' Termine \r\nFeste, Feiern\n\nTermine', categories_note: '' });
    expect(m?.categories).toEqual({ event: ['Termine', 'Feste, Feiern'], note: [] });
  });

  it('rejects an own mapping that is not a JSON object, and unknown presets', () => {
    for (const event_mapping of ['', '{', '[]', 'null', '3']) {
      expect(formToMapping({ event_fields: 'custom', event_mapping })).toBeNull();
    }
    expect(formToMapping({ event_fields: 'constructor' })).toBeNull();
  });

  it('flags a start taken from a publication date', () => {
    expect(startsAtPublication(stored({ start: [{ field: 'updated' }] }))).toBe(true);
    expect(startsAtPublication(stored({ start: [{ namespace: 'http://purl.org/dc/elements/1.1/', name: 'date' }] }))).toBe(true);
    expect(startsAtPublication(stored({ start: [{ namespace: EV, name: 'startdate' }] }))).toBe(false);
    expect(startsAtPublication(stored({}))).toBe(false);
  });
});

describe('UI-AC35 feed drafts', () => {
  it('fixes the kind of a published item and otherwise follows the choice', () => {
    expect(draftKind(item())).toBeUndefined();
    expect(draftKind(item({ suggested_kind: 'note' }))).toBe('note');
    expect(draftKind(item({ suggested_kind: 'note' }), 'event')).toBe('event');
    expect(draftKind(item({ object_type: 'note' }), 'event')).toBe('note');
    expect(draftKind(item(), 'bogus')).toBeUndefined();
  });

  it('prefills from the item without repeating the title', () => {
    const v = draftValues(item(), 'Europe/Berlin');
    expect(v).toMatchObject({ name: 'Sommerfest', description: 'Kaffee und Kuchen', timezone: 'Europe/Berlin', content: 'Sommerfest\n\nKaffee und Kuchen' });
    expect(draftValues(item({ content: 'Sommerfest am See' }), 'UTC').content).toBe('Sommerfest am See');
    expect(draftValues(item({ content: '' }), 'UTC').content).toBe('Sommerfest');
  });

  it('round-trips an event draft, keeping zone, category and coordinates', () => {
    const event = {
      name: 'Fest', description: null, category: 'music', all_day: false, start_local: '2027-06-12T14:00', end_local: null,
      timezone: 'Europe/Paris', location_name: 'Halle', street: null, postal_code: '66111', locality: null, lat: 49.2, lon: 7,
    };
    expect(eventDraft(draftValues(item({ event }), 'Europe/Berlin'), 'Europe/Berlin')).toEqual(event);
  });

  it('sends dates only for all-day events and leaves a missing time to the backend check', () => {
    const base = { start_date: '2027-06-12', start_time: '14:00' };
    expect(eventDraft({ ...base, all_day: 'true' }, 'UTC').start_local).toBe('2027-06-12');
    expect(eventDraft({ start_date: '2027-06-12' }, 'UTC').start_local).toBe('2027-06-12T');
    expect(eventDraft({}, 'UTC').start_local).toBeNull();
  });

  it('reads decimal commas and never turns text into 0', () => {
    expect(eventDraft({ 'location.lat': '49,23', 'location.lon': 'x' }, 'UTC')).toMatchObject({ lat: 49.23, lon: null });
  });

  it('normalises form line breaks in announcements', () => {
    expect(noteDraft({ content: ' a\r\n\r\nb ' })).toEqual({ content: 'a\n\nb' });
  });
});
