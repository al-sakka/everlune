"""Masters the film's sound: python3 scripts/master.py in.wav out.wav [LUFS]. 48 kHz stereo, 16 bit."""
import array, math, sys, wave
src, dst = sys.argv[1:3]
target = float(sys.argv[3]) if len(sys.argv) > 3 else -15.0
w = wave.open(src); assert w.getframerate() == 48000 and w.getnchannels() == 2
raw = array.array('h', w.readframes(w.getnframes()))
ch = [[v / 32768 for v in raw[c::2]] for c in (0, 1)]
n = len(ch[0]); hop = 4800
def energy(x):  # ITU-R BS.1770 K-weighting, mean square per 100 ms
    x1 = x2 = y1 = y2 = z1 = z2 = 0.0; out = []; acc = 0.0
    for i, v in enumerate(x):
        y = 1.53512485958697*v - 2.69169618940638*x1 + 1.19839281085285*x2 + 1.69065929318241*y1 - 0.73248077421585*y2
        z = y - 2*y1 + y2 + 1.99004745483398*z1 - 0.99007225036621*z2
        x2, x1, y2, y1, z2, z1 = x1, v, y1, y, z1, z
        acc += z*z
        if (i + 1) % hop == 0: out.append(acc / hop); acc = 0.0
    return out
def loudness(c):
    e = [a + b for a, b in zip(energy(c[0]), energy(c[1]))]
    b = [sum(e[i:i+4]) / 4 for i in range(len(e) - 3)]
    L = lambda m: -0.691 + 10 * math.log10(max(m, 1e-12))
    g = [m for m in b if L(m) > -70]; r = L(sum(g) / len(g)) - 10
    g = [m for m in g if L(m) > r]
    return L(sum(g) / len(g))
before = loudness(ch); gain = 10 ** ((target - before) / 20); CEIL = 10 ** (-2 / 20)
# Look-ahead limiter: 5 ms ahead, 120 ms release.
peak = [max(abs(a), abs(b)) * gain for a, b in zip(*ch)]
B = 48; blocks = [max(peak[i:i+B]) for i in range(0, n, B)]
need = [min(1, CEIL / p) if p else 1 for p in blocks]
g, cur = [], 1.0
for i in range(len(need)):
    want = min(need[i:i+6]); cur = want if want < cur else min(want, cur + (1 - cur) * 0.01); g.append(cur)
g.append(g[-1]); out = array.array('h', bytes(4 * n))
for i in range(n):
    j, t = divmod(i, B); k = gain * (g[j] + (g[j+1] - g[j]) * t / B)
    for c in (0, 1): out[2*i+c] = int(max(-CEIL, min(CEIL, ch[c][i] * k)) * 32767)
o = wave.open(dst, 'wb'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(48000); o.writeframes(out.tobytes()); o.close()
S = lambda s: 10 * math.log10(max(1e-9, sum(out[i]**2 for i in range(s*96000, min(len(out), (s+1)*96000), 7)) / 13714 / 32768**2))
print(f'{before:.1f} -> gain {20*math.log10(gain):.1f} dB, target {target}; most limiting {20*math.log10(min(g)):.1f} dB; peak {20*math.log10(max(map(abs, out))/32768):.1f} dB')
print('by second:', ' '.join(f'{s}:{S(s):.0f}' for s in range(n // 48000)))
