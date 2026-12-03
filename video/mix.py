"""Audio for the film: VO lines at -16 LUFS, game sounds, and the kalimba bed at -28 LUFS ducked under speech."""
import re, json, subprocess
from pathlib import Path
src = Path('src/timeline.ts').read_text(encoding='utf8')
vo_at = {k: float(v) for k, v in re.findall(r"^\s+(\w\d):\s*([\d.]+),", src.split('VO_AT')[1].split('};')[0], re.M)}
fx = [(m[0], float(m[1]), float(m[2]), float(m[3])) for m in re.findall(r"src: '([^']+)', at: ([\d.]+), from: ([\d.]+), dur: ([\d.]+)", src)]
total = float(re.findall(r"\{ id: 'end', from: [\d.]+, to: ([\d.]+) \}", src)[0])
ins, parts, labels = [], [], []
for i, (k, at) in enumerate(vo_at.items()):
    ins += ['-i', f'public/vo/{k}.mp3']
    parts.append(f'[{i}:a]aresample=48000,loudnorm=I=-16:TP=-1.5:LRA=7,adelay={int(at*1000)}:all=1[v{i}]')
    labels.append(f'[v{i}]')
n = len(vo_at)
for j, (f, at, fr, d) in enumerate(fx):
    ins += ['-i', f'public/{f}']
    lufs = -17 if 'story' in f else -20
    parts.append(f'[{n+j}:a]atrim={fr}:{fr+d},asetpts=PTS-STARTPTS,afade=t=in:d=0.15,afade=t=out:st={d-0.5}:d=0.5,aresample=48000,loudnorm=I={lufs}:TP=-1.5,adelay={int(at*1000)}:all=1[f{j}]')
    labels.append(f'[f{j}]')
m = n + len(fx)
ins += ['-i', 'public/music.wav']
parts.append(f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=longest,apad=whole_dur={total},atrim=0:{total},asplit=2[voice][sc]")
parts.append(f'[{m}:a]aresample=48000,atrim=0:{total},loudnorm=I=-28:TP=-6,afade=t=out:st={total-3}:d=3[mus]')
parts.append('[mus][sc]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=450[duck]')
parts.append('[voice][duck]amix=inputs=2:normalize=0,alimiter=limit=0.9[out]')
Path('out').mkdir(exist_ok=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *ins, '-filter_complex', ';'.join(parts), '-map', '[out]', '-ac', '2', '-ar', '48000', 'out/mix.wav'], check=True)
print('mix ok', total)
