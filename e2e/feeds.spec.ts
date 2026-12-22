// Acceptance tests for the feed import (spec §5.16, UI-AC32–UI-AC37).
// Needs a backend on 127.0.0.1:8088 with `debug = true` (allows a feed on
// 127.0.0.1), `[feeds] enabled = true` and an active club without feed
// sources: `clubpub club create feedclub --email feedclub@example.org …`.
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const BACKEND = process.env.BACKEND_URL ?? 'http://127.0.0.1:8088';
const EMAIL = process.env.E2E_FEED_EMAIL ?? 'feedclub@example.org';
const PASSWORD = process.env.E2E_FEED_PASSWORD ?? 'Vereinsheim!Probe#2027';
const EV = 'http://purl.org/rss/1.0/modules/event/';

// One club, few source slots and one preview per 10 s: run in order.
test.describe.configure({ mode: 'serial' });

let server: Server;
let base: string;
/** Whether `/live` lists its second item. */
let live = false;
// Item identities are unique per club, also after a source was deleted.
const run = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

test.beforeAll(async () => {
  const start = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
  const item = (n: string, category: string, extra = '') =>
    `<item><title>${n} ${run}</title><guid isPermaLink="false">${n}-${run}</guid>` +
    `<link>https://tv.example/${n}</link><category>${category}</category>` +
    `<pubDate>Mon, 14 Dec 2026 10:00:00 +0100</pubDate><description>Text zu ${n}</description>${extra}</item>`;
  const rss = (items: string) => `<?xml version="1.0"?><rss version="2.0" xmlns:ev="${EV}"><channel><title>TV</title>` +
    `<link>https://tv.example/</link><description>x</description>${items}</channel></rss>`;
  const xml = rss(
    item('Sommerfest', 'Termine', `<ev:startdate>${start}T14:00</ev:startdate><ev:location>Turnhalle</ev:location>`) +
    item('Trikots', 'News') + item('Unklar', 'Sonstiges') + item('Werbung', 'News'));
  server = createServer((req, res) => {
    if (req.url?.split('?')[0] === '/feed') res.writeHead(200, { 'content-type': 'application/rss+xml' }).end(xml);
    else if (req.url === '/live') {
      res.writeHead(200, { 'content-type': 'application/rss+xml' })
        .end(rss(item('Altbestand', 'News') + (live ? item('Nachzug', 'News') : '')));
    } else if (req.url === '/html') res.writeHead(200, { 'content-type': 'text/html' }).end('<p>kein Feed</p>');
    else res.writeHead(404).end();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
test.afterAll(() => server.close());

async function feedsEnabled(): Promise<boolean> {
  const instance = (await (await fetch(`${BACKEND}/api/v1/instance`)).json()) as { feeds?: { enabled: boolean } };
  return instance.feeds?.enabled === true;
}

async function login(page: Page) {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill(EMAIL);
  await page.getByLabel('Passwort', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page).toHaveURL(/\/verwaltung/);
}

async function addSource(page: Page, url: string) {
  await page.goto('/verwaltung/feeds/neu');
  await page.getByLabel('Feed-Adresse').fill(url);
  await page.getByLabel('Kategorien für Termine').fill('Termine');
  await page.getByLabel('Kategorien für Mitteilungen').fill('News');
  await page.getByLabel('Beginn eines Termins').selectOption('module');
  await page.getByRole('checkbox', { name: /Nutzungsregeln/ }).check();
  await page.getByRole('button', { name: 'Feed speichern' }).click();
  await expect(page.getByRole('status')).toContainText('Feed gespeichert');
}

async function removeSource(page: Page) {
  await page.getByRole('link', { name: 'Feed entfernen' }).click();
  await expect(page.getByRole('heading', { name: 'Feed wirklich entfernen?' })).toBeVisible();
  await page.getByRole('button', { name: 'Feed entfernen' }).click();
  await expect(page).toHaveURL('/verwaltung/feeds');
}

const open = (page: Page, name: string) => page.getByRole('link', { name: `Prüfen: ${name} ${run}` }).click();

async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map((v) => `${page.url()} ${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
}

test('UI-AC32 without a session the feed pages redirect to the login @nojs', async ({ request }) => {
  for (const path of ['', '/neu', '/x', '/x/bearbeiten', '/eintraege', '/eintraege/x']) {
    const res = await request.get(`/verwaltung/feeds${path}`, { maxRedirects: 0 });
    expect(res.status(), path).toBe(303);
    expect(res.headers().location, path).toBe(`/anmelden?next=${encodeURIComponent(`/verwaltung/feeds${path}`)}`);
  }
});

test('UI-AC32 a disabled feed import answers 404 and is not linked @nojs', async ({ page }) => {
  test.skip(await feedsEnabled(), 'needs a backend with [feeds] enabled = false');
  await login(page);
  await expect(page.getByRole('link', { name: 'Feeds' })).toHaveCount(0);
  for (const path of ['', '/neu', '/x', '/x/bearbeiten', '/eintraege', '/eintraege/x']) {
    expect((await page.goto(`/verwaltung/feeds${path}`))!.status(), path).toBe(404);
  }
});

test.describe('feed import enabled', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!(await feedsEnabled()), 'needs a backend with [feeds] enabled = true');
    await login(page);
  });

  test('UI-AC33 form errors appear at the fields and keep the input @nojs', async ({ page }) => {
    await page.getByRole('link', { name: 'Feeds' }).click();
    await page.getByRole('link', { name: 'Feed hinzufügen' }).click();
    await page.getByLabel('Feed-Adresse').fill('ftp://example.org/feed');
    await page.getByLabel('Kategorien für Termine').fill('Feste, Feiern');
    await page.getByRole('button', { name: 'Feed speichern' }).click();
    await expect(page.getByRole('alert')).toContainText('Bitte bestätigen');
    await page.getByRole('checkbox', { name: /Nutzungsregeln/ }).check();
    await page.getByRole('button', { name: 'Feed speichern' }).click();
    const url = page.getByLabel('Feed-Adresse');
    await expect(url).toHaveAttribute('aria-invalid', 'true');
    await expect(url).toHaveValue('ftp://example.org/feed');
    await expect(page.getByLabel('Kategorien für Termine')).toHaveValue('Feste, Feiern');
  });

  test('UI-AC33 UI-AC34 an unreadable feed is reported; a source can be edited and deleted @nojs', async ({ page }) => {
    await addSource(page, `${base}/html`);
    await page.getByRole('button', { name: 'Vorschau abrufen' }).click();
    await expect(page.getByRole('alert')).toContainText('kein lesbarer RSS- oder Atom-Feed');

    await page.getByRole('link', { name: 'Einstellungen ändern' }).click();
    const custom = { start: [{ namespace: 'https://schema.org/', name: 'startDate' }] };
    await page.getByLabel('Beginn eines Termins').selectOption('custom');
    await page.getByText('Eigene Zuordnung für Fachkundige').click();
    await page.getByLabel('Terminfelder als JSON').fill('{');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByRole('alert')).toContainText('Zuordnung ist ungültig');
    await page.getByLabel('Terminfelder als JSON').fill(JSON.stringify(custom));
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByRole('status')).toContainText('Einstellungen gespeichert');
    await page.getByRole('link', { name: 'Einstellungen ändern' }).click();
    expect(JSON.parse(await page.getByLabel('Terminfelder als JSON').inputValue())).toEqual(custom);
    await page.getByRole('link', { name: 'Abbrechen' }).click();
    await removeSource(page);
    await expect(page.getByText(`${base}/html`)).toHaveCount(0);
  });

  test('UI-AC42 an active source can be paused and activated again @nojs', async ({ page }) => {
    await addSource(page, `${base}/feed?pause`);
    const activate = async () => {
      await page.getByLabel(/Zum Prüfen liegen lassen/).check();
      await page.getByRole('button', { name: 'Feed aktivieren' }).click();
      await expect(page.getByRole('status')).toHaveText('Feed aktiviert.');
    };
    await page.getByRole('button', { name: 'Vorschau abrufen' }).click();
    await expect(page).toHaveURL(/\/verwaltung\/feeds\/eintraege\?source_id=/);
    await page.goBack();
    const source = page.url();
    await expect(page.getByRole('button', { name: 'Pausieren' })).toHaveCount(0);
    await activate();

    await page.getByRole('button', { name: 'Pausieren' }).click();
    await expect(page).toHaveURL(source);
    await expect(page.getByRole('status')).toContainText('Feed pausiert');
    await expect(page.locator('.badge.paused')).toHaveText('Pausiert');
    await expect(page.getByRole('button', { name: 'Jetzt abrufen' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pausieren' })).toHaveCount(0);
    await expect(page.getByText('während der Pause')).toBeVisible();

    await activate();
    await expect(page.getByRole('button', { name: 'Pausieren' })).toBeVisible();
    await removeSource(page);
  });

  test('UI-AC34 UI-AC35 UI-AC36 preview, review, publish and activate @nojs', async ({ page }) => {
    await addSource(page, `${base}/feed`);
    const source = page.url();
    await page.getByRole('button', { name: 'Vorschau abrufen' }).click();
    await expect(page).toHaveURL(/\/verwaltung\/feeds\/eintraege\?source_id=/);
    await expect(page.getByRole('status')).toContainText('Veröffentlicht wurde noch nichts');
    await expect(page.locator('.list > li')).toHaveCount(4);
    // The message is shown once.
    await page.reload();
    await expect(page.getByRole('status')).toHaveCount(0);

    // Event: the mapped fields are there; correct one and publish.
    await open(page, 'Sommerfest');
    await expect(page.getByLabel('Beginn: Uhrzeit')).toHaveValue('14:00');
    await expect(page.getByLabel('Ortsname (optional)')).toHaveValue('Turnhalle');
    // Enter saves the draft; it must not publish.
    await page.getByLabel('Name', { exact: true }).press('Enter');
    await expect(page.getByRole('status')).toHaveText('Entwurf gespeichert.');
    await page.getByLabel('Name', { exact: true }).fill('');
    await page.getByRole('button', { name: 'Veröffentlichen' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByLabel('Name', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Name', { exact: true }).fill(`Feed-Fest ${run}`);
    await page.getByRole('button', { name: 'Veröffentlichen' }).click();
    await expect(page.getByRole('status')).toHaveText('Veröffentlicht.');

    // Undecided item: choose the kind, miss the start, then approve as announcement.
    await open(page, 'Unklar');
    await expect(page.getByRole('button', { name: 'Veröffentlichen' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Termin', exact: true }).click();
    await page.getByRole('button', { name: 'Nur freigeben' }).click();
    await expect(page.getByLabel('Beginn: Datum')).toHaveAttribute('aria-invalid', 'true');
    await page.getByRole('link', { name: 'Mitteilung', exact: true }).click();
    await expect(page.getByLabel('Text')).toHaveValue(`Unklar ${run}\n\nText zu Unklar`);
    await page.getByRole('button', { name: 'Nur freigeben' }).click();
    await expect(page.getByRole('status')).toContainText('freigegeben');

    await open(page, 'Werbung');
    await page.getByRole('button', { name: 'Ignorieren' }).click();
    await expect(page.getByRole('status')).toHaveText('Eintrag ignoriert.');
    await expect(page.locator('.list > li')).toHaveCount(1);

    // Activation: a choice is required, then approved items go out.
    await page.goto(source);
    await page.getByRole('button', { name: 'Feed aktivieren' }).click();
    await expect(page.getByRole('button', { name: 'Feed aktivieren' })).toBeVisible();
    await page.getByLabel(/Freigegebene jetzt veröffentlichen/).check();
    await page.getByRole('button', { name: 'Feed aktivieren' }).click();
    await expect(page.getByRole('status')).toHaveText('Feed aktiviert.');
    await expect(page.getByRole('button', { name: 'Feed aktivieren' })).toHaveCount(0);

    await page.goto('/verwaltung/mitteilungen');
    await expect(page.getByText(`Unklar ${run}`)).toBeVisible();
    await page.goto('/verwaltung/termine');
    await expect(page.getByText(`Feed-Fest ${run}`)).toBeVisible();

    await page.goto(source);
    await removeSource(page);
    await page.goto('/verwaltung/termine');
    await expect(page.getByText(`Feed-Fest ${run}`)).toBeVisible();
  });

  test('UI-AC35 a draft that changed meanwhile is not overwritten @nojs', async ({ page }) => {
    await addSource(page, `${base}/feed`);
    const source = page.url();
    await page.getByRole('button', { name: 'Vorschau abrufen' }).click();
    // Items of a deleted source are not imported again (backend §5.15.5) once published.
    const first = page.getByRole('link', { name: /^Prüfen:/ }).first();
    await first.click();
    const res = await page.request.post(page.url(), {
      form: { _action: 'ignore', content_hash: 'stale' }, headers: { origin: 'http://localhost' },
    });
    expect(res.status()).toBe(422);
    expect(await res.text()).toContain('Der Eintrag hat sich inzwischen geändert');
    await page.goto(source);
    await removeSource(page);
  });

  test('UI-AC37 an active source is fetched on request, at most once a minute @nojs', async ({ page }) => {
    test.setTimeout(60_000);
    await addSource(page, `${base}/live`);
    const source = page.url();
    const fetchNow = page.getByRole('button', { name: 'Jetzt abrufen' });
    await expect(fetchNow).toHaveCount(0);
    await page.getByLabel(/Überspringen/).check();
    await page.getByRole('button', { name: 'Feed aktivieren' }).click();
    await expect(page.getByRole('status')).toHaveText('Feed aktiviert.');

    live = true;
    await fetchNow.click();
    await expect(page).toHaveURL(source);
    await expect(page.getByRole('status')).toContainText('Abruf angestoßen');
    await fetchNow.click();
    await expect(page.getByRole('alert')).toContainText('Nächster Versuch in');

    // The backend fetches in the background.
    await expect(async () => {
      await page.goto(`/verwaltung/feeds/eintraege?source_id=${source.split('/').pop()}`);
      await expect(page.getByRole('link', { name: `Prüfen: Nachzug ${run}` })).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 40_000 });

    await page.goto(source);
    await removeSource(page);
  });

  test('UI-AC12 axe finds no violations on the feed pages', async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await addSource(page, `${base}/feed`);
    const source = page.url();
    await page.getByRole('button', { name: 'Vorschau abrufen' }).click();
    const queue = page.url();
    const item = async (name: string) => (await page.getByRole('link', { name: `Prüfen: ${name} ${run}` }).getAttribute('href'))!;
    const paths = ['/verwaltung/feeds', '/verwaltung/feeds/neu', source, `${source}/bearbeiten`, `${source}?confirm=delete`, queue,
      await item('Sommerfest'), await item('Trikots'), await item('Unklar')];
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      for (const path of paths) {
        await page.goto(path);
        await axe(page);
      }
      // An error state.
      await page.goto('/verwaltung/feeds/neu');
      await page.getByRole('button', { name: 'Feed speichern' }).click();
      await expect(page.getByRole('alert')).toBeVisible();
      await axe(page);
    }
    await page.goto(source);
    await removeSource(page);
  });
});
