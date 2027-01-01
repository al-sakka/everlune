import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signInAndPay } from './checkout';
import { audit, hasHorizontalOverflow, settleAnimations, trackErrors } from './helpers';

/*
 * Personal invitations end to end: the couple names a guest, signs, and shares a photo together
 * with a link that greets that guest alone.
 */

/** Fills in only what publishing needs. Returns the invitation's link. */
const publish = async (page: Page) => {
  const heading = (name: string) => page.getByRole('heading', { level: 1, name });
  const next = () => page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Full name').first().fill('Layla Haddad');
  await page.getByLabel('Full name').nth(1).fill('Omar Khalil');
  await next();
  await page.getByLabel('Date').fill('2031-06-12');
  await page.getByLabel('Guests arrive').fill('18:30');
  await page.getByLabel('Venue', { exact: true }).fill('The Pearl Garden');
  await page.getByLabel('Address').fill('Jumeirah Beach Road, Dubai');
  for (const step of ['Photos', 'Your story', 'Details', 'RSVP & farewell', 'Gift ideas']) {
    await next();
    await expect(heading(step)).toBeVisible();
  }
  await next();
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await expect(page.locator('#f-slug')).not.toHaveValue('', { timeout: 10_000 });
  // The editor is still settling its own suggestion until then.
  await expect(page.getByText('This link is available.')).toBeVisible({ timeout: 10_000 });
  const slug = `e2e-g-${String(Date.now())}-${String(test.info().parallelIndex)}`;
  await page.locator('#f-slug').fill(slug);
  await expect(page.getByText('This link is available.')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Publish invitation' }).click();
  await expect(page.getByRole('heading', { name: 'Your invitation is live' })).toBeVisible({
    timeout: 20_000,
  });
  return `/i/${slug}`;
};

/** A phone's share sheet, which tests cannot open: it keeps what it was given instead. */
const standInShareSheet = (page: Page) =>
  page.addInitScript(() => {
    Object.assign(navigator, {
      canShare: (data: ShareData) => Boolean(data.files?.length),
      share: async (data: ShareData) => {
        const [file] = data.files ?? [];
        const image = file && (await createImageBitmap(file));
        Object.assign(window, {
          shared: {
            text: data.text,
            type: file?.type,
            name: file?.name,
            size: image && [image.width, image.height],
          },
        });
      },
    });
  });

test('a couple signs an invitation for one guest and shares it with a photo', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await standInShareSheet(page);
  await signInAndPay(page, request);
  const errors = trackErrors(page);
  const link = await publish(page);

  await page.getByRole('link', { name: /Invite a guest by name/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Personal invitations' })).toBeVisible();
  expect(await audit(page)).toEqual([]);

  // Signing by hand: a wave drawn with the mouse.
  await page.getByRole('button', { name: 'Sign by hand', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Use this signature' })).toBeDisabled();
  await expect(page.getByRole('group', { name: /^Draw your signature/ })).toBeFocused();
  const pad = page.getByRole('img', { name: 'Empty space for your signature' });
  await pad.scrollIntoViewIfNeeded();
  const box = await pad.boundingBox();
  if (!box) throw new Error('No signature pad');
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5);
  await page.mouse.down();
  for (let i = 1; i <= 30; i += 1) {
    await page.mouse.move(
      box.x + box.width * (0.2 + i * 0.02),
      box.y + box.height * (0.5 + 0.25 * Math.sin(i / 2)),
    );
  }
  await page.mouse.up();
  await page.getByRole('button', { name: 'Use this signature' }).click();
  await expect(page.getByRole('img', { name: 'Your handwritten signature' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign again' })).toBeFocused();

  // A name is needed; then the card takes it as it is typed.
  await page.getByRole('button', { name: 'Sign and create' }).click();
  await expect(page.locator('main').getByRole('alert')).toHaveText(
    'Enter your guest’s name first.',
  );
  await expect(page.getByLabel('Who is it for?')).toBeFocused();
  await page.getByLabel('Who is it for?').fill('Sara Ahmed');
  await expect(
    page.getByRole('img', { name: /^Photo for Sara Ahmed: Layla & Omar/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sign and create' }).click();
  await expect(
    page.getByRole('heading', { name: /^Sara Ahmed\s*Signed and ready to send$/ }),
  ).toBeFocused();

  const personal = page.locator(`main a[href*="${link}/sara-ahmed-"]`).first();
  const href = (await personal.getAttribute('href')) ?? '';
  expect(href).toMatch(/\/sara-ahmed-[a-z0-9]{6}$/);

  // The photo and the link leave together.
  await page.getByRole('button', { name: 'Share photo and link' }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared?: unknown }).shared))
    .toMatchObject({ type: 'image/jpeg', size: [1080, 1350] });
  const shared = await page.evaluate(
    () => (window as unknown as { shared: { text: string } }).shared.text,
  );
  expect(shared).toContain('Sara Ahmed, you’re invited to the wedding of Layla & Omar');
  expect(shared.endsWith(href)).toBe(true);
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);

  // Chats show the photo with their name beside the link, once it is stored.
  await expect.poll(async () => (await request.get(`${href}/card.jpg`)).status()).toBe(200);
  const html = await (await request.get(href)).text();
  expect(html).toContain(`${href.replace(baseURL ?? '', '')}/card.jpg?v=`);
  expect(html).toContain('For Sara Ahmed');

  // Sara is greeted by name, and can see who signed. Opening the couple's own link first, as a
  // phone in the same family may have, does not skip the greeting.
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  const guestErrors = trackErrors(guestPage);
  await guestPage.goto(link);
  await guestPage.evaluate(
    (key) => {
      localStorage.setItem(key, '1');
    },
    `everlune:opened:${link.replace('/i/', '')}`,
  );
  await guestPage.goto(href);
  await expect(guestPage.getByText('Dear Sara Ahmed')).toBeVisible();
  // It takes the focus once it can be opened.
  await expect(guestPage.getByRole('dialog', { name: 'Dear Sara Ahmed' })).toBeFocused();
  await guestPage.getByRole('button', { name: 'Open the invitation' }).click({ force: true });
  const seal = guestPage.getByRole('button', { name: 'View the couple’s signature' });
  await expect(seal).toBeVisible({ timeout: 6000 });
  await seal.click();
  const panel = guestPage.getByRole('dialog', { name: 'Signed for Sara Ahmed' });
  await expect(panel.getByRole('img', { name: 'Signature of Layla & Omar' })).toBeVisible();
  await settleAnimations(guestPage);
  const panelAudit = await new AxeBuilder({ page: guestPage }).include('[popover]').analyze();
  expect(panelAudit.violations.map((v) => v.id)).toEqual([]);
  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(panel).toBeHidden();

  // A link nobody signed is only the couple's invitation.
  await guestPage.goto(`${href.slice(0, -6)}aaaaaa`);
  await expect(guestPage).toHaveURL(new RegExp(`${link}$`));
  expect(guestErrors).toEqual([]);

  // The same name finds the same invitation.
  await page.getByRole('button', { name: 'Invite someone else' }).click();
  await expect(page.getByLabel('Who is it for?')).toBeFocused();
  await page.getByLabel('Who is it for?').fill('sara ahmed');
  await page.getByRole('button', { name: 'Sign and create' }).click();
  await expect(page.getByRole('heading', { name: /^Sara Ahmed\s*Already signed/ })).toBeVisible();
  await expect(personal).toHaveAttribute('href', href);

  // A wrong name is put right by a new invitation in its place, and the list knows who has theirs.
  await page.getByRole('button', { name: 'Invite someone else' }).click();
  const family = 'Aunt Mona & Uncle Khaled Abdulrahman';
  await page.getByLabel('Who is it for?').fill(`${family} and all`);
  await page.getByRole('button', { name: 'Sign and create' }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('4 characters too long');
  await page.getByLabel('Who is it for?').fill('Aunt Mona');
  await page.getByRole('button', { name: 'Sign and create' }).click();
  await page.getByRole('button', { name: 'Fix the name' }).click();
  await page.getByLabel('How should the name appear?').fill(family);
  await page.getByRole('button', { name: 'Sign and create' }).click();
  await expect(page.getByRole('heading', { name: new RegExp(`^${family}`) })).toBeFocused();
  await expect(page.getByText('Signed invitations (2)')).toBeVisible();
  await expect(page.getByRole('button', { name: `Send: ${family}` })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send again: Sara Ahmed' })).toBeVisible();

  // The signature changes on their other device: this page learns it with the next photo, rather
  // than storing one that shows the old signature.
  const phone = await page.context().newPage();
  await phone.goto(page.url());
  await phone.getByRole('button', { name: 'Use our names instead' }).click();
  await expect(phone.getByRole('button', { name: 'Sign by hand', exact: true })).toBeFocused();
  await phone.close();
  await page.getByRole('button', { name: 'Invite someone else' }).click();
  await page.getByLabel('Who is it for?').fill('علی‌رضا');
  const stored = page.waitForResponse(
    async (response) =>
      response.url().includes('/api/guest-cards') &&
      ((await response.json()) as { result: string }).result === 'saved',
  );
  await page.getByRole('button', { name: 'Sign and create' }).click();
  await stored;
  await expect(page.getByRole('button', { name: 'Sign by hand', exact: true })).toBeVisible();

  // Until Sara's photo is drawn again, chats get the general picture instead of the old one.
  expect(await (await request.get(href)).text()).not.toContain('/card.jpg?v=');
  await page.getByRole('button', { name: 'Send again: Sara Ahmed' }).click();
  await expect
    .poll(async () => (await request.get(href)).text())
    .toContain(`${href.replace(baseURL ?? '', '')}/card.jpg?v=`);

  // Kept for later, until the couple removes it.
  await page.reload();
  await page.getByRole('button', { name: 'Remove Sara Ahmed’s invitation' }).click();
  await expect(page.getByRole('button', { name: 'Keep' })).toBeFocused();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Signed invitations (2)' })).toBeFocused();
  await expect(page.getByText('Sara Ahmed’s invitation was removed.')).toBeAttached();
  await guestPage.goto(href);
  await expect(guestPage).toHaveURL(new RegExp(`${link}$`));
  expect((await request.get(`${href}/card.jpg`)).status()).toBe(404);
  await guest.close();
  expect(errors).toEqual([]);
});
