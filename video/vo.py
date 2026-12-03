"""Voice-over per scene: edge-tts en-US-AvaNeural at -5%. `say` is what is spoken (phonetic Yoruba),
`text` is what the captions show. Writes src/vo.json with durations and sentence timings."""
import subprocess, json, re
from pathlib import Path
S = [
 ('h1', "Every holiday, the whole family is at one table… and everyone is on their phone.", None),
 ('h2', "In Yoruba homes, evenings once belonged to the elders: riddles and stories under the moonlight. Àlọ́.", "In Yoruba homes, evenings once belonged to the elders: riddles and stories under the moonlight. Ah-law."),
 ('h3', "The Malian writer Amadou Hampâté Bâ said it best: when an old man dies, a library burns.", "The Malian writer Amadou Hampatay Bah said it best: when an old man dies, a library burns."),
 ('h4', "So we turned the phones into the thing that brings the stories back. This is Moonlight.", None),
 ('n1', "Light the Moon on the TV. The family scans in, and Uncle Femi joins from London. Then the night opens the old way: the screen calls “Àlọ́ o!”, and every phone answers.", "Light the Moon on the TV. The family scans in, and Uncle Femi joins from London. Then the night opens the old way: the screen calls, ah-law oh! And every phone answers."),
 ('t1', "Tell Me True. The Moon asks about one of you: what was Grandma Ronke’s first job? Grandma types the truth. Everyone else writes a convincing lie.", None),
 ('t2', "Then everyone votes. The lies turn over one by one, until the truth glows. And Grandma tells the story.", None),
 ('a1', "Every round, someone secretly holds the Hidden Almond, a Danish Christmas trick. Play it to double your points, then everyone guesses who had it.", None),
 ('r1', "The Àlọ́ Riddle Race: riddles in the old moonlight spirit. The faster you answer, the more you score.", "The Ah-law Riddle Race: riddles in the old moonlight spirit. The faster you answer, the more you score."),
 ('m1', "In the Hum, an elder hums a song from their youth, and the family guesses the song and the year.", None),
 ('v1', "Then versus Now pairs the eldest with the youngest. How would Grandma rate TikTok out of ten? Everyone slides a guess, and the dial decides.", None),
 ('p1', "The finale is Pakkeleg, a Danish present game. Roll a six to grab a parcel, then steal before a hidden timer runs out. The winner is crowned Keeper of the Moon.", "The finale is Pakkeleg, a Danish present game. Roll a six to grab a parcel, then steal, before a hidden timer runs out. The winner is crowned Keeper of the Moon."),
 ('b1', "When the night ends, everything is kept in the Book: the true stories, the voice notes, the hums, and every country your family joined from. Send it to everyone.", None),
 ('b2', "A library that doesn’t burn.", None),
 ('x1', "Under the hood, one Netlify Server runs the whole night. It holds the live state, keeps the secrets, runs every timer and rolls fair dice, saving each room to Netlify Blobs.", None),
 ('x2', "Moonlight. Light it tonight.", None),
]
def ts(x):
    h, m, s = x.replace(',', '.').split(':'); return int(h)*3600 + int(m)*60 + float(s)
out = {}
for k, text, say in S:
    mp3, srt = Path('public/vo')/f'{k}.mp3', Path('public/vo')/f'{k}.srt'
    subprocess.run(['edge-tts', '--voice', 'en-US-AvaNeural', '--rate=-5%', '--text', say or text, '--write-media', str(mp3), '--write-subtitles', str(srt)], check=True, capture_output=True)
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(mp3)], capture_output=True, text=True).stdout)
    cues = [(ts(a), ts(b)) for a, b in re.findall(r'(\d\d:\d\d:\d\d,\d+) --> (\d\d:\d\d:\d\d,\d+)', srt.read_text(encoding='utf8'))]
    out[k] = {'text': text, 'dur': round(d, 2), 'cues': cues}
Path('src/vo.json').write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding='utf8')
print({k: v['dur'] for k, v in out.items()}, round(sum(v['dur'] for v in out.values()), 1))
print({k: len(v['cues']) for k, v in out.items()})
