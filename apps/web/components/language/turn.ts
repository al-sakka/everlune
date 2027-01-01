import { flushSync } from 'react-dom';
import type { Language } from '@/lib/language';
import { pictureIn } from '@/lib/showcase-templates';
import { isWeak } from '@/lib/weak-device';
import { markDocument, rememberLanguage } from './LanguageProvider';
import { chooseLanguage } from './store';

/** How long to wait for the other language's fonts and pictures before turning anyway. */
const WARM_MS = 700;
/** How long an example may take to arrive in the other language: the page stands still meanwhile. */
const ARRIVAL_MS = 2500;

const FONTS: Readonly<Record<Language, readonly string[]>> = {
  en: ['--el-font-src-marcellus'],
  ar: ['--site-font-arabic-display', '--site-font-arabic'],
};
const SAMPLE: Readonly<Record<Language, string>> = { en: 'Everlune', ar: 'دعوة زفاف' };

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Downloads the other alphabet's fonts, so the page never appears in one font and changes to
 * another.
 */
const warmFonts = async (language: Language): Promise<void> => {
  const style = getComputedStyle(document.documentElement);
  const families = FONTS[language].map((name) => style.getPropertyValue(name).trim());
  await Promise.all(
    families
      .filter(Boolean)
      .map((family) => document.fonts.load(`400 16px ${family}`, SAMPLE[language])),
  );
};

/** The pictures of invitations on the screen now, as they are in the other language. */
const warmPictures = async (language: Language): Promise<void> => {
  const seen = [...document.images].filter((image) => {
    const box = image.getBoundingClientRect();
    return box.width > 0 && box.bottom > 0 && box.top < window.innerHeight;
  });
  await Promise.all(
    seen.map(async ({ currentSrc }) => {
      const src = pictureIn(decodeURIComponent(currentSrc), language);
      if (!src) return;
      const picture = new Image();
      picture.src = src;
      await picture.decode().catch(() => undefined);
    }),
  );
};

/**
 * What the page needs to appear whole in `language`. Starts as soon as someone reaches for the
 * switch; the browser keeps what it has.
 */
export const warm = async (language: Language): Promise<void> => {
  await Promise.all([warmFonts(language), warmPictures(language)]);
};

/**
 * Keeps what the visitor is looking at in place: the other language is longer or shorter. A switch
 * that is part of the page (the footer's) is held itself: it is under their finger.
 */
const holdPlace = (button: HTMLElement) => {
  if (window.scrollY < 8) return () => undefined;
  if (button.closest('footer')) {
    const { top } = button.getBoundingClientRect();
    return () => {
      window.scrollBy({
        top: button.getBoundingClientRect().top - top,
        behavior: 'instant',
      });
    };
  }
  const middle = window.innerHeight / 2;
  const seen = document
    .elementsFromPoint(window.innerWidth / 2, middle)
    .find((element) => element.closest('main, footer') && !element.closest('header'));
  const held = seen?.closest('li, figure, section, form, footer, main > *') ?? seen;
  if (!held) return () => undefined;
  const before = held.getBoundingClientRect();
  // The same share of the element stays at the middle of the screen.
  const share = before.height > 0 ? (middle - before.top) / before.height : 0;
  return () => {
    if (!held.isConnected) return;
    const after = held.getBoundingClientRect();
    window.scrollBy({ top: after.top + share * after.height - middle, behavior: 'instant' });
  };
};

/** Parts that travel to their new place by themselves (`data-glide`), when they can be seen. */
const nameGliding = () => {
  const named: HTMLElement[] = [];
  const taken = new Set<string>();
  for (const element of document.querySelectorAll<HTMLElement>('[data-glide]')) {
    const name = element.dataset['glide'];
    const box = element.getBoundingClientRect();
    const seen = box.width > 0 && box.bottom > 0 && box.top < window.innerHeight;
    if (!name || !seen || taken.has(name)) continue;
    taken.add(name);
    element.style.viewTransitionName = `language-${name}`;
    named.push(element);
  }
  return () => {
    for (const element of named) element.style.viewTransitionName = '';
  };
};

/** Resolves when the example on the page is in `language` (components/showcase/ShowcasePage). */
const exampleArrives = async (language: Language) => {
  const here = () =>
    document.querySelector<HTMLElement>('[data-example-language]')?.dataset['exampleLanguage'];
  if (here() === undefined || here() === language) return;
  await new Promise<void>((resolve) => {
    const observer = new MutationObserver(() => {
      if (here() !== language) return;
      done();
    });
    const timer = setTimeout(() => {
      done();
    }, ARRIVAL_MS);
    const done = () => {
      clearTimeout(timer);
      observer.disconnect();
      resolve();
    };
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-example-language'],
    });
  });
};

/** An example arrives as it will rest: its own entrance has been seen, and the moonlight is one. */
const settleEntrances = () => {
  if (!document.querySelector('[data-example-language]')) return;
  for (const animation of document.getAnimations()) {
    const lasts = animation.effect?.getComputedTiming().endTime;
    // Scrolling drives the others, and some never end.
    if (animation.timeline === document.timeline && lasts !== Infinity) animation.finish();
  }
};

let turning = false;

/**
 * Turns the whole page to `language` without leaving it: what people typed, the film and the
 * place on the page all stay. The new page appears in moonlight that spreads from the switch,
 * while the header, the phone and the words cross to the side they belong on
 * (app/language-turn.css).
 */
export const turnLanguage = async (language: Language, button: HTMLElement): Promise<void> => {
  if (turning) return;
  turning = true;
  const root = document.documentElement;
  const turn = async () => {
    const keepPlace = holdPlace(button);
    flushSync(() => {
      chooseLanguage(language);
    });
    markDocument(language);
    keepPlace();
    // The new text can load another font subset and rewrap the policy above the footer.
    if (button.closest('footer') && document.fonts.status === 'loading') {
      await Promise.race([document.fonts.ready, wait(WARM_MS)]);
      keepPlace();
    }
  };
  try {
    rememberLanguage(language);
    await Promise.race([warm(language).catch(() => undefined), wait(WARM_MS)]);
    if (!('startViewTransition' in document)) {
      await turn();
      return;
    }

    const calm = isWeak() || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { left, top, width, height } = button.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const reach = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const light = () => {
      root.style.setProperty('--turn-x', `${String(x)}px`);
      root.style.setProperty('--turn-y', `${String(y)}px`);
      root.style.setProperty('--turn-reach', `${String(Math.ceil(reach))}px`);
      root.dataset['languageTurn'] = calm ? 'calm' : 'moon';
    };
    light();

    const unname = calm ? () => undefined : nameGliding();
    const glow = document.createElement('div');
    glow.className = 'language-glow';
    glow.setAttribute('aria-hidden', 'true');
    const transition = document.startViewTransition(async () => {
      await turn();
      await exampleArrives(language);
      settleEntrances();
      // The other language's example comes with a layout of its own, which clears the root element.
      light();
      if (!calm) document.body.append(glow);
    });
    // Refused when the tab is hidden: the page still turned, only without the light.
    transition.ready.catch(() => undefined);
    await transition.finished.catch(() => undefined);
    unname();
    glow.remove();
  } finally {
    delete root.dataset['languageTurn'];
    for (const name of ['--turn-x', '--turn-y', '--turn-reach']) root.style.removeProperty(name);
    turning = false;
  }
};
