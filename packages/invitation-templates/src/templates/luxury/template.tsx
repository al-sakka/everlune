import { defineReactTemplate, type FrameProps } from '@everlune/invitation-react';
import { Children, Fragment } from 'react';
import { stylesheet } from './stylesheet';
import styles from './luxury.styles';
import { Divider } from './ornaments';
import {
  Closing,
  Corners,
  Couple,
  CountdownSection,
  Details,
  Gallery,
  Hero,
  Location,
  Rsvp,
  Schedule,
  Story,
} from './sections';

/**
 * Layout: a full-bleed ceremonial hero, followed by an engraved card (double gold frame,
 * corner flourishes) holding every other section, separated by ornamental dividers.
 * The hero is required and the order is curated (`allowReorder: false`), so the first
 * rendered child is always the hero.
 */
function Frame({ context, children }: FrameProps) {
  const nodes = Children.toArray(children);
  const hasHero = context.sections[0]?.type === 'hero';
  const hero = hasHero ? nodes[0] : null;
  const rest = hasHero ? nodes.slice(1) : nodes;

  return (
    <main className={styles.page}>
      {hero}
      {rest.length > 0 && (
        <div className={styles.card}>
          <div className={styles.cardFrame} aria-hidden="true" />
          <Corners />
          {rest.map((node, index) => (
            <Fragment key={index}>
              {index > 0 && <Divider className={`${styles.divider} ${styles.ornament}`} />}
              {node}
            </Fragment>
          ))}
        </div>
      )}
    </main>
  );
}

/** Luxury implementation. Loaded lazily by the registry; never imported eagerly. */
export default defineReactTemplate({
  stylesheet,
  Frame,
  sections: {
    hero: Hero,
    countdown: CountdownSection,
    couple: Couple,
    story: Story,
    details: Details,
    schedule: Schedule,
    location: Location,
    gallery: Gallery,
    rsvp: Rsvp,
    closing: Closing,
  },
});
