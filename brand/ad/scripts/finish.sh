#!/bin/sh
# Renders the film and writes the three files to use. Run from brand/ad; needs ffmpeg and python3.
# `sh scripts/finish.sh sound` renders only the sound again and keeps the picture of the last full run.
set -e
mkdir -p out
B="${CINETIC_BROWSER:+--browser-executable=$CINETIC_BROWSER}"
[ -f public/sfx/air-hit.wav ] || python3 scripts/air.py
if [ "$1" != sound ]; then
  npx remotion render src/index.ts main out/raw.mp4 --muted --concurrency="${CINETIC_CONCURRENCY:-4}" $B --timeout=120000 --log=error
  ffmpeg -v error -y -i out/raw.mp4 -an -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -g 120 out/web.mp4
  npx remotion still src/index.ts poster everlune-ad-poster.jpg --image-format=jpeg --jpeg-quality=88 $B --timeout=120000 --log=error
fi
npx remotion render src/index.ts main out/mix.wav --codec=wav $B --timeout=120000 --log=error
python3 scripts/master.py out/mix.wav out/master.wav -15
ffmpeg -v error -y -i out/raw.mp4 -i out/master.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart everlune-ad.mp4
ffmpeg -v error -y -i out/web.mp4 -i out/master.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 128k -movflags +faststart everlune-ad-web.mp4
