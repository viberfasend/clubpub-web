// Remote follow input handling and AS2 JSON highlighting. Spec: §5.7, §6.4
import { domainToASCII } from 'node:url';

/** Host name from `@user@server`, `user@server` or `server`; null if invalid. */
export function parseServer(input: string): string | null {
  const parts = input.trim().replace(/^@/, '').split('@');
  if (parts.length > 2 || (parts.length === 2 && !/^[^\s/:?#]+$/.test(parts[0]!))) return null;
  const raw = parts.at(-1)!;
  if (!raw || /[\s/:?#%\\[\]]/.test(raw)) return null;
  const host = domainToASCII(raw.toLowerCase());
  if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]+)$/.test(host)) return null;
  return host;
}

/** The remote server's interaction URL, or null if `uri` is not an object of this instance. */
export function interactionUrl(server: string, uri: string, publicOrigin: string): string | null {
  let url: URL;
  try { url = new URL(uri); } catch { return null; }
  if (url.href !== uri || url.origin !== publicOrigin || url.search || url.hash) return null;
  if (!/^\/(v|e|n)\/[A-Za-z0-9._-]+$/.test(url.pathname)) return null;
  return `https://${server}/authorize_interaction?uri=${encodeURIComponent(uri)}`;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Pretty-printed JSON as escaped HTML with `j-*` classes. */
export function highlightJson(value: unknown): string {
  const json = JSON.stringify(value, null, 2);
  const token = /("(?:[^"\\]|\\.)*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
  let out = '', last = 0;
  for (const m of json.matchAll(token)) {
    out += esc(json.slice(last, m.index));
    if (m[1]) out += `<span class="${m[2] ? 'j-key' : 'j-str'}">${esc(m[1])}</span>${m[2] ?? ''}`;
    else out += `<span class="${m[3] ? 'j-lit' : 'j-num'}">${m[0]}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(json.slice(last));
}
