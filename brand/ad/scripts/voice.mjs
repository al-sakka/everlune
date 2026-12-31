// The voice-over: speaks voice/lines.json and lays every line on its scene.
// node scripts/voice.mjs [again] -> public/voice/voice.wav and src/films/main/voice.json (when it speaks).
//
// With ELEVENLABS_API_KEY in voice/.env it asks ElevenLabs for one performance of the whole script ("act", with its
// directions) and cuts it by the timings that come back. The take is kept in voice/takes, so moving a line costs
// nothing; `again` records a new one. `node scripts/voice.mjs voices` lists the voices the key can use.
// Without a key it speaks "say" with Kokoro (an open voice model, Apache 2.0) on this computer: see README.md.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DIR = process.env.EVERLUNE_VOICE ?? path.join(os.homedir(), '.cache/everlune-ad/voice');
// Not brand/ad/.env: Remotion reads that one by itself, and the key is none of its business.
if (fs.existsSync('voice/.env')) process.loadEnvFile('voice/.env');
const KEY = process.env.ELEVENLABS_API_KEY;
const API = process.env.ELEVENLABS_BASE ?? 'https://api.elevenlabs.io';
const at = (f) => path.join(DIR, f);
const lines = JSON.parse(fs.readFileSync('voice/lines.json', 'utf8'));
const LENGTH = 67.5; // the film, in seconds
const SR = 48000;

if (process.argv[2] === 'phonemes') {
  // In a process of its own: the pronunciation library and the voice runtime do not get on.
  const { phonemize } = createRequire(import.meta.url)(at('phonemizer.cjs'));
  const out = [];
  for (const { say } of lines) {
    let s = '';
    for (const part of say.split(/(\s*[;:,.!?]+\s*)/))
      s += !part || /^[\s;:,.!?]+$/.test(part) ? part : (await phonemize(part, 'en-us')).join(' ');
    out.push(
      s
        .replace(/r/g, 'ɹ')
        .replace(/oːɹ/g, 'ɔːɹ')
        .replace(/təbi/g, 'tə bi')
        .replace(/fɚðə/g, 'fɔːɹ ðə')
        .trim(),
    );
  }
  fs.writeFileSync(process.argv[3], JSON.stringify(out));
  process.exit(0);
}

/** Every line as { data, sr, lift }: its samples, their rate, and how much to quicken and brighten it. */
const withKokoro = async () => {
  const tmp = path.join(os.tmpdir(), `phonemes-${process.pid}.json`);
  execFileSync(process.execPath, [process.argv[1], 'phonemes', tmp]);
  const phonemes = JSON.parse(fs.readFileSync(tmp, 'utf8'));
  fs.rmSync(tmp);

  const ort = await import(pathToFileURL(at('ort.wasm.min.mjs')).href);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = pathToFileURL(DIR + '/').href;
  ort.env.wasm.wasmBinary = fs.readFileSync(at('ort-wasm-simd-threaded.wasm'));
  const session = await ort.InferenceSession.create(fs.readFileSync(at('model.onnx')));
  const vocab = JSON.parse(fs.readFileSync(at('tokenizer.json'), 'utf8')).model.vocab;
  const bin = fs.readFileSync(at('af_heart.bin'));
  const styles = new Float32Array(new Uint8Array(bin).buffer);

  const speak = async (text, speed) => {
    const ids = [...text].map((c) => vocab[c]).filter((v) => v !== undefined);
    const out = await session.run({
      input_ids: new ort.Tensor('int64', BigInt64Array.from([0, ...ids, 0].map(BigInt)), [
        1,
        ids.length + 2,
      ]),
      style: new ort.Tensor(
        'float32',
        styles.slice(ids.length * 256, ids.length * 256 + 256),
        [1, 256],
      ),
      speed: new ort.Tensor('float32', [speed], [1]),
    });
    return out.waveform.data;
  };

  const out = [];
  for (const [i, line] of lines.entries())
    out.push({ data: await speak(phonemes[i], line.speed ?? 0.98), sr: 24000, lift: 1.045 });
  return out;
};

const ask = async (url, body) => {
  const r = await fetch(API + url, {
    method: body ? 'POST' : 'GET',
    headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`ElevenLabs said ${r.status}: ${(await r.text()).slice(0, 400)}`);
  return r.json();
};

const withElevenLabs = async () => {
  const voice = process.env.ELEVENLABS_VOICE;
  if (!voice)
    throw new Error(
      'Set ELEVENLABS_VOICE in voice/.env (node scripts/voice.mjs voices lists them).',
    );
  const script = lines.map((l) => l.act ?? l.say).join('\n\n');
  const id = createHash('sha256').update(`${voice}|${script}`).digest('hex').slice(0, 10);
  const file = `voice/takes/${id}.take`;
  if (process.argv[2] === 'again' || !fs.existsSync(file)) {
    console.log(`Recording ${script.length} characters with Eleven v4`);
    const take = await ask(
      `/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`,
      { text: script, model_id: 'eleven_v4', voice_settings: { stability: 0.5 } },
    );
    fs.mkdirSync('voice/takes', { recursive: true });
    if (fs.existsSync(file)) fs.renameSync(file, file.replace('.take', `-${Date.now()}.take`));
    fs.writeFileSync(file, JSON.stringify(take));
  }
  const take = JSON.parse(fs.readFileSync(file, 'utf8'));
  const wavFile = path.join(os.tmpdir(), `take-${process.pid}`);
  fs.writeFileSync(wavFile + '.mp3', Buffer.from(take.audio_base64, 'base64'));
  execFileSync('ffmpeg', [
    ...['-v', 'error', '-y', '-i', wavFile + '.mp3', '-ac', '1', '-ar', String(SR)],
    ...['-c:a', 'pcm_s16le', wavFile + '.wav'],
  ]);
  const raw = fs.readFileSync(wavFile + '.wav');
  fs.rmSync(wavFile + '.mp3');
  fs.rmSync(wavFile + '.wav');
  const first = raw.indexOf('data', 0, 'latin1') + 8;
  const all = new Float32Array((raw.length - first) >> 1);
  for (let i = 0; i < all.length; i++) all[i] = raw.readInt16LE(first + i * 2) / 32768;

  // When each line's own words are spoken, leaving out its [directions].
  const {
    characters,
    character_start_times_seconds: a,
    character_end_times_seconds: z,
  } = take.alignment;
  if (characters.join('') !== script) throw new Error('The timings do not match the script.');
  let from = 0;
  const spans = lines.map((l) => {
    const text = l.act ?? l.say;
    let start = Infinity;
    let end = 0;
    let inside = false;
    [...text].forEach((c, i) => {
      if (c === '[') inside = true;
      if (!inside && /[\p{L}\p{N}]/u.test(c)) {
        start = Math.min(start, a[from + i]);
        end = Math.max(end, z[from + i]);
      }
      if (c === ']') inside = false;
    });
    from += [...text].length + 2;
    return [start, end];
  });
  // The timings can be a fifth of a second out, enough to put the start of one line on the end of another. So each
  // cut goes to the middle of the real silence between two lines: the longest one near where the timings put it.
  const HOP = SR / 100;
  const loud = Array.from({ length: Math.floor(all.length / HOP) }, (_, k) => {
    let e = 0;
    for (let j = k * HOP; j < (k + 1) * HOP; j++) e += all[j] ** 2;
    return Math.sqrt(e / HOP);
  });
  const cuts = spans.slice(1).map(([next], i) => {
    const last = spans[i][1];
    const to = Math.min(loud.length, Math.ceil((next + 0.35) * 100));
    let best = [-Infinity, (last + next) / 2, 0];
    for (let k = Math.max(0, Math.floor((last - 0.35) * 100)); k < to; k++) {
      let n = 0;
      while (k + n < to && loud[k + n] < 0.004) n++;
      const mid = (k + n / 2) / 100;
      const score = n / 100 - 0.5 * Math.abs(mid - (last + next) / 2);
      if (n && score > best[0]) best = [score, mid, n / 100];
      k += n;
    }
    if (best[2] < 0.06)
      console.log(`CHECK: no clear pause between "${lines[i].say}" and the next line`);
    return best[1];
  });
  return lines.map((l, i) => {
    let start = i ? cuts[i - 1] : 0;
    let end = cuts[i] ?? all.length / SR;
    while (start < end && loud[Math.floor(start * 100)] < 0.004) start += 0.01;
    while (end > start && loud[Math.ceil(end * 100) - 1] < 0.004) end -= 0.01;
    // A little air on both sides keeps soft first and last sounds.
    start = Math.max(i ? cuts[i - 1] : 0, start - 0.05);
    end = Math.min(cuts[i] ?? Infinity, all.length / SR, end + 0.12);
    const data = all.slice(Math.round(start * SR), Math.round(end * SR));
    const room = (lines[i + 1]?.at ?? LENGTH - 0.4) - l.at - 0.12;
    const spoken = end - start;
    const fast = Math.max(1, spoken / (room + 0.1));
    if (fast > 1.25)
      console.log(`"${l.say}" is ${spoken.toFixed(1)} s and has ${room.toFixed(1)} s`);
    if (fast > 1.02)
      console.log(`${l.say} ${spoken.toFixed(2)} s, quickened ${Math.min(fast, 1.25).toFixed(2)}x`);
    return { data: fast > 1 ? quicken(data, Math.min(fast, 1.25)) : data, sr: SR, lift: 1 };
  });
};

/** Shortens speech without raising its pitch: overlapping pieces, each slid to where it fits the last one best. */
const quicken = (x, by) => {
  const W = 1440;
  const H = W / 2;
  const n = Math.floor(x.length / by / H) - 2;
  const y = new Float32Array(Math.max(0, n) * H + W);
  let last = 0;
  for (let k = 0; k < n; k++) {
    let best = Math.min(Math.round(k * H * by), x.length - W);
    if (k) {
      const want = last + H;
      let top = -Infinity;
      const mid = best;
      for (let p = Math.max(0, mid - 400); p <= Math.min(x.length - W, mid + 400); p += 4) {
        let s = 0;
        for (let i = 0; i < H; i += 4) s += x[p + i] * (x[want + i] ?? 0);
        if (s > top) ((top = s), (best = p));
      }
    }
    for (let i = 0; i < W; i++)
      y[k * H + i] += (x[best + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W));
    last = best;
  }
  return y;
};

if (process.argv[2] === 'voices') {
  const { voices } = await ask('/v2/voices?page_size=100');
  for (const v of voices)
    console.log(
      v.voice_id,
      '|',
      v.name,
      '|',
      v.category,
      '|',
      Object.values(v.labels ?? {}).join(', '),
    );
  process.exit(0);
}

const spoken = KEY ? await withElevenLabs() : await withKokoro();
const dry = new Float32Array(LENGTH * SR);
const times = [];
for (const [i, line] of lines.entries()) {
  const { data: raw, sr, lift } = spoken[i];
  let a = 0;
  let b = raw.length - 1;
  while (a < b && Math.abs(raw[a]) < 0.002) a++;
  while (b > a && Math.abs(raw[b]) < 0.002) b--;
  a = Math.max(0, a - sr / 100);
  b = Math.min(raw.length - 2, b + Math.round(sr / 27));
  const n = Math.floor(((b - a) / sr / lift) * SR);
  const x = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const p = a + (k * lift * sr) / SR;
    const j = Math.floor(p);
    x[k] = raw[j] + (raw[j + 1] - raw[j]) * (p - j);
  }
  // Clear out the rumble, add presence, then hold it close: a quick compressor and the same level for every line.
  let hp = 0;
  let sh = 0;
  let env = 0;
  for (let k = 0; k < n; k++) {
    hp += 0.0125 * (x[k] - hp);
    const v = x[k] - hp;
    sh += 0.32 * (v - sh);
    const y = v + 0.75 * (v - sh);
    env = Math.max(Math.abs(y), env * 0.9994);
    x[k] = (y / Math.pow(Math.max(env, 0.05), 0.55)) * Math.min(1, k / 200, (n - k) / 700);
  }
  let e = 0;
  let c = 0;
  for (const v of x) if (Math.abs(v) > 0.03) ((e += v * v), c++);
  const g = 0.17 / Math.sqrt(e / c);
  const from = Math.round(line.at * SR);
  for (let k = 0; k < n && from + k < dry.length; k++) dry[from + k] += x[k] * g;
  times.push([line.at, +(line.at + n / SR).toFixed(2)]);
}
// A small bright room, different on each side, so it does not sound stuck to the screen.
const pcm = Buffer.alloc(dry.length * 4);
const taps = [
  [
    [0.013, 0.14],
    [0.029, 0.1],
    [0.053, 0.07],
    [0.089, 0.045],
  ],
  [
    [0.017, 0.14],
    [0.037, 0.1],
    [0.061, 0.07],
    [0.097, 0.045],
  ],
];
for (let k = 0; k < dry.length; k++)
  for (const c of [0, 1]) {
    let v = dry[k];
    for (const [d, g] of taps[c]) v += g * (dry[k - Math.round(d * SR)] ?? 0);
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, Math.tanh(v))) * 32000), k * 4 + c * 2);
  }
fs.mkdirSync('public/voice', { recursive: true });
fs.writeFileSync('public/voice/voice.wav', wav(pcm));
fs.writeFileSync('src/films/main/voice.json', JSON.stringify(times) + '\n');
times.forEach(([s, t], i) => {
  const next = lines[i + 1]?.at ?? LENGTH;
  console.log(`${s}-${t}`, t > next - 0.08 ? 'RUNS INTO THE NEXT' : '', lines[i].say);
});

function wav(data) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
