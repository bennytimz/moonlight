"""An original, gentle kalimba bed for the demo video (numpy synthesis, no samples)."""
import numpy as np, wave, subprocess
sr = 44100
dur = 165.0
out = np.zeros(int(dur * sr))
# D major pentatonic, slow arpeggios over a four-chord loop
base = {'D': 293.66, 'E': 329.63, 'F#': 369.99, 'A': 440.0, 'B': 493.88}
def hz(n, o=0): return base[n] * (2 ** o)
chords = [['D', 'F#', 'A'], ['B', 'D', 'F#'], ['E', 'A', 'B'], ['A', 'D', 'E']]
beat = 0.5
rng = np.random.default_rng(3)
def pluck(f, t0, amp):
    n = int(2.6 * sr); t = np.arange(n) / sr
    s = (np.sin(2*np.pi*f*t) + 0.25*np.sin(2*np.pi*f*2.01*t)*np.exp(-t*6) + 0.08*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*14)) * np.exp(-t*2.2)
    s[: int(0.004*sr)] *= np.linspace(0, 1, int(0.004*sr))
    i = max(0, int(t0*sr)); m = min(n, len(out)-i); out[i:i+m] += (s*amp)[:m]
t = 0.0; bar = 0
while t < dur - 3:
    ch = chords[bar % 4]
    pattern = [0, 1, 2, 1, 2, 0, 1, 2]
    for k, p in enumerate(pattern):
        n = ch[p]
        o = 0 if k < 4 else (1 if p == 0 else 0)
        pluck(hz(n, o - 1 if k in (0,) else o), t + k*beat + rng.uniform(-.01, .01), 0.32 if k else 0.45)
    pluck(hz(ch[0], -2), t, 0.35)  # low root
    t += len(pattern)*beat; bar += 1
# soft pad
tt = np.arange(len(out))/sr
pad = np.zeros_like(out)
for b in range(int(dur // 4) + 1):
    ch = chords[b % 4]; s0, s1 = int(b*4*sr), int(min(dur, (b+1)*4)*sr)
    seg = tt[s0:s1]
    if len(seg) < 2: continue
    env = np.minimum(1, np.minimum((seg-seg[0])/1.2, (seg[-1]-seg+1e-9)/1.2))
    pad[s0:s1] += sum(np.sin(2*np.pi*hz(n,-1)*seg) for n in ch) * env * 0.05
out += pad
d = int(0.21*sr); out[d:] += out[:-d]*0.25
fade = int(3*sr); out[-fade:] *= np.linspace(1, 0, fade); out[:int(.5*sr)] *= np.linspace(0, 1, int(.5*sr))
out /= np.max(np.abs(out))*1.1
with wave.open('public/music.wav', 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((out*32767).astype('<i2').tobytes())
print('music ok')
