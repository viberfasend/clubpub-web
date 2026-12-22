// Acceptance tests for the public pages (spec §8).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext } from '@playwright/test';

async function sample(request: APIRequestContext) {
  const get = async (p: string) => (await request.get(`http://127.0.0.1:8088/api/v1/${p}`)).json();
  const club = (await get('clubs/chor-merzig')) as { url: string };
  const event = (await get('events')).items[0] as { url: string; name: string };
  const note = (await get('clubs/chor-merzig/notes')).items[0] as { url: string };
  const path = (u: string) => new URL(u).pathname;
  return { club: path(club.url), event: path(event.url), eventName: event.name, note: path(note.url) };
}

async function allPages(request: APIRequestContext) {
  const s = await sample(request);
  return ['/', '/termine', '/vereine', s.club, s.event, s.note,
    '/impressum', '/datenschutz', '/nutzungsregeln', '/gibt-es-nicht'];
}

test('UI-AC04 start page lists events and clubs @nojs', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.event-card').first()).toBeVisible();
  // The seed has six clubs; other tests and fixtures may add more.
  expect(await page.locator('.club-card').count()).toBeGreaterThanOrEqual(6);
});

test('UI-AC05 filter narrows the list @nojs', async ({ page }) => {
  await page.goto('/termine');
  await page.getByLabel('Kategorie').selectOption('church');
  await page.getByRole('button', { name: 'Termine finden' }).click();
  await expect(page).toHaveURL(/category=church/);
  const clubs = await page.locator('.event-card .event-club').allTextContents();
  expect(clubs.length).toBeGreaterThan(0);
  for (const c of clubs) expect(c).toContain('Kirchenchor');
});

test('UI-AC05 invalid range shows a form error @nojs', async ({ page }) => {
  const res = await page.goto('/termine?from=2027-02-10&to=2027-02-01');
  expect(res!.status()).toBe(400);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Kategorie')).toBeVisible();
});

test('UI-AC06 club, event and announcement pages render', async ({ page, request }) => {
  const s = await sample(request);
  await page.goto(s.club);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Kirchenchor');
  await expect(page.getByRole('definition').filter({ hasText: 'VR 1234' })).toBeVisible();
  await page.goto(s.event);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(s.eventName);
  await page.goto(s.note);
  await expect(page.getByRole('main')).toContainText('Kirchenchor');
});

test.fixme('UI-AC07 backend 303 lands on the UI page (needs Caddy, S7)', () => {});

test('UI-AC08 unknown objects give a German 404', async ({ page }) => {
  for (const p of ['/verein/nope', '/termin/00000000-0000-0000-0000-000000000000', '/gibt-es-nicht']) {
    const res = await page.goto(p);
    expect(res!.status(), p).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('nicht gefunden');
  }
});
test.fixme('UI-AC08 deleted 410 and suspended 403 (needs fixtures)', () => {});

test('UI-AC09 legal pages show operator data, footer links them', async ({ page, request }) => {
  const { legal } = await (await request.get('http://127.0.0.1:8088/api/v1/instance')).json();
  for (const p of ['/impressum', '/datenschutz']) {
    await page.goto(p);
    await expect(page.getByRole('main')).toContainText(legal.operator_name);
    const footer = page.getByRole('contentinfo');
    for (const n of ['Impressum', 'Datenschutz', 'Quellcode'])
      await expect(footer.getByRole('link', { name: n })).toBeVisible();
  }
});

test('UI-AC10 UI-AC11 no external requests, CSP set and not violated', async ({ page, request }) => {
  const problems: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.origin !== 'http://localhost:4322') problems.push(r.url());
  });
  page.on('console', (m) => {
    if (m.text().includes('Content Security Policy')) problems.push(m.text());
  });
  for (const p of await allPages(request)) {
    const res = await page.goto(p);
    expect(res!.headers()['content-security-policy'] ?? (await page.content()), p)
      .toMatch(/default-src 'self'|content-security-policy/i);
  }
  expect(problems).toEqual([]);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`UI-AC12 axe finds no violations (${colorScheme})`, async ({ page, request }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const p of await allPages(request)) {
      await page.goto(p);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map((v) => `${p} ${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    }
  });
}

test('UI-AC13 skip link is the first tab stop', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeFocused();
});

test('UI-AC15 Fediverse panel shows AS2 JSON and a preview @nojs', async ({ page, request }) => {
  const s = await sample(request);
  for (const [p, type] of [[s.club, 'Group'], [s.event, 'Event'], [s.note, 'Note']] as const) {
    await page.goto(p);
    const panel = page.locator('.fedi');
    await expect(panel.locator('.fedi-preview')).toBeVisible();
    await panel.locator('summary').click();
    await expect(panel.locator('pre')).toContainText(`"${type}"`);
  }
});

test('UI-AC16 remote follow redirects to the visitor server', async ({ request }) => {
  for (const account of ['@ada@mastodon.example', 'ada@mastodon.example', 'mastodon.example']) {
    const res = await request.post('/folgen', {
      headers: { origin: 'http://localhost:4322' }, maxRedirects: 0,
      form: { account, uri: 'http://localhost/v/chor-merzig' },
    });
    expect(res.status()).toBe(303);
    expect(res.headers().location).toBe(
      'https://mastodon.example/authorize_interaction?uri=' + encodeURIComponent('http://localhost/v/chor-merzig'));
  }
});

test('UI-AC16 remote follow rejects invalid input @nojs', async ({ page, request }) => {
  const s = await sample(request);
  await page.goto(s.club);
  await page.getByLabel('Deine Adresse oder dein Server').fill('127.0.0.1');
  await page.getByRole('button', { name: 'Folgen' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/folgen$/);
});

test('UI-AC17 subscribe links carry the active filter', async ({ page }) => {
  await page.goto('/termine?category=church');
  await expect(page.locator('a[href="http://localhost/events.ics?category=church"]')).toBeVisible();
  await expect(page.locator('a[href="webcal://localhost/events.ics?category=church"]')).toBeVisible();
  await expect(page.locator('a[href="http://localhost/events.rss?category=church"]')).toBeVisible();
});

test('UI-AC24 anonymous visitors get no cookie', async ({ page, context }) => {
  await page.goto('/');
  expect(await context.cookies()).toEqual([]);
});

test('UI-AC25 theme toggle overrides the system and survives reloads', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: /dunkles Design/ }).click();
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
  await page.reload();
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
  await page.getByRole('button', { name: /helles Design/ }).click();
  expect(await page.evaluate(() => localStorage.getItem('color-scheme'))).toBeNull();
});

test('UI-AC28 start page shows the region map with club dots @nojs', async ({ page, request }) => {
  const clubs = (await (await request.get('http://127.0.0.1:8088/api/v1/clubs')).json()).items as { location: unknown }[];
  await page.goto('/');
  const map = page.locator('.region-map');
  await expect(map.locator('.outline')).toHaveCount(1);
  await expect(map.locator('.club-dot')).toHaveCount(clubs.filter((c) => c.location).length);
});

test('UI-AC29 demo mode marks every page as fictional @nojs', async ({ page, request }) => {
  for (const p of await allPages(request)) {
    await page.goto(p);
    await expect(page.getByRole('note').filter({ hasText: 'Testinstanz' }), p).toBeVisible();
    await expect(page, p).toHaveTitle(/^Demo · /);
    await expect(page.locator('meta[name="robots"]'), p).toHaveAttribute('content', 'noindex');
  }
});

// Behind nginx the UI sees http://127.0.0.1:4321 while browsers send
// Origin = PUBLIC_ORIGIN (here http://localhost, the server runs on :4322).
test('UI-AC30 form posts work behind a reverse proxy and refuse other origins', async ({ request }) => {
  const post = (origin: string) => request.post('/folgen', {
    headers: { origin }, maxRedirects: 0,
    form: { account: 'mastodon.example', uri: 'http://localhost/v/chor-merzig' },
  });
  expect((await post('http://localhost')).status()).toBe(303);
  expect((await post('http://localhost:4322')).status()).toBe(303);
  expect((await post('https://evil.example')).status()).toBe(403);
});

test('UI-AC31 health endpoint answers without the backend', async ({ request }) => {
  const res = await request.get('/ui-health');
  expect(res.status()).toBe(200);
  expect(await res.text()).toBe('ok');
});

test('UI-AC30 every non-GET route is checked, X-Forwarded-Host is not trusted', async ({ request }) => {
  for (const path of ['/', '/termine', '/verein/chor-merzig', '/gibt-es-nicht', '/ui-health']) {
    const res = await request.post(path, { headers: { origin: 'https://evil.example' }, maxRedirects: 0 });
    expect(res.status(), path).toBe(403);
  }
  const spoofed = await request.post('/folgen', {
    headers: { origin: 'https://evil.example', 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' },
    maxRedirects: 0, form: { account: 'mastodon.example', uri: 'http://localhost/v/chor-merzig' },
  });
  expect(spoofed.status()).toBe(403);
});
