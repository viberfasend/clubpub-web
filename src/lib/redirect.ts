// Spec: §5.8 Login – where to go after signing in.

// A base that no real `next` can name, to see whether it stays on this site.
const SELF = 'http://self.invalid';

/**
 * Redirect target after login: `next` if it is a path of this site, else the
 * own area (`/admin` for admins, `/verwaltung` otherwise). Spec: §5.8
 */
export function loginRedirect(next: string | null, isAdmin: boolean): string {
  // Parse as a browser would: it reads `\` as `/` and drops tabs and newlines,
  // so a prefix check alone would leave an open redirect.
  if (next?.startsWith('/')) {
    const url = new URL(next, SELF);
    if (url.origin === SELF && !url.pathname.startsWith('//')) return url.pathname + url.search + url.hash;
  }
  return isAdmin ? '/admin' : '/verwaltung';
}
