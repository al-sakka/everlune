import { type APIRequestContext, expect, test, type Page } from '@playwright/test';
import { signInAndPay } from './checkout';
import { audit, hasHorizontalOverflow, TEMPLATES, trackErrors } from './helpers';

/*
 * English and Arabic: the switch on every page, the addresses each language has, and an
 * invitation made in Arabic from the form to the guest's phone.
 */

const language = (page: Page) => page.locator('html').getAttribute('lang');

/** Turns the page with its switch, and waits until the moonlight has passed. */
const turnTo = async (page: Page, name: 'English' | 'العربية') => {
  await page.getByRole('button', { name, exact: true }).first().click();
  await expect(page.locator('html')).toHaveAttribute('lang', name === 'English' ? 'en' : 'ar');
  await expect(page.locator('html')).not.toHaveAttribute('data-language-turn');
};

const speakArabic = (page: Page) =>
  page
    .context()
    .addCookies([
      { name: 'everlune-language', value: 'ar', url: test.info().project.use.baseURL ?? '' },
    ]);

/** Latin words an Arabic page may show: names of things, which are the same in every language. */
const NAMES =
  /Everlune|WhatsApp|Google|Apple|InstaPay|Discord|English|Gmail|Facebook|Cloudflare|Resend|Paymob|IBAN|EN\b|\S+@\S+|https?:\S*|\S+\.\w+\S*/g;

const englishLeft = (page: Page) =>
  page.evaluate(() => {
    const texts: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement;
      if (!parent || parent.closest('script, style, noscript, [lang="en"], [dir="ltr"], bdi'))
        continue;
      texts.push(walker.currentNode.textContent ?? '');
    }
    for (const element of document.body.querySelectorAll('[aria-label], [placeholder], [alt]')) {
      for (const name of ['aria-label', 'placeholder', 'alt'])
        texts.push(element.getAttribute(name) ?? '');
    }
    return texts;
  });

const expectArabicOnly = async (page: Page) => {
  const left = (await englishLeft(page))
    .map((text) => text.replace(NAMES, '').trim())
    .filter((text) => /[A-Za-z]{3,}/.test(text));
  expect(left).toEqual([]);
};

test.describe('the switch', () => {
  test('turns the homepage in place, and the choice is kept', async ({ page }) => {
    await page.goto('/');
    await turnTo(page, 'العربية');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'دعوة زفافكما، مشهدًا بعد مشهد.',
    );
    expect(new URL(page.url()).pathname).toBe('/ar');
    await expect(page).toHaveTitle('Everlune · دعوات زفاف تروي حكايتكما');
    expect(await hasHorizontalOverflow(page)).toBe(false);
    await expectArabicOnly(page);

    // The next visit, and the pages with one address, are in Arabic too.
    await page.goto('/');
    expect(new URL(page.url()).pathname).toBe('/ar');
    await page.goto('/sign-in');
    expect(await language(page)).toBe('ar');
    await turnTo(page, 'English');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/[A-Za-z]/);
    await page.goto('/ar');
    await turnTo(page, 'English');
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('keeps the reader’s place, and what they typed', async ({ page }) => {
    await page.goto('/');
    const title = page.locator('#pricing h2');
    await title.evaluate((element) => {
      element.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('header [data-language-switch]')?.click();
    });
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).not.toHaveAttribute('data-language-turn');
    await expect(title).toBeInViewport();

    await page.goto('/sign-in');
    const email = page.locator('input[type="email"]');
    await email.fill('layla@example.com');
    await turnTo(page, 'English');
    await expect(email).toHaveValue('layla@example.com');
  });

  test('turns an example at the same moment of the story', async ({ page }) => {
    await page.goto('/showcase/pearl');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 8000 });
    await page.evaluate(() => {
      window.scrollTo({ top: 2400, behavior: 'instant' });
    });
    await turnTo(page, 'العربية');
    expect(new URL(page.url()).pathname).toBe('/ar/showcase/pearl');
    await expect(page.locator('[data-template="pearl"]')).toHaveAttribute('dir', 'rtl');
    // No envelope over the story they are in the middle of.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1500);
    await turnTo(page, 'English');
    expect(new URL(page.url()).pathname).toBe('/showcase/pearl');
  });

  test('works without motion, and from the keyboard', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/privacy');
    const toggle = page.getByRole('button', { name: 'العربية' }).first();
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'الخصوصية' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'English' }).first()).toBeFocused();
  });
});

for (const path of ['/', '/privacy']) {
  test(`${path}: the footer's switch stays where it is`, async ({ page }) => {
    await page.goto(path);
    const button = page.locator('footer [data-language-switch]');
    await button.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const before = await button.boundingBox();
    for (const lang of ['ar', 'en']) {
      await button.click();
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('html')).not.toHaveAttribute('data-language-turn');
      const after = await button.boundingBox();
      for (const side of ['x', 'y', 'width', 'height'] as const) {
        expect(Math.abs((after?.[side] ?? 0) - (before?.[side] ?? 0)), side).toBeLessThanOrEqual(1);
      }
    }
  });
}

test('a page the Back button brings back follows the language chosen since', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'العربية' }).first()).toBeVisible();
  await page.evaluate(() => {
    document.cookie = 'everlune-language=ar; path=/';
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page).toHaveURL(/\/ar$/);
});

test.describe('addresses', () => {
  const visit = async (
    request: APIRequestContext,
    path: string,
    headers: Record<string, string>,
  ) => {
    const response = await request.get(path, { headers, maxRedirects: 0 });
    return [response.status(), response.headers()['location'] ?? ''];
  };

  test('each language has its own, and first visits follow the browser', async ({ request }) => {
    const arabic = { 'accept-language': 'ar-EG,ar;q=0.9,en;q=0.8' };
    const english = { 'accept-language': 'en-GB,en;q=0.9,ar;q=0.8' };
    expect(await visit(request, '/', english)).toEqual([200, '']);
    expect((await visit(request, '/?ref=NOUR', arabic))[0]).toBe(307);
    expect((await visit(request, '/?ref=NOUR', arabic))[1]).toMatch(/\/ar\?ref=NOUR$/);
    expect((await visit(request, '/showcase/deco', arabic))[1]).toMatch(/\/ar\/showcase\/deco$/);
    // A choice wins over the browser.
    const chosen = { ...arabic, cookie: 'everlune-language=en' };
    expect(await visit(request, '/', chosen)).toEqual([200, '']);
    // One address per language: no copy of the English pages under /en.
    expect((await visit(request, '/en', english))[1]).toMatch(/\/$/);
    expect((await visit(request, '/fr', english))[0]).toBe(404);
  });

  test('search engines are told about both', async ({ page }) => {
    await page.goto('/ar');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/ar$/);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(1);
    await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveCount(1);
  });
});

test('every open page reads well in Arabic', async ({ page }) => {
  test.setTimeout(90_000);
  await speakArabic(page);
  for (const path of ['/ar', '/create', '/sign-in', '/privacy', '/terms', '/refunds']) {
    await page.goto(path);
    await expectArabicOnly(page);
    expect(await hasHorizontalOverflow(page), path).toBe(false);
    expect(await audit(page), path).toEqual([]);
  }
});

for (const template of TEMPLATES) {
  test(`the ${template} example is in Arabic`, async ({ page }) => {
    await page.goto(`/ar/showcase/${template}`);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 8000 });
    await expect(page.locator(`[data-template="${template}"]`)).toHaveAttribute('lang', 'ar');
    await expectArabicOnly(page);
    expect(await hasHorizontalOverflow(page)).toBe(false);
    expect(await audit(page)).toEqual([]);
  });
}

test('a couple makes an Arabic invitation on the Arabic site', async ({ page, request }) => {
  test.setTimeout(150_000);
  await signInAndPay(page, request);
  const errors = trackErrors(page);
  const id = new URL(page.url()).pathname.split('/').at(-1) ?? '';
  const full = page.getByLabel(/^(Full name|الاسم الكامل)$/);
  const shot = async (name: string) => {
    const folder = process.env['E2E_SHOTS'];
    const { name: project } = test.info().project;
    if (folder) await page.screenshot({ path: `${folder}/${project}-${name}.png`, fullPage: true });
  };

  // The form is in English and so is the invitation, until the couple says otherwise.
  await expect(page.getByRole('radio', { name: /English/ })).toBeChecked();
  await full.first().fill('ليلى أحمد حداد');
  await turnTo(page, 'العربية');
  // The site's language is not the invitation's: nothing they chose or typed has moved.
  await expect(full.first()).toHaveValue('ليلى أحمد حداد');
  await expect(page.getByRole('radio', { name: /English/ })).toBeChecked();
  await page.getByText('العربية', { exact: true }).last().click();
  await expect(page.getByRole('radio', { name: /العربية/ })).toBeChecked();
  await expect(page.getByText('كريمة السيد أحمد حداد وحرمه')).toBeVisible();
  await full.nth(1).fill('عمر خليل');
  await shot('couple');

  const next = () => page.getByRole('button', { name: 'متابعة' }).click();
  const check = async () => {
    // Next.js takes the title away for a moment when a publish refreshes the page.
    await expect(page).toHaveTitle(/Everlune/);
    await expectArabicOnly(page);
    expect(await hasHorizontalOverflow(page)).toBe(false);
    expect(await audit(page)).toEqual([]);
  };
  await check();
  await next();
  await next();
  await expect(page.getByRole('alert').first()).toHaveText('اختر تاريخ الزفاف');
  await page.getByLabel('التاريخ').fill('2031-06-12');
  await page.getByLabel('وصول الضيوف').fill('18:30');
  await page.getByLabel('المكان', { exact: true }).fill('حديقة اللؤلؤة');
  await page.getByLabel('العنوان').fill('شارع النيل\nالقاهرة، مصر');
  await shot('day');
  for (const step of ['photos', 'story', 'details', 'rsvp', 'gifts', 'look']) {
    await page.locator(`a[href="#${step}"]`).click();
    await check();
    await shot(step);
  }
  await page.locator('a[href="#review"]').click();
  const slug = `layla-ar-${String(Date.now())}-${String(test.info().parallelIndex)}`;
  // The suggested link comes first: arriving while this types, it would be joined to it.
  await expect(page.getByText('هذا الرابط متاح.')).toBeVisible({ timeout: 10_000 });
  await page.locator('#f-slug').fill(slug);
  await expect(page.locator('#f-slug')).toHaveValue(slug);
  await expect(page.getByText('هذا الرابط متاح.')).toBeVisible({ timeout: 10_000 });
  await check();
  await shot('review');
  await page.getByRole('button', { name: 'انشر الدعوة' }).click();
  await expect(page.getByRole('heading', { name: 'نُشرت دعوتك' })).toBeVisible({
    timeout: 20_000,
  });
  await check();
  await shot('live');
  const whatsapp = await page.getByRole('link', { name: 'شارك على واتساب' }).getAttribute('href');
  expect(decodeURIComponent(whatsapp ?? '')).toContain('زفاف ليلى وعمر');

  // What a guest receives is Arabic whatever language they browse in.
  const guest = await request.get(`/i/${slug}`, { headers: { 'accept-language': 'en' } });
  const html = await guest.text();
  expect(html).toMatch(/<html[^>]* lang="ar" dir="rtl"/);
  expect(html).toContain('ليلى');
  expect(html).not.toContain('Save the date');

  await page.goto(`/account/invite/${id}`);
  await page.getByRole('textbox').first().fill('سارة');
  await page.getByRole('button', { name: 'وقّع وأنشئ الدعوة' }).click();
  await expect(page.getByText('الدعوة موقّعة وجاهزة للإرسال')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
  await check();
  await shot('invite');

  await request.post(`/i/${slug}/rsvp`, {
    data: { name: 'سارة أحمد', attending: true, guests: 2, phone: '01012345678', note: 'مبروك' },
  });
  for (const path of ['/account', `/account/guests/${id}`]) {
    await page.goto(path);
    await check();
    await shot(path.split('/')[2] ?? path.slice(1));
  }
  expect(errors).toEqual([]);

  // The smallest phones still fit the whole header of someone signed in.
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/ar', '/account', `/create/${id}`]) {
    await page.goto(path);
    await expect(page.getByRole('button', { name: /حسابك|تسجيل الخروج/ }).first()).toBeVisible();
    expect(await hasHorizontalOverflow(page)).toBe(false);
    for (const part of await page
      .locator('header')
      .first()
      .locator('a:visible, button:visible')
      .all()) {
      await expect(part).toBeInViewport({ ratio: 1 });
    }
  }

  // Someone else's invitation, or none at all.
  await page.goto('/create/aaaaaaaaaaaa');
  await expect(page.getByRole('heading', { name: 'تعذّر العثور على الصفحة' })).toBeVisible();
  await check();
});
