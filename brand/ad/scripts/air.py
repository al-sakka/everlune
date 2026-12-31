"""Makes the film's own sounds: moving air for the petals and the camera, and a low, warm hit.
python3 scripts/air.py  ->  public/sfx/air-*.wav. The same seed gives the same files every time."""
import array, math, os, random, wave

SR = 48000
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sfx')
smooth = lambda t: t * t * (3 - 2 * t)
clamp = lambda v: max(0.0, min(1.0, v))


def air(seconds, loud, tone, pan, seed):
    """Noise through a soft low-pass that opens and closes; `loud`, `tone` and `pan` are functions of 0..1."""
    r = random.Random(seed)
    n = int(seconds * SR)
    out = [[0.0] * n, [0.0] * n]
    shared = [r.uniform(-1, 1) for _ in range(n)]
    for c in (0, 1):
        a = b = d = low = 0.0
        for i in range(n):
            t = i / n
            if i % 64 == 0:
                k = 1 - math.exp(-2 * math.pi * tone(t) / SR)
                side = math.cos((pan(t) + 1) * math.pi / 4) if c == 0 else math.sin((pan(t) + 1) * math.pi / 4)
                g = loud(t) * side
            x = 0.55 * shared[i] + 0.45 * r.uniform(-1, 1)
            a += k * (x - a)
            b += k * (a - b)
            d += k * (b - d)
            low += 0.018 * (d - low)  # nothing below about 140 Hz: air, not rumble
            out[c][i] = (d - low) * g
    return out


def flutter(out, count, start, end, seed):
    """Petals passing close: tiny soft beats of air, scattered left and right."""
    r = random.Random(seed)
    for _ in range(count):
        at = int((start + (end - start) * r.random() ** 1.6) * SR)
        size, side, level = int(SR * r.uniform(0.018, 0.05)), r.random(), r.uniform(0.02, 0.07)
        k, v = r.uniform(0.12, 0.3), 0.0
        for i in range(size):
            v += k * (r.uniform(-1, 1) - v)
            e = math.sin(math.pi * i / size) ** 2 * level * v
            if at + i < len(out[0]):
                out[0][at + i] += e * (1 - side)
                out[1][at + i] += e * side


def hit(seconds, high, low):
    """A felt-covered low note that falls a little and dies away."""
    n, phase, mono = int(seconds * SR), 0.0, []
    for i in range(n):
        s = i / SR
        phase += 2 * math.pi * (low + (high - low) * math.exp(-s * 16)) / SR
        body = math.sin(phase) + 0.22 * math.sin(2 * phase) * math.exp(-s * 9)
        mono.append(body * min(1, s / 0.008) * math.exp(-s * 3.4) * smooth(clamp((seconds - s) / 0.3)))
    return [mono, list(mono)]


def save(name, out, peak):
    top = max(max(map(abs, ch)) for ch in out)
    data = array.array('h')
    for l, r in zip(*out):
        data.append(int(l / top * peak * 32767))
        data.append(int(r / top * peak * 32767))
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes(data.tobytes())


os.makedirs(OUT, exist_ok=True)
# The camera moves: rises to the middle of the move and is gone at its end.
bell = lambda t: math.sin(math.pi * t ** 0.85) ** 2.2
save('air-move', air(0.95, bell, lambda t: 350 + 2300 * bell(t), lambda t: -0.45 + 0.9 * t, 1), 0.7)
# The seal breaks: a breath out, then petals falling.
burst = air(2.8, lambda t: smooth(clamp(t / 0.035)) * math.exp(-t * 5.2) * smooth(clamp((1 - t) / 0.3)),
            lambda t: 500 + 4200 * math.exp(-t * 4), lambda t: 0.35 * math.sin(t * 5), 2)
flutter(burst, 90, 0.08, 2.3, 3)
save('air-burst', burst, 0.8)
# The petals gather: a breath in, up to the moment the moon is whole.
gather = air(2.5, lambda t: smooth(clamp(t / 0.8)) ** 1.5 * smooth(clamp((1 - t) / 0.2)),
             lambda t: 300 + 3000 * t * t, lambda t: 0.8 * math.sin(t * 7) * (1 - t), 4)
flutter(gather, 80, 0.2, 2.1, 5)
save('air-gather', gather, 0.8)
save('air-hit', hit(1.9, 92, 49), 0.85)
