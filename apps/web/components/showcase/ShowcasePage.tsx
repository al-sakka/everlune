import { InvitationView } from '@everlune/invitation-react';
import Link from 'next/link';
import { reportInvitationError } from '@/lib/pipeline';
import { PRICE } from '@/lib/pricing';
import { loadShowcase, SHOWCASE_SAMPLE_ID } from '@/lib/showcase';
import {
  createHref,
  SHOWCASE_TEMPLATES,
  showcaseHref,
  type ShowcaseTemplateId,
} from '@/lib/showcase-templates';
import styles from './Showcase.module.css';
import { TemplateSwitcher } from './TemplateSwitcher';

const STEPS = [
  {
    title: 'Tell your story',
    text: 'Your names, how you met and the moments that brought you here.',
  },
  {
    title: 'Add your photos',
    text: 'They become the scenes of your story, from the very beginning to your wedding day.',
  },
  {
    title: 'Share one link',
    text: 'Guests open it on any phone: the date, the venue, directions and RSVP in one place.',
  },
] as const;

/** A template's full live example, followed by the invitation to create one. */
export async function ShowcasePage({ template }: { readonly template: ShowcaseTemplateId }) {
  const result = await loadShowcase(template);
  if (!result.ok) {
    reportInvitationError(result.error, { showcase: template, sample: SHOWCASE_SAMPLE_ID });
    throw new Error('Showcase unavailable');
  }
  const { context, template: view } = result.value;
  // Overscroll and the area behind the floating switcher match the invitation's palette.
  // The value is a validated theme colour token.
  const background = context.theme.tokens.colors.background;

  return (
    <>
      <style>{`html{background-color:${background}}`}</style>
      <TemplateSwitcher current={template} />
      <InvitationView context={context} template={view} />
      <section className={styles['ending']} aria-labelledby="showcase-cta" data-showcase-ending>
        <div className={styles['endingInner']}>
          <p className={styles['eyebrow']}>Everlune</p>
          <h2 id="showcase-cta" className={styles['headline']}>
            Want an invitation like this?
          </h2>
          <p className={styles['lead']}>
            Your names, your story and your photos, told as a cinematic scroll your guests will
            remember.
          </p>
          <ol className={styles['steps']}>
            {STEPS.map((step) => (
              <li key={step.title} className={styles['step']}>
                <h3 className={styles['stepTitle']}>{step.title}</h3>
                <p className={styles['stepText']}>{step.text}</p>
              </li>
            ))}
          </ol>
          <p className={styles['price']}>
            <span className={styles['priceAmount']}>{PRICE.amount}</span>{' '}
            <span className={styles['priceCurrency']}>{PRICE.currency}</span>
            <span className={styles['priceNote']}>
              per invitation · one link for all your guests
            </span>
          </p>
          <Link href={createHref(template)} className={styles['cta']} prefetch={false}>
            Create your invitation
          </Link>
          <p className={styles['templates']}>
            Floral, in light or dark:{' '}
            {SHOWCASE_TEMPLATES.map((item, index) => (
              <span key={item.id}>
                {index > 0 && ' · '}
                {item.id === template ? (
                  <span aria-current="page">{item.label}</span>
                ) : (
                  <Link href={showcaseHref(item.id)}>{item.label}</Link>
                )}
              </span>
            ))}
          </p>
        </div>
      </section>
    </>
  );
}
