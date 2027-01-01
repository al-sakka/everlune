# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Couples getting married in Egypt and the Gulf**, equally. They buy the invitation themselves, usually on a phone, fill it in with their own story and photos, and send the link to their guests on WhatsApp.
- **Their guests** (secondary). They open the link on whatever phone they have, new or old, read the date and venue, and reply.

## Product Purpose

Everlune turns a couple's names, story and photos into a cinematic wedding invitation at one link. The couple edits it, pays, publishes it and follows replies in a guest list. It succeeds when guests feel something before the day, reply without help, and want an invitation of their own.

## Positioning

Four things must stay true together:

1. The invitation unfolds like a film as guests scroll, from childhood to the wedding day.
2. The couple's two childhood photos become one AI portrait of them as children, side by side.
3. It works on any phone, old ones included: one link, RSVP and a guest list.
4. One low price for everything. No packages, no subscription.

## Operating Context

- Path: homepage or live example → sign in (Google, or a code by email) → checkout (Paymob, or InstaPay approved by hand) → editor → publish → share on WhatsApp, with everyone or one guest at a time by name.
- Payment comes before the editor and any AI work, because AI costs money per invitation.
- One payment covers one couple's wedding. After publishing, names can be corrected for 7 days and everything else changed until the wedding day ends (`lib/editor/edit-rules.ts`); the invitation's own link never changes. Invitations paid for before these limits have none.
- Guests reach Everlune through the "Made with Everlune" line, which gives them a discount. Planners, venues and photographers share referral codes.

## Capabilities and Constraints

- Seven designs (Floral, Celestial, Deco, Andalus, Pearl, Voyage, Dunes), each in light and dark.
- Countdown, venue map, schedule, gallery, calendar file, RSVP with guest list and CSV export, AI gift ideas for guests.
- Personal invitations: a signed link and a photo made out to one guest, as many guests as the couple likes (up to 600). The couple can sign by hand.
- Launch price: 199 EGP per invitation (`lib/pricing.ts`).
- Everything is in English and Arabic: the site, the editor, the emails and the invitations. The couple chooses their invitation's language on its own; the site's switch does not change it. What they write is never translated.
- Childhood photos stay private and are used only for the portrait. The portrait is not an exact likeness.
- Invitation pages have fixed size budgets and a lighter rendering for weak phones (`docs/PERFORMANCE.md`).
- A couple's invitation may appear in Everlune's marketing only if they allowed it in the editor (`promotion` in the draft; off by default).

Undecided: pricing in Gulf currencies.

## Brand Commitments

- Name: Everlune. Logo and icon files are in `brand/`.
- Words: "invitation", "design", "light and dark", "guest list".

## Evidence on Hand

- **Today, only the live examples**: a fictional couple, at `/showcase/<design>`. Their photos are free stock pictures without model releases, so they must be replaced before paid advertising (`docs/PHOTO_CREDITS.md`).
- **Planned, not available yet**: real customer weddings, reviews and named partners.
- Do not invent testimonials, customer numbers, ratings, press or partner names.

## Product Principles

1. The invitation is the marketing: show the real thing, not a description of it.
2. Guests on old phones get the same story, only lighter.
3. One link, one price, no choices the couple does not need.
4. Claim only what can be shown.
5. A couple's photos and story are theirs: ask before using them anywhere else.

## Accessibility & Inclusion

- WCAG 2.1 AA, checked by the browser tests on site pages and invitations.
- Invitations have a complete still version for reduced motion and older browsers.
