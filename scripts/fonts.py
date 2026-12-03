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


def add_yoruba(t: TTFont):
    """Fraunces has no mark positioning, so a tone mark on an underdotted vowel
    (the o-dot-below + acute of ``àlọ́``) lands beside the letter. Build composite
    glyphs for those pairs and a ``ccmp`` ligature that swaps them in."""
    from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent
    from fontTools.ttLib.tables.TupleVariation import TupleVariation
    from fontTools.otlLib import builder as otl
    from fontTools.ttLib.tables import otTables as ot
    cmap = t.getBestCmap()
    glyf, hmtx = t['glyf'], t['hmtx']
    gvar = t['gvar'].variations if 'gvar' in t else None
    ligs = {}
    for dotted, accented, mark in [(0x1ECD, 0xF2, 0x300), (0x1ECD, 0xF3, 0x301), (0x1EB9, 0xE8, 0x300), (0x1EB9, 0xE9, 0x301),
                                   (0x1ECC, 0xD2, 0x300), (0x1ECC, 0xD3, 0x301), (0x1EB8, 0xC8, 0x300), (0x1EB8, 0xC9, 0x301)]:
        if dotted not in cmap or accented not in cmap or mark not in cmap:
            continue
        d, a = glyf[cmap[dotted]], glyf[cmap[accented]]
        if not (d.isComposite() and a.isComposite()):
            continue
        name = f'{cmap[dotted]}_{cmap[mark]}.yo'
        g = Glyph()
        g.numberOfContours = -1
        g.components = []
        for c in list(a.components) + list(d.components[1:]):
            n = GlyphComponent()
            n.glyphName, n.x, n.y, n.flags = c.glyphName, c.x, c.y, c.flags & ~0x0200
            g.components.append(n)
        glyf.glyphs[name] = g
        t.glyphOrder.append(name)
        hmtx[name] = hmtx[cmap[accented]]
        if gvar is not None:
            out = []
            dv = {tuple(sorted(v.axes.items())): v for v in gvar.get(cmap[dotted], [])}
            for v in gvar.get(cmap[accented], []):
                m = dv.get(tuple(sorted(v.axes.items())))
                extra = list(m.coordinates[1:len(d.components)]) if m else [(0, 0)] * (len(d.components) - 1)
                coords = list(v.coordinates[: len(a.components)]) + [c or (0, 0) for c in extra] + list(v.coordinates[len(a.components):])
                out.append(TupleVariation(dict(v.axes), coords))
            gvar[name] = out
        ligs[(cmap[dotted], cmap[mark])] = name
    order = list(t.getGlyphOrder())
    t.setGlyphOrder(order)
    glyf.glyphOrder = order
    if not ligs:
        return
    gsub = t['GSUB'].table
    lookup = otl.buildLookup([otl.buildLigatureSubstSubtable({k: v for k, v in ligs.items()})])
    gsub.LookupList.Lookup.append(lookup)
    gsub.LookupList.LookupCount = len(gsub.LookupList.Lookup)
    idx = len(gsub.LookupList.Lookup) - 1
    fr = ot.FeatureRecord()
    fr.FeatureTag = 'ccmp'
    fr.Feature = ot.Feature()
    fr.Feature.FeatureParams = None
    fr.Feature.LookupListIndex = [idx]
    fr.Feature.LookupCount = 1
    recs = gsub.FeatureList.FeatureRecord
    recs.insert(0, fr)
    gsub.FeatureList.FeatureCount = len(recs)
    for sr in gsub.ScriptList.ScriptRecord:
        for ls in [sr.Script.DefaultLangSys] + [l.LangSys for l in sr.Script.LangSysRecord]:
            if ls is None:
                continue
            ls.FeatureIndex = [0] + [i + 1 for i in ls.FeatureIndex]
            ls.FeatureCount = len(ls.FeatureIndex)
    if getattr(gsub, 'FeatureVariations', None):
        for r in gsub.FeatureVariations.FeatureVariationRecord:
            for ts in r.FeatureTableSubstitution.SubstitutionRecord:
                ts.FeatureIndex += 1
    t['maxp'].numGlyphs = len(t.glyphOrder)


def web():
    for src, name, pins in [
        ('Fraunces.ttf', 'fraunces.woff2', {'SOFT': 50, 'WONK': 0, 'wght': (400, 700), 'opsz': (24, 144)}),
        ('Fraunces-Italic.ttf', 'fraunces-italic.woff2', {'SOFT': 100, 'WONK': 1, 'wght': (300, 500), 'opsz': (24, 72)}),
        ('Figtree.ttf', 'figtree.woff2', {'wght': (400, 800)}),
    ]:
        f = TTFont(SRC / src)
        if src.startswith('Fraunces'):
            add_yoruba(f)
        f = instancer.instantiateVariableFont(f, pins)
        sub(f, WEB / name, 'woff2')


def server():
    for src, name, pins in [
        ('Fraunces.ttf', 'fraunces-600.ttf', {'SOFT': 50, 'WONK': 0, 'wght': 600, 'opsz': 96}),
        ('Fraunces-Italic.ttf', 'fraunces-italic-400.ttf', {'SOFT': 100, 'WONK': 1, 'wght': 400, 'opsz': 48}),
        ('Figtree.ttf', 'figtree-600.ttf', {'wght': 600}),
    ]:
        f = TTFont(SRC / src)
        if src.startswith('Fraunces'):
            add_yoruba(f)
        f = instancer.instantiateVariableFont(f, pins)
        fam = 'Figtree' if src.startswith('Figtree') else 'Fraunces'
        style = 'Italic' if 'Italic' in src else 'Regular'
        nm = f['name']
        for rec in list(nm.names):
            if rec.nameID in (16, 17, 21, 22):
                nm.removeNames(nameID=rec.nameID)
        nm.setName(fam, 1, 3, 1, 0x409)
        nm.setName(style, 2, 3, 1, 0x409)
        nm.setName(f'{fam} {style}'.replace(' Regular', ''), 4, 3, 1, 0x409)
        nm.setName(f'{fam}-{style}', 6, 3, 1, 0x409)
        sub(f, SRV / name, None)


if __name__ == '__main__':
    web()
    server()
