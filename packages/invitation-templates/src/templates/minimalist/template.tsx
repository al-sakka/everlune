import { defineReactTemplate, type FrameProps } from '@everlune/invitation-react';
import { stylesheet } from './stylesheet';
import styles from './minimalist.styles';
import {
  Closing,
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

function Frame({ children }: FrameProps) {
  return <main className={styles.page}>{children}</main>;
}

/** Minimalist implementation. Loaded lazily by the registry; never imported eagerly. */
export default defineReactTemplate({
  stylesheet,
  Frame,
  sections: {
    hero: Hero,
    couple: Couple,
    story: Story,
    countdown: CountdownSection,
    details: Details,
    schedule: Schedule,
    location: Location,
    gallery: Gallery,
    rsvp: Rsvp,
    closing: Closing,
  },
});
