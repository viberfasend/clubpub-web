// One-shot messages after a form post. Spec: §2.2
// The cookie holds only a key of this list, never text, so a forged cookie
// cannot put words on the page.
import type { AstroCookies } from 'astro';

const COOKIE = 'flash';

export const FLASH_MESSAGES = {
  feed_created: 'Feed gespeichert. Rufe jetzt die Vorschau ab, um die Einträge zu prüfen.',
  feed_saved: 'Einstellungen gespeichert. Prüfe die Vorschau und aktiviere den Feed wieder.',
  feed_deleted: 'Feed entfernt. Bereits Veröffentlichtes bleibt bestehen.',
  feed_activated: 'Feed aktiviert.',
  feed_polled: 'Abruf angestoßen. Neue Einträge erscheinen in Kürze – lade die Seite dann neu.',
  feed_paused: 'Feed pausiert. Er wird nicht mehr abgerufen, bis du ihn wieder aktivierst.',
  feed_previewed: 'Vorschau abgerufen. Veröffentlicht wurde noch nichts.',
  item_saved: 'Entwurf gespeichert.',
  item_approved: 'Entwurf freigegeben, aber noch nicht veröffentlicht.',
  item_published: 'Veröffentlicht.',
  item_ignored: 'Eintrag ignoriert.',
  inbox_replied: 'Antwort veröffentlicht. Sie erscheint auch unter Mitteilungen.',
  club_suspended: 'Der Verein wurde gesperrt.',
  club_unsuspended: 'Die Sperre wurde aufgehoben.',
  club_deleted: 'Der Verein wurde gelöscht.',
  domain_blocked: 'Die Domain ist jetzt gesperrt.',
  domain_unblocked: 'Die Sperre ist aufgehoben.',
} as const;

export type FlashKey = keyof typeof FLASH_MESSAGES;

/** Stores a message for the next page. Call only after a form post. */
export function setFlash(cookies: AstroCookies, key: FlashKey): void {
  cookies.set(COOKIE, key, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 });
}

/** Reads and removes the message; `undefined` if there is none. */
export function takeFlash(cookies: AstroCookies): string | undefined {
  const key = cookies.get(COOKIE)?.value;
  if (key === undefined) return undefined;
  cookies.delete(COOKIE, { path: '/' });
  return Object.hasOwn(FLASH_MESSAGES, key) ? FLASH_MESSAGES[key as FlashKey] : undefined;
}
