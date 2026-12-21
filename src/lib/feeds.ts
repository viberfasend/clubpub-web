// Feed import: mapping presets, form ↔ API conversion, German labels.
// Spec: §5.16; backend §5.15.2, §5.15.3, §5.15.6
import type {
  FeedEventDraft, FeedItem, FeedKind, FeedMapping, FeedNoteDraft, FeedSelector, FeedSourceInput,
} from './api/extra';

export const PREVIEW_LIMIT = 10;
/** The backend fetches for up to 10 s during a preview (backend §5.15.4). */
export const PREVIEW_TIMEOUT_MS = 15_000;

export const SOURCE_STATUS: Record<string, string> = {
  pending: 'In Einrichtung', active: 'Aktiv', paused: 'Pausiert', error: 'Fehler',
};
export const ITEM_STATUS: Record<string, string> = {
  pending: 'Zu prüfen', approved: 'Freigegeben', published: 'Veröffentlicht', ignored: 'Ignoriert', failed: 'Fehlgeschlagen',
};
export const KIND: Record<string, string> = { event: 'Termin', note: 'Mitteilung', review: 'Einzeln entscheiden' };
export const POLICY: Record<string, string> = {
  review: 'Erst nach meiner Freigabe', automatic: 'Automatisch, wenn eindeutig und vollständig',
};
export const INTERVALS: [number, string][] = [
  [300, 'alle 5 Minuten'], [900, 'alle 15 Minuten'], [3600, 'jede Stunde'],
  [21600, 'alle 6 Stunden'], [86400, 'einmal am Tag'],
];
export const intervalLabel = (s: number) =>
  INTERVALS.find(([v]) => v === s)?.[1] ?? `alle ${Math.round(s / 60)} Minuten`;

const FIELD_LABELS: Record<string, string> = {
  name: 'Name', description: 'Beschreibung', category: 'Kategorie', start_local: 'Beginn', end_local: 'Ende',
  timezone: 'Zeitzone', location_name: 'Ortsname', 'address.postal_code': 'PLZ', location: 'Koordinaten',
  content: 'Text', draft: 'Entwurf', categories: 'Kategorien', identity: 'Kennung', kind: 'Art',
};
export const fieldLabel = (field: string) => FIELD_LABELS[field] ?? 'Eintrag';

// ---- Mapping (backend §5.15.2) ----

const EVENT_NS = 'http://purl.org/rss/1.0/modules/event/';
const element = (name: string): FeedSelector[] => [{ namespace: EVENT_NS, name }];

/** Where the event start comes from. Presets are only applied when chosen. */
export type EventFields = 'none' | 'module' | 'published' | 'custom';
const PRESETS: Record<Exclude<EventFields, 'custom'>, Record<string, unknown>> = {
  none: {},
  module: { start: element('startdate'), end: element('enddate'), location_name: element('location') },
  published: { start: [{ field: 'published' }] },
};

/** The mapping without the empty lists the backend fills in. */
function compact(event: Record<string, unknown> = {}): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(event).filter(([, v]) => v != null && !(Array.isArray(v) && v.length === 0)),
  );
}

/** Key-order independent JSON, to compare mappings. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v);
}

export function mappingToForm(mapping: FeedMapping): Record<string, string> {
  const event = compact(mapping.event);
  const preset = (Object.keys(PRESETS) as (keyof typeof PRESETS)[])
    .find((k) => canonical(PRESETS[k]) === canonical(event));
  return {
    event_fields: preset ?? 'custom',
    event_mapping: preset ? '' : JSON.stringify(event, null, 2),
    categories_event: (mapping.categories?.event ?? []).join('\n'),
    categories_note: (mapping.categories?.note ?? []).join('\n'),
  };
}

const lines = (text: string) => [...new Set(text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))];

/** Builds the mapping; `null` if the own mapping is not a JSON object. */
export function formToMapping(values: Record<string, string>): FeedMapping | null {
  let event: Record<string, unknown>;
  if (values.event_fields === 'custom') {
    try {
      const parsed: unknown = JSON.parse(values.event_mapping ?? '');
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      event = parsed as Record<string, unknown>;
    } catch {
      return null;
    }
  } else {
    const key = (values.event_fields || 'none') as keyof typeof PRESETS;
    if (!Object.hasOwn(PRESETS, key)) return null;
    event = PRESETS[key];
  }
  return {
    version: 1,
    event,
    categories: { event: lines(values.categories_event ?? ''), note: lines(values.categories_note ?? '') },
  };
}

/** Whether the event start is read from a publication date (backend §5.15.2). */
export function startsAtPublication(mapping: FeedMapping): boolean {
  const start = mapping.event?.start;
  if (!Array.isArray(start)) return false;
  return (start as FeedSelector[]).some((s) =>
    'field' in s
      ? s.field === 'published' || s.field === 'updated'
      : (s.namespace === 'http://purl.org/dc/elements/1.1/' && s.name === 'date') ||
        (s.namespace === 'http://purl.org/dc/terms/' && ['date', 'issued', 'created', 'modified'].includes(s.name)) ||
        (s.namespace === 'http://www.w3.org/2005/Atom' && ['published', 'updated'].includes(s.name)));
}

/** The source form as API input; `null` mapping is reported by the caller. */
export function sourceInput(
  values: Record<string, string>, mapping: FeedMapping, termsVersion: string | undefined,
): FeedSourceInput {
  return {
    url: (values.url ?? '').trim(),
    default_kind: values.default_kind ?? '',
    publish_policy: values.publish_policy ?? '',
    poll_interval_seconds: Number(values.poll_interval_seconds) || 0,
    mapping,
    ...(termsVersion ? { terms_version: termsVersion } : {}),
  };
}

// ---- Drafts (backend §5.15.3) ----

const asKind = (k?: string | null): FeedKind | undefined => (k === 'event' || k === 'note' ? k : undefined);

/** Kind to edit: fixed by the published object, else the user's choice, else the backend's. */
export function draftKind(item: FeedItem, chosen?: string | null): FeedKind | undefined {
  return asKind(item.object_type) ?? asKind(chosen) ?? asKind(item.reviewed_kind) ?? asKind(item.suggested_kind);
}

/** Form values of a draft; fields the draft lacks are prefilled from the item. */
export function draftValues(item: FeedItem, zone: string): Record<string, string> {
  const e = item.event;
  const text = item.content.trim();
  // Same composition as the backend: title, blank line, text (backend §5.15.3).
  const note = !text ? item.title : text.startsWith(item.title) ? text : `${item.title}\n\n${text}`;
  return {
    name: e ? e.name ?? '' : item.title,
    description: e ? e.description ?? '' : item.content,
    category: e?.category ?? '',
    all_day: e?.all_day ? 'true' : '',
    start_date: e?.start_local?.slice(0, 10) ?? '',
    start_time: e?.start_local?.slice(11, 16) ?? '',
    end_date: e?.end_local?.slice(0, 10) ?? '',
    end_time: e?.end_local?.slice(11, 16) ?? '',
    timezone: e?.timezone ?? zone,
    location_name: e?.location_name ?? '',
    'address.street': e?.street ?? '',
    'address.postal_code': e?.postal_code ?? '',
    'address.locality': e?.locality ?? '',
    'location.lat': e?.lat?.toString() ?? '',
    'location.lon': e?.lon?.toString() ?? '',
    content: item.note?.content ?? note,
  };
}

/** Date and time inputs → API local time. A missing time stays visible to the backend's check. */
function local(date: string | null, time: string | null, allDay: boolean): string | null {
  if (!date) return null;
  return allDay ? date : `${date}T${time ?? ''}`;
}

export function eventDraft(values: Record<string, string>, zone: string): FeedEventDraft {
  const str = (k: string) => values[k]?.trim() || null;
  // "49,23" is how Germans write it; anything unreadable must not become 0.
  const num = (k: string) => {
    const n = Number(str(k)?.replace(',', '.') ?? NaN);
    return Number.isFinite(n) ? n : null;
  };
  const allDay = values.all_day === 'true';
  return {
    name: str('name'),
    description: str('description'),
    category: str('category'),
    all_day: allDay,
    start_local: local(str('start_date'), str('start_time'), allDay),
    end_local: local(str('end_date'), str('end_time'), allDay),
    timezone: str('timezone') ?? zone,
    location_name: str('location_name'),
    street: str('address.street'),
    postal_code: str('address.postal_code'),
    locality: str('address.locality'),
    lat: num('location.lat'),
    lon: num('location.lon'),
  };
}

export const noteDraft = (values: Record<string, string>): FeedNoteDraft => ({
  content: (values.content ?? '').replace(/\r\n/g, '\n').trim(),
});

/** The text fields of a form, without `_action`. */
export function formValues(form: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [k, v] of form) if (typeof v === 'string' && k !== '_action') values[k] = v;
  return values;
}
