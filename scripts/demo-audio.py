"""Build-time audio for Demo Night.

- Grandma Ronke's voice note, spoken with edge-tts (en-NG-EzinneNeural, slowed and lowered).
- Grandma's "hum": the public-domain hymn tune "New Britain" (Amazing Grace, 1829) as a music box.

Run: python scripts/demo-audio.py   (needs edge-tts, numpy, ffmpeg on PATH)
"""
import subprocess, wave, tempfile, os
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'demo'
OUT.mkdir(parents=True, exist_ok=True)

STORY = (
    "Every morning my mother woke me before the cockerel. "
    "I fried akara by the roadside, and the whole street knew my smell before they knew my name. "
    "The school bus driver took two every day... and never once paid! "
    "That roadside taught me to talk to anybody."
)


def voice():
    tmp = Path(tempfile.gettempdir()) / 'ronke.mp3'
    subprocess.run(['edge-tts', '--voice', 'en-NG-EzinneNeural', '--rate=-14%', '--pitch=-10Hz', '--text', STORY, '--write-media', str(tmp)], check=True)
    # warm it a little and keep it small
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(tmp), '-af', 'aecho=0.8:0.5:40:0.12,lowpass=f=7000,loudnorm=I=-18:TP=-2', '-ac', '1', '-ar', '24000', '-b:a', '40k', str(OUT / 'ronke-story.mp3')], check=True)


NOTES = {'D4': 293.66, 'E4': 329.63, 'G4': 392.0, 'A4': 440.0, 'B4': 493.88, 'D5': 587.33, 'E5': 659.25}
# "New Britain" (public domain, 1829), the tune of Amazing Grace, in G major, 3/4.
TUNE = [
    ('D4', 1), ('G4', 2), ('B4', .5), ('G4', .5), ('B4', 2), ('A4', 1), ('G4', 2), ('E4', 1), ('D4', 2),
    ('D4', 1), ('G4', 2), ('B4', .5), ('G4', .5), ('B4', 2), ('A4', 1), ('D5', 3), ('D5', 2),
    ('B4', 1), ('D5', 1.5), ('B4', .5), ('D5', .5), ('B4', .5), ('G4', 2), ('D4', 1), ('E4', 1.5), ('G4', .5), ('G4', .5), ('E4', .5), ('D4', 2),
    ('D4', 1), ('G4', 2), ('B4', .5), ('G4', .5), ('B4', 2), ('A4', 1), ('G4', 3),
]


def musicbox():
    sr = 32000
    beat = 0.34
    total = sum(b for _, b in TUNE) * beat + 2.5
    out = np.zeros(int(total * sr))
    t0 = 0.4
    rng = np.random.default_rng(7)
    for name, beats in TUNE:
        f = NOTES[name] * 2  # music boxes sing an octave up
        n = int(2.2 * sr)
        t = np.arange(n) / sr
        tone = (np.sin(2 * np.pi * f * t) * np.exp(-t * 2.4)
                + 0.32 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t * 5)
                + 0.12 * np.sin(2 * np.pi * f * 4.2 * t) * np.exp(-t * 11))
        click = rng.normal(0, 1, n) * np.exp(-t * 400) * 0.05
        start = int((t0 + rng.uniform(-0.006, 0.006)) * sr)
        seg = (tone + click) * 0.3
        out[start:start + n] += seg[: len(out) - start]
        t0 += beats * beat
    # a soft room
    delay = int(0.09 * sr)
    out[delay:] += out[:-delay] * 0.22
    out /= np.max(np.abs(out)) * 1.15
    wav = Path(tempfile.gettempdir()) / 'hum.wav'
    with wave.open(str(wav), 'w') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((out * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-af', 'loudnorm=I=-18:TP=-2', '-ac', '1', '-ar', '32000', '-b:a', '48k', str(OUT / 'ronke-hum.mp3')], check=True)
    return total


if __name__ == '__main__':
    voice()
    print('hum seconds', round(musicbox(), 1))
    for f in OUT.iterdir():
        print(f.name, f.stat().st_size)
