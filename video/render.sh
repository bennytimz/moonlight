#!/usr/bin/env bash
# Render segments in the foreground, one at a time: ./render.sh 0 1 2 ...  (segment = 15 s)
set -e
mkdir -p out/seg
TOTAL=$(node -e "const s=require('fs').readFileSync('src/timeline.ts','utf8');const m=[...s.matchAll(/to: ([\d.]+) \}/g)].pop();console.log(Math.round(m[1]*30))")
for i in "$@"; do
  a=$((i*450)); b=$(((i+1)*450-1)); [ $b -ge $TOTAL ] && b=$((TOTAL-1))
  [ $a -ge $TOTAL ] && continue
  npx remotion render src/index.ts Moonlight out/seg/$(printf %02d $i).mp4 --frames=$a-$b --concurrency=1 --muted --crf=17 --log=error
  echo "segment $i done ($a-$b)"
done
