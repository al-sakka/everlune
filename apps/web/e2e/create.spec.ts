import { writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, devices, expect, test, type Page } from '@playwright/test';
import { confirmPayment, signIn, signInAndPay } from './checkout';
import { hasHorizontalOverflow, revealRsvpButton, settleAnimations, trackErrors } from './helpers';

/*
 * The invitation form end to end: a couple signs in with Google, pays, fills in every step and
 * gets a live link that guests can open. Runs against the local platform (SQLite and files under
 * apps/web/.data), with Google, Paymob and Workers AI replaced by local stand-ins (e2e/mocks).
 */

const audit = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready);
  await settleAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // Paymob's own payment form is a third-party widget.
    .exclude('#paymob-pixel')
    .analyze();
  return results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
};

const next = (page: Page) => page.getByRole('button', { name: 'Continue' }).click();

const step = (page: Page, title: string) =>
  expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();

/** The site's showcase photos are served from the cloud, not the repo: download one to upload. */
const showcasePhoto = async (request: APIRequestContext, name: string) => {
  const response = await request.get(`/showcase-photos/${name}`);
  expect(response.status(), `/showcase-photos/${name}`).toBe(200);
  const file = test.info().outputPath(name);
  writeFileSync(file, await response.body());
  return file;
};

test('the welcome, sign-in, payment and first step are accessible', async ({ page, request }) => {
  // Coming from an example: its design is remembered through sign-in and payment.
  await page.goto('/create?template=voyage&mode=dark');
  await expect(page.getByText('Voyage, dark')).toBeVisible();
  expect(await audit(page)).toEqual([]);
  await page.getByRole('link', { name: 'Begin' }).click();
  await page.waitForURL(/\/sign-in/);
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);

  const email = await signIn(page);
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await confirmPayment(request, email);
  await page.waitForURL(/\/create\/[a-z0-9]+$/, { timeout: 20_000 });

  await step(page, 'The couple');
  await next(page);
  await expect(page.getByRole('alert').first()).toBeVisible();
  // Continue is blocked and focus lands on the first field that needs attention.
  await step(page, 'The couple');
  await expect(page.getByLabel('Full name').first()).toBeFocused();
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);

  await page.goto(`${page.url().split('#')[0] ?? ''}#look`);
  await step(page, 'The look');
  await expect(page.getByRole('radio', { name: /^Voyage/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /^Dark/ })).toBeChecked();
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);
});

/** The account's menu on phones, its buttons side by side on larger screens. */
const openAccount = async (page: Page) => {
  const toggle = page.getByRole('button', { name: 'Your account' });
  const signOut = page.getByRole('button', { name: 'Sign out' });
  await expect(toggle.or(signOut).first()).toBeVisible();
  if (await toggle.isVisible()) await toggle.click();
  await expect(signOut).toBeVisible();
  return signOut;
};

test('the account is in reach on every site screen, and signing out is safe', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const account = page.getByRole('button', { name: /^(Your account|Sign out)$/ });
  // Asked and answered: signed out, there is nothing to show.
  const answered = page.waitForResponse('**/api/session');
  await page.goto('/');
  expect(await (await answered).json()).toEqual({ signedIn: false });
  await expect(account).toHaveCount(0);

  await signInAndPay(page, request);
  const editor = page.url();
  const id = new URL(editor).pathname.split('/').at(-1) ?? '';
  for (const path of [
    '/account',
    `/account/guests/${id}`,
    '/checkout',
    '/create',
    '/privacy',
    '/terms',
    '/refunds',
    '/',
  ]) {
    await page.goto(path);
    await openAccount(page);
    if (path !== '/account')
      await expect(
        page.locator('header').getByRole('link', { name: 'My invitations' }),
        path,
      ).toBeVisible();
    expect(await hasHorizontalOverflow(page), path).toBe(false);
  }
  // Escape closes the menu and hands the keyboard back.
  const toggle = page.getByRole('button', { name: 'Your account' });
  if (await toggle.isVisible()) {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeHidden();
    await expect(toggle).toBeFocused();
  }

  // The live examples are the invitation alone.
  await page.goto('/showcase/floral');
  await expect(page.getByRole('link', { name: 'Everlune home' })).toBeVisible();
  await expect(account).toHaveCount(0);

  // An edit that cannot be saved keeps the couple signed in, and says so.
  await page.goto(editor);
  await page.route('**/create/**', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.fallback(),
  );
  await page.getByLabel('Full name').first().fill('Layla Haddad');
  await (await openAccount(page)).click();
  await expect(page.getByText('You’re still signed in')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
  expect(await audit(page)).toEqual([]);
  await page.unroute('**/create/**');
  await page.getByRole('button', { name: 'Try again' }).click();
  const goodbye = page.getByRole('status').filter({ hasText: 'You’re signed out.' });
  await expect(goodbye).toBeVisible();
  // Said once: the address is clean again, and the message leaves by itself.
  await page.waitForURL(/\/create$/);
  await expect(goodbye).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expect(account).toHaveCount(0);
  await page.goto('/account');
  await page.waitForURL(/\/sign-in/);

  // Public pages stay where they are.
  await page.goto('/create');
  await signInAndPay(page, request);
  await page.goto('/');
  await (await openAccount(page)).click();
  await expect(page.locator('[popover]', { hasText: 'You’re signed out.' })).toBeInViewport();
  await expect(account).toHaveCount(0);
  await expect(page.locator('header').getByRole('link', { name: 'Everlune home' })).toBeFocused();
  expect(new URL(page.url()).pathname).toBe('/');
  await page.goto('/account');
  await page.waitForURL(/\/sign-in/);
});

test('a couple can create an invitation and publish its link', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  await signInAndPay(page, request);
  // From the editor on: Paymob's widget on the payment page is a third party, with its own logs.
  const errors = trackErrors(page);

  await step(page, 'The couple');
  await page.getByLabel('Full name').first().fill('Layla Haddad');
  await page.getByLabel('Full name').nth(1).fill('Omar Khalil');
  await next(page);

  await step(page, 'The day');
  await page.getByLabel('Date').fill('2031-06-12');
  await page.getByLabel('Guests arrive').fill('18:30');
  await page.getByLabel('Venue', { exact: true }).fill('The Pearl Garden');
  await page.getByLabel('Address').fill('Jumeirah Beach Road, Dubai');
  await next(page);

  await step(page, 'Photos');
  await page.setInputFiles('#f-hero-photo', await showcasePhoto(request, 'hero.jpg'));
  await page.setInputFiles('#f-couple-bridePhoto', await showcasePhoto(request, 'bride.jpg'));
  await page.setInputFiles('#f-couple-groomPhoto', await showcasePhoto(request, 'groom.jpg'));
  await expect(page.locator('main img[src^="/media/"]')).toHaveCount(3, { timeout: 30_000 });
  await next(page);

  await step(page, 'Your story');
  await page.getByLabel('Your story').fill('Two children who grew up a few streets apart.');
  await page.setInputFiles('#f-childhood-bride', await showcasePhoto(request, 'bride.jpg'));
  await page.setInputFiles('#f-childhood-groom', await showcasePhoto(request, 'groom.jpg'));
  await expect(page.locator('main img[src^="/media/"]')).toHaveCount(2, { timeout: 30_000 });
  await page.getByRole('switch', { name: 'I have permission to use these photos' }).check();
  await next(page);

  await step(page, 'Details');
  await next(page);

  await step(page, 'RSVP & farewell');
  // Guests reply in the invitation itself; this couple lets each guest bring up to 5 people.
  await expect(page.getByRole('switch', { name: 'Ask guests to reply' })).toBeChecked();
  await expect(page.getByRole('group', { name: 'People per reply' })).toContainText('4');
  await page.getByRole('button', { name: 'More people' }).click();
  await expect(page.getByRole('group', { name: 'People per reply' })).toContainText('5');
  await next(page);

  await step(page, 'Gift ideas');
  await page.getByRole('switch', { name: 'Offer gift ideas' }).check();
  // Offering ideas without saying what they love is not enough.
  await next(page);
  await expect(page.getByRole('alert').first()).toContainText('Choose at least one thing');
  await page
    .getByRole('group', { name: 'Choose what fits best' })
    .nth(1)
    .getByText('Coffee & tea')
    .click();
  await page.getByLabel('Anything else').nth(1).fill('Already has an espresso machine.');
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);
  await next(page);

  await step(page, 'The look');
  await expect(page.getByRole('radio', { name: /^Floral/ })).toBeChecked();
  const lightAndDark = page.getByRole('group', { name: 'Mood' }).locator('img');
  const floral = await lightAndDark.first().elementHandle();
  await page.getByText('Pearl', { exact: true }).click();
  // The light and dark pictures are Pearl's, in new elements: Floral's never linger in them.
  await expect(lightAndDark.first()).toHaveAttribute('src', /\/pearl\.webp$/);
  await expect(lightAndDark.last()).toHaveAttribute('src', /\/pearl-dark\.webp$/);
  expect(await floral.evaluate((el) => el.isConnected)).toBe(false);
  await page.getByText('Dark', { exact: true }).click();
  await page.getByRole('button', { name: 'Review', exact: true }).click();

  await step(page, 'Review & publish');
  await expect(page.locator('#f-slug')).not.toHaveValue('', { timeout: 10_000 });
  expect(await page.locator('#f-slug').inputValue()).toMatch(/^layla-and-omar/);
  // Projects run in parallel with the same names, so each picks its own link.
  const slug = `e2e-${String(Date.now())}-${String(test.info().parallelIndex)}`;
  await page.locator('#f-slug').fill(slug);
  await expect(page.getByText('This link is available.')).toBeVisible({ timeout: 10_000 });

  // Showing the invitation in Everlune's ads is the couple's choice, never assumed.
  const ads = page.getByRole('switch', { name: /Everlune may show our invitation/ });
  await expect(ads).not.toBeChecked();
  await ads.check();
  expect(await hasHorizontalOverflow(page)).toBe(false);
  expect(await audit(page)).toEqual([]);

  await page.getByRole('button', { name: 'Publish invitation' }).click();
  await expect(page.getByRole('heading', { name: 'Your invitation is live' })).toBeVisible({
    timeout: 20_000,
  });
  // The link is there at once; the portrait is painted meanwhile and joins the invitation.
  await expect(page.getByText('We are painting the two of you as children.')).toBeVisible();
  const link = page.getByRole('link', { name: 'Open invitation' });
  await expect(link).toHaveAttribute('href', new RegExp(`/i/${slug}$`));
  const href = await link.getAttribute('href');
  if (!href) throw new Error('No invitation link');
  await expect(page.getByRole('img', { name: 'Layla & Omar as children' })).toBeVisible({
    timeout: 20_000,
  });
  expect(await audit(page)).toEqual([]);

  // A guest opens their personal link on a phone and replies for three people.
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13'];
  const guest = await browser.newContext({
    viewport,
    userAgent,
    deviceScaleFactor,
    isMobile,
    hasTouch,
  });
  const guestPage = await guest.newPage();
  const guestErrors = trackErrors(guestPage);
  const response = await guestPage.goto(`${href}?to=${encodeURIComponent('Sara Ahmed')}`);
  expect(response?.status()).toBe(200);
  const html = await response?.text();
  expect(html).toContain('Layla');
  expect(html).toContain('Layla &amp; Omar as children');
  await expect(guestPage.locator('[data-template="pearl"]')).toHaveCount(1);
  await guestPage.getByRole('button', { name: 'Open the invitation' }).click({ force: true });
  await expect(guestPage.locator('.sw-world')).toBeVisible({ timeout: 6000 });

  await (await revealRsvpButton(guestPage)).click();
  // The sheet is named by its heading, which becomes the thank-you once the reply is sent.
  const sheet = guestPage.getByRole('dialog');
  await expect(sheet).toHaveAccessibleName('Will you join us?');
  // The personal link fills in the name.
  await expect(sheet.getByLabel('Your name')).toHaveValue('Sara Ahmed');
  await sheet.getByRole('button', { name: 'Send reply' }).click();
  await expect(sheet.getByRole('alert')).toHaveText('Please choose whether you can come.');
  await sheet.getByText('Joyfully accept').click();
  await sheet.getByRole('button', { name: 'One guest more' }).click();
  await sheet.getByRole('button', { name: 'One guest more' }).click();
  await expect(sheet.getByText('Including you, up to 5')).toBeVisible();
  await sheet.getByLabel('A note for the couple').fill('So happy for you both!');
  await sheet.getByRole('button', { name: 'Send reply' }).click();
  await expect(sheet.getByText('Thank you, Sara Ahmed!')).toBeFocused({ timeout: 10_000 });
  await expect(sheet.getByText('We have saved 3 seats.', { exact: false })).toBeVisible();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(sheet).toBeHidden();
  await expect(guestPage.getByText('You are coming · 3')).toBeVisible();

  // The same phone can change its reply: it updates the one row rather than adding another.
  await guestPage.reload();
  await (await revealRsvpButton(guestPage)).click();
  await sheet.getByRole('button', { name: 'Change my reply' }).click();
  await sheet.getByRole('button', { name: 'One guest fewer' }).click();
  await sheet.getByRole('button', { name: 'Update reply' }).click();
  await expect(sheet.getByText('We have saved 2 seats.', { exact: false })).toBeVisible({
    timeout: 10_000,
  });

  // Beside the reply, the guest gets a short list of gifts for the groom, then a different one.
  await sheet.getByRole('button', { name: 'Done' }).click();
  expect(await guestPage.content()).not.toContain('espresso');
  // They were written when the invitation was published: the guest never waits for the AI.
  const asked: string[] = [];
  guestPage.on('request', (request) => {
    if (request.url().endsWith('/gifts')) asked.push(request.method());
  });
  await guestPage.getByRole('button', { name: 'Gift ideas' }).click();
  await expect(sheet).toHaveAccessibleName('Find them a gift');
  await sheet.getByText('Omar', { exact: true }).click();
  await sheet.getByText('Small and thoughtful').click();
  await sheet.getByRole('button', { name: 'Suggest gifts' }).click();
  await expect(sheet.getByRole('heading', { name: 'Gift ideas' })).toBeFocused();
  await expect(sheet.getByRole('listitem')).toHaveCount(5);
  await expect(sheet.getByRole('heading', { name: 'Coffee & tea gift 1' })).toBeVisible();
  await settleAnimations(guestPage);
  const giftAudit = await new AxeBuilder({ page: guestPage }).include('dialog').analyze();
  expect(giftAudit.violations.map((v) => v.id)).toEqual([]);
  await sheet.getByRole('button', { name: 'Show more ideas' }).click();
  // Joined to the ones already there, and the keyboard is at the first new one.
  await expect(sheet.getByRole('heading', { name: 'Coffee & tea gift 6' })).toBeFocused();
  await expect(sheet.getByRole('listitem')).toHaveCount(10);
  // The third round is the last of the fifteen.
  await sheet.getByRole('button', { name: 'Show more ideas' }).click();
  await expect(sheet.getByRole('heading', { name: 'Coffee & tea gift 11' })).toBeFocused();
  await expect(sheet.getByRole('button', { name: 'Show more ideas' })).toHaveCount(0);
  await expect(sheet.getByText('Those are all our ideas.')).toBeVisible();
  // The way out stays in view, however long the list.
  await expect(sheet.getByRole('button', { name: 'Close' })).toBeInViewport();
  expect(asked).toEqual(['GET']);
  // A new answer clears the list made for the old one.
  await sheet.getByText('Layla', { exact: true }).click();
  await expect(sheet.getByRole('listitem')).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
  await expect(guestPage.getByRole('button', { name: 'Gift ideas' })).toBeFocused();

  expect(guestErrors).toEqual([]);
  await guest.close();

  await page.goto('/account');
  await expect(page.getByText('Live').first()).toBeVisible();
  await expect(page.getByText('2 guests coming')).toBeVisible();
  await page.getByRole('link', { name: 'Guests' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Layla');
  const totals = page.getByRole('region', { name: 'Totals' });
  await expect(totals).toContainText('2');
  await expect(totals).toContainText('guests coming');
  await expect(page.getByText('Sara Ahmed')).toHaveCount(1);
  await expect(page.getByText('So happy for you both!')).toBeVisible();
  expect(await audit(page)).toEqual([]);
  expect(await hasHorizontalOverflow(page)).toBe(false);
  const csv = await page.request.get(
    (await page.getByRole('link', { name: 'Export' }).getAttribute('href')) ?? '',
  );
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect(await csv.text()).toContain('Sara Ahmed,Coming,2');
  expect(errors).toEqual([]);
});

test('a portrait that fails is never lost, and gallery photos can be moved and put back', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  await signInAndPay(page, request);
  const editor = page.url();
  const goTo = async (id: string, title: string) => {
    await page.locator(`a[href="#${id}"]`).click();
    await step(page, title);
  };
  await page.getByLabel('Full name').first().fill('Layla Haddad');
  await page.getByLabel('Full name').nth(1).fill('Omar Khalil');
  await goTo('day', 'The day');
  await page.getByLabel('Date').fill('2031-06-12');
  await page.getByLabel('Guests arrive').fill('18:30');
  await page.getByLabel('Venue', { exact: true }).fill('The Pearl Garden');
  await page.getByLabel('Address').fill('Jumeirah Beach Road, Dubai');
  const [bride, groom, hero] = [
    await showcasePhoto(request, 'bride.jpg'),
    await showcasePhoto(request, 'groom.jpg'),
    await showcasePhoto(request, 'hero.jpg'),
  ];
  await goTo('story', 'Your story');
  await page.getByLabel('Your story').fill('Two children who grew up a few streets apart.');
  await page.setInputFiles('#f-childhood-bride', bride);
  await page.setInputFiles('#f-childhood-groom', groom);
  await expect(page.locator('main img[src^="/media/"]')).toHaveCount(2, { timeout: 30_000 });
  await page.getByRole('switch', { name: 'I have permission to use these photos' }).check();

  await goTo('details', 'Details');
  await page.locator('input[type=file][multiple]').setInputFiles([bride, groom, hero]);
  const photos = page.getByRole('list', { name: 'Gallery photos' }).locator('img');
  await expect(photos).toHaveCount(3, { timeout: 30_000 });
  const order = () => photos.evaluateAll((all) => all.map((img) => img.getAttribute('src')));
  const before = await order();
  // At the end of the row the pressed arrow is disabled: the photo's other one takes over.
  await page.getByRole('button', { name: 'Move photo 2 later' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Move photo 3 earlier' })).toBeFocused();
  await expect(page.getByText('Photo moved to 3 of 3')).toBeAttached();
  const moved = await order();
  expect(moved).toEqual([before[0], before[2], before[1]]);
  await page.getByRole('button', { name: 'Remove photo 2' }).press('Enter');
  await expect(photos).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
  await page.getByRole('button', { name: 'Undo' }).press('Enter');
  await expect(photos).toHaveCount(3);
  expect(await order()).toEqual(moved);
  // The only photo left has no arrow to go to.
  await page.getByRole('button', { name: 'Remove photo 3' }).press('Enter');
  await page.getByRole('button', { name: 'Remove photo 2' }).press('Enter');
  await page.getByRole('button', { name: 'Remove photo 1' }).press('Enter');
  await expect(photos).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Remove photo 1' })).toBeFocused();

  await page.route('**/api/portrait', (route) => route.abort());
  await goTo('review', 'Review & publish');
  await expect(page.locator('#f-slug')).not.toHaveValue('', { timeout: 10_000 });
  await page
    .locator('#f-slug')
    .fill(`e2e-p-${String(Date.now())}-${String(test.info().parallelIndex)}`);
  await expect(page.getByText('This link is available.')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Publish invitation' }).click();
  await expect(page.getByRole('heading', { name: 'Your invitation is live' })).toBeVisible({
    timeout: 20_000,
  });
  const missing = page.getByText('the portrait of you two as children is missing');
  await expect(missing).toBeInViewport();
  expect(await audit(page)).toEqual([]);

  // It follows the couple around the editor.
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(missing).toBeVisible();
  await goTo('story', 'Your story');
  await expect(missing).toBeVisible();

  // The next visit carries on by itself.
  await page.unroute('**/api/portrait');
  await page.goto('/account');
  await page.goto(`${editor}#story`);
  await expect(page.getByText('We are painting the two of you as children.')).toBeVisible();
  await expect(
    page.getByRole('img', { name: 'Your portrait: the two of you as children' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(missing).toHaveCount(0);
  // Done once: opening the editor again has nothing left to paint.
  const asked: string[] = [];
  page.on('request', (sent) => {
    if (sent.url().endsWith('/api/portrait')) asked.push(sent.method());
  });
  await page.reload();
  await expect(
    page.getByRole('img', { name: 'Your portrait: the two of you as children' }),
  ).toBeVisible();
  expect(asked).toEqual([]);
});
