// German messages for backend error codes and field codes.
// Spec: §7.4; backend §5.10.6
import type { ApiError } from '../api/client';

/** Messages for `error` codes (backend §5.10.6), plus UI-side `unavailable`. */
export const ERROR_MESSAGES: Readonly<Record<string, string>> = {
  malformed_json: 'Die Anfrage konnte nicht gelesen werden.',
  unknown_field: 'Die Anfrage enthielt ein unbekanntes Feld.',
  invalid_parameter: 'Bitte prüfe die markierten Angaben.',
  unauthenticated: 'Bitte melde dich an.',
  invalid_credentials: 'E-Mail-Adresse oder Passwort ist falsch.',
  forbidden: 'Dafür fehlt die Berechtigung.',
  csrf_failed: 'Die Anfrage wurde aus Sicherheitsgründen abgelehnt. Bitte lade die Seite neu und versuche es noch einmal.',
  registration_closed: 'Die Registrierung ist auf dieser Instanz geschlossen.',
  club_suspended: 'Dieser Verein ist vorübergehend gesperrt.',
  email_not_verified: 'Bitte bestätige zuerst deine E-Mail-Adresse.',
  not_found: 'Das wurde nicht gefunden.',
  inbox_item_not_found: 'Diese Nachricht gibt es nicht mehr.',
  reply_not_allowed: 'Auf diese Nachricht kann nicht öffentlich geantwortet werden.',
  invalid_state: 'Das ist im aktuellen Zustand nicht möglich.',
  gone: 'Das wurde gelöscht.',
  payload_too_large: 'Die Eingabe ist zu groß.',
  validation_failed: 'Bitte prüfe die markierten Angaben.',
  invalid_token: 'Der Link ist ungültig oder wurde schon benutzt.',
  token_expired: 'Der Link ist abgelaufen.',
  rate_limited: 'Zu viele Versuche. Bitte warte kurz und versuche es dann noch einmal.',
  pending_limit_reached: 'Im Moment werden keine neuen Registrierungen angenommen. Bitte versuche es später noch einmal.',
  internal: 'Auf dem Server ist ein Fehler aufgetreten. Bitte versuche es später noch einmal.',
  unavailable: 'Der Server ist gerade nicht erreichbar. Bitte versuche es später noch einmal.',
};

/** Messages for field codes in `fields` (backend §5.10.6). */
export const FIELD_MESSAGES: Readonly<Record<string, string>> = {
  required: 'Bitte ausfüllen.',
  too_short: 'Die Eingabe ist zu kurz.',
  too_long: 'Die Eingabe ist zu lang.',
  invalid_format: 'Das Format stimmt nicht.',
  invalid_choice: 'Bitte wähle einen der angebotenen Werte.',
  slug_reserved: 'Diese Kurzbezeichnung ist reserviert.',
  slug_taken: 'Diese Kurzbezeichnung ist schon vergeben.',
  outside_region: 'Der Ort liegt außerhalb der Region dieser Instanz.',
  end_before_start: 'Das Ende liegt vor dem Beginn.',
  start_in_past: 'Der Beginn liegt in der Vergangenheit.',
  too_long_duration: 'Ein Termin darf höchstens 14 Tage dauern.',
  invalid_local_time: 'Diese Uhrzeit gibt es wegen der Zeitumstellung nicht.',
  invalid_timezone: 'Unbekannte Zeitzone.',
  password_too_short: 'Das Passwort muss mindestens 15 Zeichen lang sein.',
  password_too_long: 'Das Passwort darf höchstens 128 Zeichen lang sein.',
  password_blocked: 'Dieses Passwort ist zu leicht zu erraten. Bitte wähle ein anderes.',
  must_be_https: 'Die Adresse muss mit https:// beginnen.',
  must_be_true: 'Bitte bestätigen.',
  incomplete_location: 'Bitte gib Breite und Länge zusammen an.',
  outdated: 'Der Text wurde inzwischen geändert. Bitte lade die Seite neu und bestätige ihn noch einmal.',
  // Feed import (backend §5.15.6).
  invalid_feed_url: 'Das ist keine erlaubte Feed-Adresse. Sie muss mit https:// beginnen und öffentlich erreichbar sein.',
  unsupported_feed_format: 'Dieses Format wird nicht unterstützt. Möglich sind RSS 2.0 und Atom 1.0.',
  invalid_mapping: 'Die Zuordnung ist ungültig. Prüfe das JSON und ob eine Kategorie doppelt vorkommt.',
  incomplete_draft: 'Der Entwurf ist unvollständig. Wähle Termin oder Mitteilung und fülle die Angaben aus.',
  stale_draft: 'Der Eintrag hat sich inzwischen geändert. Bitte lade die Seite neu und prüfe ihn noch einmal.',
  feed_fetch_failed: 'Der Feed konnte nicht abgerufen werden. Prüfe die Adresse oder versuche es später noch einmal.',
  feed_parse_failed: 'Unter dieser Adresse liegt kein lesbarer RSS- oder Atom-Feed.',
  feed_too_large: 'Der Feed ist zu groß.',
  ai_not_enabled: 'KI-Unterstützung ist auf dieser Instanz nicht verfügbar.',
  conflicting_values: 'Der Feed liefert widersprüchliche Werte.',
  conflicting_rules: 'Die Kategorien passen zu Termin und Mitteilung zugleich.',
  structured_conflict: 'Der Eintrag enthält Termindaten, passt aber nicht zur Voreinstellung.',
  identity_conflict: 'Mehrere Einträge im Feed haben dieselbe Kennung.',
  ambiguous_local_time: 'Diese Uhrzeit gibt es wegen der Zeitumstellung zweimal.',
};

const GENERIC_ERROR = 'Das hat leider nicht geklappt. Bitte versuche es noch einmal.';
const GENERIC_FIELD = 'Bitte prüfe diese Angabe.';

/** German "in N Minuten/Sekunden" for a `Retry-After` value. */
export function retryAfterText(seconds: number): string {
  if (seconds < 60) return seconds === 1 ? 'in einer Sekunde' : `in ${seconds} Sekunden`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? 'in einer Minute' : `in ${minutes} Minuten`;
}

/** The German message for an API error, for the error summary. */
export function errorMessage(err: Pick<ApiError, 'error' | 'retryAfter'>): string {
  if ((err.error === 'rate_limited' || err.error === 'pending_limit_reached') && err.retryAfter) {
    return `${ERROR_MESSAGES[err.error]} Nächster Versuch ${retryAfterText(err.retryAfter)}.`;
  }
  return ERROR_MESSAGES[err.error] ?? GENERIC_ERROR;
}

/** The German message for a field code. */
export function fieldMessage(code: string): string {
  return FIELD_MESSAGES[code] ?? GENERIC_FIELD;
}

/** Field name → German message, for re-rendering a form. */
export function fieldMessages(err: Pick<ApiError, 'fields'>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(err.fields).map(([field, code]) => [field, fieldMessage(code)]),
  );
}
