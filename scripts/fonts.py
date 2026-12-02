"""Subset Moonlight's fonts to the characters the app uses.

Web: variable woff2 (Fraunces roman + italic, Figtree). Server OG: static TTF instances.
Run: python scripts/fonts.py   (needs fonttools + brotli; sources in fonts-src/)
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
from io import BytesIO

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'fonts-src'
WEB = ROOT / 'public' / 'fonts'
SRV = ROOT / 'netlify' / 'server' / 'assets'
WEB.mkdir(parents=True, exist_ok=True)
SRV.mkdir(parents=True, exist_ok=True)

# Basic Latin, Latin-1, Yoruba tone marks and underdots, Danish letters, typographic punctuation.
UNICODES = (
    list(range(0x20, 0x7F))
    + list(range(0xA0, 0x100))
    + [0x0300, 0x0301, 0x0304, 0x0323, 0x1ECC, 0x1ECD, 0x1EB8, 0x1EB9, 0x1E62, 0x1E63, 0x1EB9, 0x0144, 0x01F9, 0x0143, 0x01F8]
    + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2032, 0x2033, 0x2190, 0x2192, 0x2212, 0x00D7, 0x2009, 0x202F, 0x2116]
)


def sub(font: TTFont, out: Path, flavor: str | None, features=('kern', 'liga', 'tnum', 'lnum', 'pnum', 'ccmp', 'mark', 'mkmk', 'locl')):
    buf = BytesIO()
    font.save(buf)
    buf.seek(0)
    font = TTFont(buf)
    opts = subset.Options()
    opts.layout_features = list(features)
    opts.flavor = flavor
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6]
    opts.notdef_outline = True
    opts.hinting = False
    s = subset.Subsetter(opts)
    s.populate(unicodes=UNICODES)
    s.subset(font)
    font.flavor = flavor
    font.save(out)
    print(out.name, out.stat().st_size)


def web():
    for src, name, pins in [
        ('Fraunces.ttf', 'fraunces.woff2', {'SOFT': 50, 'WONK': 0, 'wght': (400, 700), 'opsz': (24, 144)}),
        ('Fraunces-Italic.ttf', 'fraunces-italic.woff2', {'SOFT': 100, 'WONK': 1, 'wght': (300, 500), 'opsz': (24, 72)}),
        ('Figtree.ttf', 'figtree.woff2', {'wght': (400, 800)}),
    ]:
        f = TTFont(SRC / src)
        f = instancer.instantiateVariableFont(f, pins)
        sub(f, WEB / name, 'woff2')


def server():
    for src, name, pins in [
        ('Fraunces.ttf', 'fraunces-600.ttf', {'SOFT': 50, 'WONK': 0, 'wght': 600, 'opsz': 96}),
        ('Fraunces-Italic.ttf', 'fraunces-italic-400.ttf', {'SOFT': 100, 'WONK': 1, 'wght': 400, 'opsz': 48}),
        ('Figtree.ttf', 'figtree-600.ttf', {'wght': 600}),
    ]:
        f = TTFont(SRC / src)
        f = instancer.instantiateVariableFont(f, pins)
        sub(f, SRV / name, None)


if __name__ == '__main__':
    web()
    server()
