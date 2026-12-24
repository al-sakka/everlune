# Showcase photo credits

The photos themselves are not in the repository: they are stored in Cloudflare Workers KV under
`site/showcase-photos/…` (and `site/samples/…`) and served at the same paths. Template artwork
stays in apps/web/public/templates.
Manage them with `pnpm photos list | pull | upload <folder>` (scripts/site-photos.mjs).

Photos are from [StockSnap](https://stocksnap.io), released under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain dedication:
commercial use allowed, no attribution required), except where the table says otherwise. Unsplash photos are
under the [Unsplash License](https://unsplash.com/license) (free commercial use, no
attribution required; the photos may not be sold unaltered or used to build a competing
photo service). StockSnap photos were downloaded at 960 px width (mozjpeg q82); the others are
resized to at most 1920 px width (mozjpeg q85). Metadata is stripped from all.

The people pictured are not related to each other; the "same couple" across childhood and
wedding photos is fictional, for demonstration only. Neither licence covers model
releases: before using these in paid advertising, replace them with commissioned or
model-released photography.

| File                          | Source                                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| hero.jpg                      | Supplied by the owner — source and licence to be recorded                                                  |
| childhood-her.jpg             | StockSnap UVMSNICYEU                                                                                       |
| childhood-him.jpg             | StockSnap SVJE4G0VUO                                                                                       |
| childhood-together-seed7.webp | AI-generated (FLUX.2 klein 9B, Cloudflare Workers AI, seed 7) from childhood-her.jpg and childhood-him.jpg |
| bride.jpg                     | Unsplash 14P-6ySPm2Q, photo by Ola Szkolda                                                                 |
| groom.jpg                     | Supplied by the owner — source and licence to be recorded                                                  |
| couple-sunset.jpg             | StockSnap GI154PSYGF                                                                                       |
| gallery-rings.jpg             | StockSnap NABNCHL6PX                                                                                       |
| gallery-hands.jpg             | Supplied by the owner — source and licence to be recorded                                                  |
| gallery-window.jpg            | StockSnap B5WTUK5EVS                                                                                       |
| gallery-island.jpg            | StockSnap 42CCSLBXA7                                                                                       |
| gallery-lake.jpg              | StockSnap V8TGHH7O8U                                                                                       |
| gallery-veil.jpg              | Supplied by the owner — source and licence to be recorded                                                  |
