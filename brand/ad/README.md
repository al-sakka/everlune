# The Everlune ad

A 67-second film for the homepage, 1920×1080 at 60 fps. Every invitation and app screen in it is the
real product, captured frame by frame.

| File                     | Use                                                               |
| ------------------------ | ----------------------------------------------------------------- |
| `everlune-ad.mp4`        | The master, with sound                                            |
| `everlune-ad-web.mp4`    | For the homepage: smaller, with sound, starts before it is loaded |
| `everlune-ad-poster.jpg` | The still shown before it plays                                   |

A voice speaks the script over music; the film also reads without sound. VS Code's own player cannot play its sound (AAC): open it in a browser or a video app. `BRIEF.md` and `BEATS.md` explain it, `CREDITS.md` lists what it uses.

## On the homepage

`apps/web/components/landing/Film.tsx` plays it. The videos are not in git: they are on Cloudflare, uploaded with
`pnpm photos upload <folder>` where the folder holds `showcase-photos/film/everlune-v1-1080.mp4` (the web file),
`everlune-v1-720.mp4` (the same at 1280×720, for phones) and `everlune-still-v2.jpg` (the poster at 1600×900). Files are
cached for a year, so a new cut needs a new version in its name, in `Film.tsx`, and in the captions
(`apps/web/public/film`).

## Change it

```bash
cd brand/ad && npm install          # about 500 MB on disk
npx remotion studio src/index.ts    # watch and edit
```

- Words, timing and colours: `src/films/main/`. `T` in `base.tsx` holds when
  every scene starts, and `WORDS` the one place words wait beside a picture. The petals are in `Petals.tsx`.
- Voice: write the lines and their times in `voice/lines.json`, then `node scripts/voice.mjs` speaks them and
  `node scripts/score.mjs` makes the music dip under them. Finish with `sh scripts/finish.sh sound` (under a minute).
- ElevenLabs voice: put the key and voice ID in `voice/.env` (never committed). `node scripts/voice.mjs` then records
  the `act` lines, about 1,000 credits a take, and reuses the take until the words change; add `again` for a new one.
  Commercial use needs their Starter plan or higher.
- Price: `PRICE` in `src/films/main/Ending.tsx`. Update it when `apps/web/lib/pricing.ts` changes.

The captures (`public/cap`), music and sounds are not in git. To make them again:

1. Start a production build on port 3210 with the preview on, the stand-in providers from
   `apps/web/e2e/providers.ts`, and `EVERLUNE_DATA_DIR` set to an empty folder, so no real data is touched.
2. `node capture/worlds.cjs`, `node capture/extras.cjs`, `node capture/personal.cjs` and `node capture/ui.cjs` (its first lines say what it
   needs). Copy the three `childhood-*` site photos into `public/cap`.
3. `node scripts/sfx.mjs music https://assets.mixkit.co/music/470/470.mp3 --as bed --page https://mixkit.co/free-stock-music/tag/corporate/ --licence mixkit-music-free`, then `node scripts/sfx.mjs get` with the sounds
   named in `CREDITS.md`.
4. Only for the offline voice, used when `voice/.env` has no key: its model (about 100 MB, once) goes in `~/.cache/everlune-ad/voice`: `model.onnx` (its `model_quantized.onnx`),
   `tokenizer.json` and `af_heart.bin` from huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX; `ort.wasm.min.mjs` and
   `ort-wasm-simd-threaded.{mjs,wasm}` from onnxruntime-web 1.22.0; `phonemizer.cjs` from phonemizer 1.2.1. Then run
   `python3 scripts/air.py`, `node scripts/voice.mjs` and `node scripts/score.mjs`.
5. `sh scripts/finish.sh` renders the film and writes the three files above (needs `ffmpeg` and `python3`).
   `sh scripts/finish.sh sound` renders only the sound again, in under a minute.
