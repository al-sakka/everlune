import { SHOWCASE_IMAGES } from '@everlune/fixtures';
import Image from 'next/image';
import styles from './Landing.module.css';

const GIVEN = [
  {
    image: SHOWCASE_IMAGES['childhood-her'],
    alt: 'Layla as a little girl in a polka-dot dress',
    caption: 'Layla’s photo',
  },
  {
    image: SHOWCASE_IMAGES['childhood-him'],
    alt: 'Omar as a little boy playing in autumn leaves',
    caption: 'Omar’s photo',
  },
] as const;

/** What only Everlune does, shown with the example couple: two childhood photos become one. */
export function ChildhoodPortrait() {
  const made = SHOWCASE_IMAGES['childhood-together'];
  return (
    <section
      id="portrait"
      className={`${styles['section']} ${styles['portraitSection']}`}
      aria-labelledby="portrait-title"
    >
      <h2 id="portrait-title" className={styles['title']}>
        Two childhood photos become one.
      </h2>
      <p className={styles['text']}>
        Give us a photo of each of you as children. We bring you side by side, and your story opens
        there.
      </p>
      <div className={styles['portrait']}>
        {GIVEN.map(({ image, alt, caption }) => (
          <figure key={image.src} className={styles['portraitGiven']}>
            <Image
              src={image.src}
              alt={alt}
              width={image.width}
              height={image.height}
              sizes="208px"
            />
            <figcaption>{caption}</figcaption>
          </figure>
        ))}
        <figure className={styles['portraitMade']}>
          <Image
            src={made.src}
            alt="Layla and Omar as children, sitting side by side on a garden bench"
            width={made.width}
            height={made.height}
            sizes="(min-width: 52rem) 640px, 90vw"
          />
          <figcaption>Their portrait, made with AI</figcaption>
        </figure>
      </div>
    </section>
  );
}
