'use client';

import Image from 'next/image';
import { useSay } from '@/components/language/LanguageProvider';
import styles from './Landing.module.css';

interface Photo {
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

/** The example couple as children: the two photos given, and the one made from them. */
export interface ChildhoodPhotos {
  readonly her: Photo;
  readonly him: Photo;
  readonly together: Photo;
}

/** What only Everlune does, shown with the example couple: two childhood photos become one. */
export function ChildhoodPortrait({ photos }: { readonly photos: ChildhoodPhotos }) {
  const say = useSay();
  const made = photos.together;
  const given = [
    {
      image: photos.her,
      alt: say({
        en: 'Layla as a little girl in a polka-dot dress',
        ar: 'ليلى طفلةً بفستان منقّط',
      }),
      caption: say({ en: 'Layla’s photo', ar: 'صورة ليلى' }),
    },
    {
      image: photos.him,
      alt: say({
        en: 'Omar as a little boy playing in autumn leaves',
        ar: 'عمر طفلًا يلعب بين أوراق الخريف',
      }),
      caption: say({ en: 'Omar’s photo', ar: 'صورة عمر' }),
    },
  ];
  return (
    <section
      id="portrait"
      className={`${styles['section']} ${styles['portraitSection']}`}
      aria-labelledby="portrait-title"
    >
      <h2 id="portrait-title" className={styles['title']}>
        {say({
          en: 'Two childhood photos become one.',
          ar: 'صورتان من الطفولة تصبحان صورة واحدة.',
        })}
      </h2>
      <p className={styles['text']}>
        {say({
          en: 'Give us a photo of each of you as children. We bring you side by side, and your story opens there.',
          ar: 'أعطنا صورة لكل منكما في طفولته. نجمعكما جنبًا إلى جنب، ومن هناك تبدأ حكايتكما.',
        })}
      </p>
      <div className={styles['portrait']}>
        {given.map(({ image, alt, caption }) => (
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
            alt={say({
              en: 'Layla and Omar as children, sitting side by side on a garden bench',
              ar: 'ليلى وعمر في طفولتهما، جنبًا إلى جنب على مقعد في حديقة',
            })}
            width={made.width}
            height={made.height}
            sizes="(min-width: 52rem) 640px, 90vw"
          />
          <figcaption>
            {say({ en: 'Their portrait, made with AI', ar: 'صورتهما معًا، بالذكاء الاصطناعي' })}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
