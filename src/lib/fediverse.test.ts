// Spec: §5.7 remote follow, §6.4 JSON highlighting
import { describe, expect, it } from 'vitest';
import { highlightJson, interactionUrl, parseServer } from './fediverse';

describe('UI-AC16 parseServer', () => {
  it.each([
    ['@ada@Mastodon.Example', 'mastodon.example'],
    ['ada@social.example', 'social.example'],
    ['social.example', 'social.example'],
    ['@ada@bücher.example', 'xn--bcher-kva.example'],
  ])('%s', (input, out) => expect(parseServer(input)).toBe(out));
  it.each(['', 'localhost', '127.0.0.1', '[::1]', '2130706433', 'https://x.example', 'x.example/path', 'x.example:8443', 'a@b@c@d', 'x.example?y', 'a b.example'])(
    'rejects %j', (input) => expect(parseServer(input)).toBeNull());
  it('only links to objects of this instance', () => {
    expect(interactionUrl('x.example', 'https://evil.example/v/a', 'http://localhost')).toBeNull();
    expect(interactionUrl('x.example', 'http://localhost/api/v1', 'http://localhost')).toBeNull();
    expect(interactionUrl('x.example', 'http://localhost/v/../api', 'http://localhost')).toBeNull();
  });
});

describe('highlightJson', () => {
  it('escapes markup inside strings', () => {
    const html = highlightJson({ content: '<script>alert(1)</script>' });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script');
  });
  it('classes keys, strings, numbers and literals', () => {
    const html = highlightJson({ a: 'b', n: 1.5, t: true });
    for (const c of ['j-key', 'j-str', 'j-num', 'j-lit']) expect(html).toContain(c);
  });
});
