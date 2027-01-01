import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from '@playwright/test';
import { signInAndPay } from './checkout';
import { audit, hasHorizontalOverflow } from './helpers';

/*
 * One payment, one wedding: names lock a week after publishing, and editing closes after the
 * wedding day. Time passes by changing what the local database says was published, and when.
 */

const change = (sql: string, ...values: (string | number)[]) => {
  const file = path.resolve(process.env['EVERLUNE_DATA_DIR'] ?? '.data', 'everlune.sqlite');
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    expect(db.prepare(sql).run(...values).changes).toBe(1);
  } finally {
    db.close();
  }
};

test('a published invitation stays with its couple', async ({ page, request }) => {
  test.setTimeout(120_000);
  await signInAndPay(page, request);
  const editor = page.url().split('#')[0] ?? '';
  const id = new URL(editor).pathname.split('/').at(-1) ?? '';
  const bride = page.getByLabel('Full name').first();
  const saved = page.getByText('All changes saved');
  const goTo = (step: string) => page.locator(`a[href="#${step}"]`).click();

  await bride.fill('Layla Hadad');
  await page.getByLabel('Full name').nth(1).fill('Omar Khalil');
  await goTo('day');
  await page.getByLabel('Date').fill('2031-06-12');
  await page.getByLabel('Guests arrive').fill('18:30');
  await page.getByLabel('Venue', { exact: true }).fill('The Pearl Garden');
  await page.getByLabel('Address').fill('Jumeirah Beach Road, Dubai');
  await goTo('review');
  await expect(page.getByText('Check your names before you publish')).toBeVisible();
  const slug = `limits-${String(Date.now())}-${String(test.info().parallelIndex)}`;
  // The suggested link comes first: arriving while this types, it would be joined to it.
  await expect(page.getByText('This link is available.')).toBeVisible({ timeout: 10_000 });
  await page.locator('#f-slug').fill(slug);
  await expect(page.locator('#f-slug')).toHaveValue(slug);
  await expect(page.getByText('This link is available.')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('switch', { name: /Everlune may show our invitation/ }).check();
  await page.getByRole('button', { name: 'Publish invitation' }).click();
  const live = page.getByRole('heading', { name: 'Your invitation is live' });
  await expect(live).toBeVisible({ timeout: 20_000 });

  // The first week: a typo can still be put right.
  await page.goto(`${editor}#couple`);
  await page.reload();
  await expect(page.getByText('You can still correct your names until')).toBeVisible();
  await bride.fill('Layla Haddad');
  await goTo('review');
  await page.getByRole('button', { name: 'Update invitation' }).click();
  await expect(live).toBeVisible({ timeout: 20_000 });
  await page.goto(`${editor}#couple`);
  await page.reload();
  await expect(bride).toBeEditable();

  // The week ends while the editor is open: the server keeps the names, whatever is sent.
  change(
    'UPDATE invitations SET published_at = ? WHERE id = ?',
    Date.now() - 9 * 24 * 60 * 60 * 1000,
    id,
  );
  await bride.fill('Sara Nasser');
  await expect(bride).toHaveValue('Layla Haddad', { timeout: 10_000 });
  await expect(bride).not.toBeEditable();
  await page.reload();
  await expect(bride).toHaveValue('Layla Haddad');
  await expect(bride).not.toBeEditable();
  await expect(page.getByText('Names lock 7 days after publishing.')).toBeVisible();
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);

  // Plans still can change.
  await goTo('day');
  await page.getByLabel('Venue', { exact: true }).fill('The Coral Hall');
  await goTo('review');
  await page.getByRole('button', { name: 'Update invitation' }).click();
  await expect(live).toBeVisible({ timeout: 20_000 });
  const guest = await (await request.get(`/i/${slug}`)).text();
  expect(guest).toContain('The Coral Hall');
  expect(guest).toContain('Layla &amp; Omar');
  expect(guest).not.toContain('Sara');

  // The wedding day ends while the editor is open: the next save closes it.
  await page.goto(`${editor}#day`);
  await page.reload();
  await expect(saved).toBeAttached();
  change(
    "UPDATE invitations SET published = json_set(published, '$.event.date', ?) WHERE id = ?",
    '2026-01-01',
    id,
  );
  await page.getByLabel('Date').fill('2032-01-01');
  await expect(page.getByRole('heading', { name: 'Editing is closed' })).toBeVisible({
    timeout: 15_000,
  });
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);
  // No photos either.
  const upload = await page.request.post('/api/uploads', {
    headers: { origin: new URL(editor).origin },
    multipart: {
      invitation: id,
      file: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('x') },
    },
  });
  expect(upload.status()).toBe(403);
  // The ads permission can always be withdrawn.
  await page.getByRole('button', { name: 'Stop showing it' }).click();
  await expect(page.getByText('Done. We no longer have your permission')).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Editing is closed' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stop showing it' })).toHaveCount(0);

  await page.goto('/account');
  await expect(page.getByRole('link', { name: 'Editing closed: Layla & Omar' })).toBeVisible();
  expect((await request.get(`/i/${slug}`)).status()).toBe(200);
});
